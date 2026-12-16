import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { getAuditLogsCollection, getRateLimitCollection } from "./mongodb";

export const ADMIN_COOKIE_NAME = "vidya_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

export interface AdminSessionPayload {
  sub: string;
  role: "admin";
  iat: number;
  exp: number;
  jti: string;
}

interface MemoryLimitEntry {
  count: number;
  windowStart: number;
  lockedUntil?: number;
}

declare global {
  var _adminRateLimitMemory: Map<string, MemoryLimitEntry> | undefined;
}

function getEnvConfig() {
  const username = process.env.ADMIN_USERNAME?.trim() ?? "";
  const password = process.env.ADMIN_PASSWORD ?? "";
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim() ?? "";
  const sessionSecret = process.env.ADMIN_SESSION_SECRET?.trim() ?? "";
  return { username, password, passwordHash, sessionSecret };
}

export function isAdminConfigured(): boolean {
  const { username, password, passwordHash, sessionSecret } = getEnvConfig();
  const hasCredential = password.length >= 8 || passwordHash.startsWith("scrypt$");
  return (
    username.length >= 3 && hasCredential && sessionSecret.length >= 32
  );
}

function constantTimeEquals(a: string, b: string): boolean {
  const digestA = createHash("sha256").update(a, "utf8").digest();
  const digestB = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(digestA, digestB);
}

export function verifyAdminCredentials(
  inputUsername: string,
  inputPassword: string
): boolean {
  if (!isAdminConfigured()) return false;
  const { username, password, passwordHash } = getEnvConfig();

  const usernameValid = constantTimeEquals(inputUsername.trim(), username);

  let passwordValid = false;
  if (passwordHash.startsWith("scrypt$")) {
    const parts = passwordHash.split("$");
    if (parts.length === 3) {
      const [, salt, expectedHex] = parts;
      try {
        const expectedBuf = Buffer.from(expectedHex, "hex");
        const derivedBuf = scryptSync(inputPassword, salt, expectedBuf.length);
        passwordValid =
          expectedBuf.length === derivedBuf.length &&
          timingSafeEqual(expectedBuf, derivedBuf);
      } catch {
        passwordValid = false;
      }
    }
  } else if (password.length > 0) {
    passwordValid = constantTimeEquals(inputPassword, password);
  }

  // Evaluate both checks before returning to prevent timing leaks
  return usernameValid && passwordValid;
}

function signPayload(encodedPayload: string, secret: string): string {
  return createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

export function createAdminSessionToken(username: string): string {
  const { sessionSecret } = getEnvConfig();
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET is not configured.");
  }

  const now = Math.floor(Date.now() / 1000);
  const payload: AdminSessionPayload = {
    sub: username,
    role: "admin",
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    jti: randomBytes(16).toString("hex"),
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = signPayload(encoded, sessionSecret);
  return `${encoded}.${signature}`;
}

export function verifyAdminSessionToken(
  token: string | undefined | null
): AdminSessionPayload | null {
  if (!token || !isAdminConfigured()) return null;
  const { username, sessionSecret } = getEnvConfig();

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded, sessionSecret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as AdminSessionPayload;

    const now = Math.floor(Date.now() / 1000);
    if (
      parsed.role !== "admin" ||
      !parsed.sub ||
      !constantTimeEquals(parsed.sub, username) ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= now
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  await io();
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export function getAdminSessionFromRequest(
  request: NextRequest
): AdminSessionPayload | null {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim().slice(0, 64);
  return "local";
}

export function verifySameOrigin(request: NextRequest): boolean {
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }

  return false;
}

export async function requireAdminRequest(
  request: NextRequest
): Promise<
  | { ok: true; session: AdminSessionPayload; ip: string }
  | { ok: false; response: NextResponse }
> {
  if (!isAdminConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Admin credentials are not configured on the server (.env.local).",
        },
        { status: 503 }
      ),
    };
  }

  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && !verifySameOrigin(request)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Cross-origin admin request blocked." },
        { status: 403 }
      ),
    };
  }

  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized. Please sign in to the Admin Portal." },
        { status: 401 }
      ),
    };
  }

  return { ok: true, session, ip: getClientIp(request) };
}

export function applySessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

function getMemoryStore() {
  if (!global._adminRateLimitMemory) {
    global._adminRateLimitMemory = new Map<string, MemoryLimitEntry>();
  }
  return global._adminRateLimitMemory;
}

export async function checkLoginRateLimit(
  ip: string
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const now = Date.now();
  const key = `login:${ip}`;

  try {
    const col = await getRateLimitCollection();
    const doc = await col.findOne({ _id: key });
    if (doc?.lockedUntil && doc.lockedUntil.getTime() > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil(
          (doc.lockedUntil.getTime() - now) / 1000
        ),
      };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    const store = getMemoryStore();
    const mem = store.get(key);
    if (mem?.lockedUntil && mem.lockedUntil > now) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((mem.lockedUntil - now) / 1000),
      };
    }
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

export async function recordFailedLoginAttempt(ip: string): Promise<void> {
  const now = Date.now();
  const key = `login:${ip}`;

  const store = getMemoryStore();
  const prevMem = store.get(key);
  const inWindowMem =
    prevMem && now - prevMem.windowStart < RATE_LIMIT_WINDOW_MS;
  const nextCountMem = inWindowMem ? prevMem.count + 1 : 1;
  store.set(key, {
    count: nextCountMem,
    windowStart: inWindowMem ? prevMem.windowStart : now,
    lockedUntil:
      nextCountMem >= MAX_FAILED_ATTEMPTS
        ? now + RATE_LIMIT_WINDOW_MS
        : undefined,
  });

  try {
    const col = await getRateLimitCollection();
    const doc = await col.findOne({ _id: key });
    const inWindow =
      doc && now - doc.windowStart.getTime() < RATE_LIMIT_WINDOW_MS;
    const count = inWindow ? doc.count + 1 : 1;
    const windowStart = inWindow ? doc.windowStart : new Date(now);
    const lockedUntil =
      count >= MAX_FAILED_ATTEMPTS
        ? new Date(now + RATE_LIMIT_WINDOW_MS)
        : undefined;

    await col.updateOne(
      { _id: key },
      { $set: { count, windowStart, lockedUntil } },
      { upsert: true }
    );
  } catch {
    // Memory fallback already recorded the attempt
  }
}

export async function clearLoginRateLimit(ip: string): Promise<void> {
  const key = `login:${ip}`;
  getMemoryStore().delete(key);
  try {
    const col = await getRateLimitCollection();
    await col.deleteOne({ _id: key });
  } catch {
    // Non-fatal
  }
}

export async function logAdminAudit(entry: {
  action: string;
  actor: string;
  ip: string;
  target?: string;
  details: string;
  severity?: "info" | "warning";
}): Promise<void> {
  try {
    const col = await getAuditLogsCollection();
    await col.insertOne({
      action: entry.action,
      actor: entry.actor,
      ip: entry.ip,
      target: entry.target,
      details: entry.details,
      severity: entry.severity ?? "info",
      createdAt: new Date(),
    });
  } catch {
    // Audit logging must not crash authenticated admin flows
  }
}
