import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  applySessionCookie,
  checkLoginRateLimit,
  clearLoginRateLimit,
  createAdminSessionToken,
  getClientIp,
  isAdminConfigured,
  logAdminAudit,
  recordFailedLoginAttempt,
  verifyAdminCredentials,
  verifySameOrigin,
} from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  await connection();

  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin sign-in blocked." },
      { status: 403 }
    );
  }

  if (!isAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Admin portal credentials are not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD, and ADMIN_SESSION_SECRET in .env.local.",
      },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  const limit = await checkLoginRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many failed attempts. Portal locked for ${Math.ceil(
          limit.retryAfterSeconds / 60
        )} minute(s).`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const username =
    typeof body.username === "string" ? body.username.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!username || !password) {
    return NextResponse.json(
      { error: "Admin username and password are required." },
      { status: 400 }
    );
  }

  const valid = verifyAdminCredentials(username, password);
  if (!valid) {
    await recordFailedLoginAttempt(ip);
    await logAdminAudit({
      action: "auth.failed",
      actor: username.slice(0, 40) || "unknown",
      ip,
      details: `Failed admin login attempt for "${username.slice(0, 40)}"`,
      severity: "warning",
    });

    return NextResponse.json(
      { error: "Invalid admin credentials." },
      { status: 401 }
    );
  }

  await clearLoginRateLimit(ip);
  const token = createAdminSessionToken(username);
  await logAdminAudit({
    action: "auth.login",
    actor: username,
    ip,
    details: "Authenticated into isolated Admin Portal",
    severity: "info",
  });

  const response = NextResponse.json({
    authenticated: true,
    username,
  });
  applySessionCookie(response, token);
  return response;
}
