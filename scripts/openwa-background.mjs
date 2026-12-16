import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function findBrowserExecutable() {
  const explicit =
    process.env.OPENWA_EXECUTABLE_PATH?.trim() ||
    process.env.PUPPETEER_EXECUTABLE_PATH?.trim();
  if (explicit && fs.existsSync(explicit)) return explicit;

  const candidates = [
    path.join(
      process.env.ProgramFiles || "C:\\Program Files",
      "Google",
      "Chrome",
      "Application",
      "chrome.exe"
    ),
    path.join(
      process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)",
      "Google",
      "Chrome",
      "Application",
      "chrome.exe"
    ),
    path.join(
      process.env.LOCALAPPDATA || "",
      "Google",
      "Chrome",
      "Application",
      "chrome.exe"
    ),
    path.join(
      process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)",
      "Microsoft",
      "Edge",
      "Application",
      "msedge.exe"
    ),
    path.join(
      process.env.ProgramFiles || "C:\\Program Files",
      "Microsoft",
      "Edge",
      "Application",
      "msedge.exe"
    ),
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];

  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return undefined;
}

loadEnvLocal();

const sessionDir = path.resolve(
  process.env.OPENWA_SESSION_DIR?.trim() ||
    path.join(process.cwd(), ".openwa-session")
);
fs.mkdirSync(sessionDir, { recursive: true });
const logFile = path.join(sessionDir, "openwa.log");
const pidFile = path.join(sessionDir, "openwa.pid");

function appendLog(level, message) {
  try {
    const line = `[${new Date().toISOString()}] [${level}] ${message}\n`;
    fs.appendFileSync(logFile, line, "utf8");
  } catch {
    // Non-fatal logging error
  }
}

const apiUrlRaw =
  process.env.OPENWA_API_URL?.trim() || "http://127.0.0.1:8002";
let parsedUrlPort = 8002;
try {
  const parsed = new URL(apiUrlRaw);
  if (parsed.port) parsedUrlPort = Number(parsed.port) || 8002;
} catch {
  parsedUrlPort = 8002;
}

const isManagedContainer = Boolean(
  process.env.RENDER ||
    process.env.SNAPDEPLOY ||
    fs.existsSync("/.dockerenv")
);

const port =
  Number(process.env.OPENWA_PORT) ||
  (isManagedContainer ? Number(process.env.PORT) : 0) ||
  parsedUrlPort ||
  8002;
const host =
  process.env.OPENWA_HOST?.trim() ||
  (isManagedContainer ? process.env.HOST?.trim() || "0.0.0.0" : "127.0.0.1");

const apiKey = process.env.OPENWA_API_KEY?.trim() || "";
const sessionId = process.env.OPENWA_SESSION_ID?.trim() || "vidya-library";
const executablePath = findBrowserExecutable();

let coreClient = null;
let waClient = null;
let latestQr = null;
let clientStarted = false;
let startupError = null;
let statusMessage = "Starting browser engine...";
let ignoreEnvSessionSeed = false;
let bootGeneration = 0;

function getMongoConfig() {
  const rawUri = process.env.MONGODB_URI?.trim() || "";
  const uri = rawUri.replace(/^["']|["']$/g, "");
  const dbName = process.env.MONGODB_DB?.trim() || "vidya_library";
  const enabled = Boolean(
    uri && (isManagedContainer || process.env.OPENWA_MONGO_PERSIST === "true")
  );
  return { uri, dbName, enabled };
}

async function withMongoSessionCollection(fn) {
  const { uri, dbName, enabled } = getMongoConfig();
  if (!enabled) return null;

  let client = null;
  try {
    const { MongoClient } = require("mongodb");
    const isSrv = uri.startsWith("mongodb+srv://");
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: isSrv ? 8000 : 4000,
      connectTimeoutMS: isSrv ? 8000 : 4000,
      autoSelectFamily: false,
    });
    await client.connect();
    const col = client.db(dbName).collection("openwa_sessions");
    return await fn(col);
  } catch (err) {
    appendLog(
      "warn",
      `MongoDB session sync skipped: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
    return null;
  } finally {
    if (client) {
      await client.close().catch(() => {});
    }
  }
}

async function loadSessionFromMongo() {
  return await withMongoSessionCollection(async (col) => {
    const doc = await col.findOne({ _id: sessionId });
    return typeof doc?.data === "string" && doc.data.trim() ? doc.data : undefined;
  });
}

async function saveSessionToMongo() {
  const filePath = path.join(sessionDir, `${sessionId}.data.json`);
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (!raw) return;

  await withMongoSessionCollection(async (col) => {
    await col.updateOne(
      { _id: sessionId },
      { $set: { data: raw, updatedAt: new Date() } },
      { upsert: true }
    );
    appendLog("sync", `Saved OpenWA session '${sessionId}' to MongoDB`);
  });
}

async function deleteSessionFromMongo() {
  await withMongoSessionCollection(async (col) => {
    await col.deleteOne({ _id: sessionId });
    appendLog("sync", `Removed OpenWA session '${sessionId}' from MongoDB`);
  });
}

function isAuthorized(req) {
  if (!apiKey) return true;
  const headerKey =
    (typeof req.headers["x-api-key"] === "string" &&
      req.headers["x-api-key"].trim()) ||
    (typeof req.headers["api_key"] === "string" &&
      req.headers["api_key"].trim()) ||
    "";
  const authHeader =
    typeof req.headers.authorization === "string" &&
    req.headers.authorization.startsWith("Bearer ")
      ? req.headers.authorization.slice(7).trim()
      : "";
  const candidate = headerKey || authHeader;
  if (!candidate) return false;

  const expectedHash = crypto.createHash("sha256").update(apiKey).digest();
  const actualHash = crypto.createHash("sha256").update(candidate).digest();
  return crypto.timingSafeEqual(expectedHash, actualHash);
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 65536) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Request payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON payload"));
      }
    });
    req.on("error", reject);
  });
}

function getStatusSnapshot() {
  const readiness = coreClient
    ? coreClient.getReadiness()
    : { status: statusMessage, exposureSafe: false };
  const rawState = coreClient ? String(coreClient.getState()) : "INITIALIZING";
  const ready = Boolean(
    clientStarted && rawState === "READY" && readiness.exposureSafe
  );
  const connected = ready && !latestQr;

  return {
    status: "ok",
    connected,
    qr: latestQr,
    startupError,
    session: {
      ready,
      status: String(readiness.status || statusMessage || rawState),
      state: rawState,
    },
  };
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${port}`);
  const pathname = reqUrl.pathname;

  try {
    if (req.method === "GET" && (pathname === "/" || pathname === "/health")) {
      sendJson(res, 200, {
        service: "vidya-library-openwa",
        ...getStatusSnapshot(),
      });
      return;
    }

    if (req.method === "GET" && pathname === "/qr") {
      const snapshot = getStatusSnapshot();
      if (snapshot.qr) {
        sendJson(res, 200, { qr: snapshot.qr });
      } else {
        sendJson(res, 404, {
          error: snapshot.connected
            ? "Session already connected"
            : "QR not ready yet",
          connected: snapshot.connected,
        });
      }
      return;
    }

    if (pathname === "/getHostNumber") {
      if (!isAuthorized(req)) {
        sendJson(res, 401, { error: "Unauthorized" });
        return;
      }
      const snapshot = getStatusSnapshot();
      if (!waClient || !snapshot.connected) {
        sendJson(res, 503, { error: "WhatsApp session is not connected yet." });
        return;
      }
      const hostNumber = await waClient.getHostNumber();
      sendJson(res, 200, { response: hostNumber || null });
      return;
    }

    if (req.method === "POST" && pathname === "/sendText") {
      if (!isAuthorized(req)) {
        sendJson(res, 401, { error: "Unauthorized" });
        return;
      }
      const body = await readJsonBody(req);
      const to = body?.args?.to ?? body?.to;
      const content = body?.args?.content ?? body?.content;

      if (
        typeof to !== "string" ||
        !to.trim() ||
        typeof content !== "string" ||
        !content.trim()
      ) {
        sendJson(res, 400, { error: "Missing valid 'to' or 'content' field." });
        return;
      }

      const snapshot = getStatusSnapshot();
      if (!waClient || !snapshot.connected) {
        sendJson(res, 503, {
          error:
            startupError ||
            "WhatsApp session is not paired yet. Open Admin Portal and scan the QR code.",
        });
        return;
      }

      const response = await waClient.sendText(to.trim(), content);
      appendLog("send", `Dispatched WhatsApp message to ${to.trim()}`);
      sendJson(res, 200, { success: true, response });
      return;
    }

    if (req.method === "POST" && (pathname === "/reset" || pathname === "/logout")) {
      if (!isAuthorized(req)) {
        sendJson(res, 401, { error: "Unauthorized" });
        return;
      }

      const mode = pathname === "/logout" ? "logout" : "reset";
      await logoutAndResetSession(mode);
      sendJson(res, 200, {
        ok: true,
        message:
          mode === "logout"
            ? "Old WhatsApp session logged out; starting fresh QR..."
            : "Session reset and restarting",
      });
      return;
    }

    sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    appendLog("http-error", `${req.method} ${pathname}: ${msg}`);
    sendJson(res, 500, { error: msg });
  }
});

server.on("error", (err) => {
  if (err && typeof err === "object" && "code" in err && err.code === "EADDRINUSE") {
    appendLog(
      "info",
      `Port ${port} is already bound by an active OpenWA worker. Exiting duplicate spawner.`
    );
    process.exit(0);
  }
  appendLog("fatal", err instanceof Error ? err.stack || err.message : String(err));
  process.exit(1);
});

server.listen(port, host, () => {
  fs.writeFileSync(pidFile, String(process.pid), "utf8");
  appendLog(
    "boot",
    `OpenWA HTTP API listening on ${host}:${port} (session=${sessionId}, browser=${
      executablePath || "auto"
    })`
  );
  void startOpenWaClient();
});

function clearSessionFiles() {
  try {
    const entries = fs.readdirSync(sessionDir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.name.startsWith(`profile-${sessionId}`) ||
        entry.name.startsWith(`${sessionId}.data.json`)
      ) {
        try {
          fs.rmSync(path.join(sessionDir, entry.name), {
            recursive: true,
            force: true,
          });
        } catch (rmErr) {
          appendLog(
            "warn",
            `Skipped locked cache entry ${entry.name}: ${
              rmErr instanceof Error ? rmErr.message : String(rmErr)
            }`
          );
        }
      }
    }
  } catch (err) {
    appendLog(
      "warn",
      `Failed scanning session directory during cleanup: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }
}

async function logoutAndResetSession(mode = "logout") {
  ignoreEnvSessionSeed = true;
  bootGeneration += 1;

  const wasConnected = Boolean(clientStarted && coreClient);
  latestQr = null;
  clientStarted = false;
  startupError = null;
  statusMessage =
    mode === "logout"
      ? "Logging out old WhatsApp session..."
      : "Resetting session for new device QR...";

  if (wasConnected && coreClient && typeof coreClient.evaluateScript === "function") {
    try {
      await Promise.race([
        coreClient.evaluateScript(`(() => {
          try {
            const sock = typeof require === 'function' ? require('WAWebSocketModel')?.Socket : null;
            if (sock && typeof sock.logout === 'function') { sock.logout(); return true; }
          } catch {}
          try {
            const appState = typeof require === 'function' ? require('WAWebAppState')?.Socket : null;
            if (appState && typeof appState.logout === 'function') { appState.logout(); return true; }
          } catch {}
          return false;
        })()`),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
      await new Promise((r) => setTimeout(r, 600));
    } catch {
      // Best-effort remote WhatsApp Web unpair before tearing down browser
    }
  }

  try {
    if (waClient && typeof waClient.stop === "function") {
      await waClient.stop(mode === "logout" ? "manual-logout" : "manual-reset").catch(() => {});
    } else if (coreClient && typeof coreClient.stop === "function") {
      await coreClient.stop(mode === "logout" ? "manual-logout" : "manual-reset").catch(() => {});
    }
  } catch {
    // Ignore stop errors
  }

  waClient = null;
  coreClient = null;
  await new Promise((r) => setTimeout(r, 350));
  clearSessionFiles();
  await deleteSessionFromMongo();
  appendLog(
    mode,
    mode === "logout"
      ? "Logged out old WhatsApp session and cleared credentials; starting fresh QR..."
      : "Cleared cached OpenWA profile/session; starting fresh QR..."
  );
  void startOpenWaClient();
}

async function startOpenWaClient() {
  const currentGen = bootGeneration;
  try {
    const { createClient } = require("@open-wa/core");
    const { Client } = require("@open-wa/client");
    const { PuppeteerDriver } = require("@open-wa/driver-puppeteer");

    const linuxBrowserArgs =
      process.platform === "linux"
        ? [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
            "--disable-gpu",
            "--disable-blink-features=AutomationControlled",
          ]
        : [];

    let sessionDataSeed = ignoreEnvSessionSeed
      ? undefined
      : process.env.OPENWA_SESSION_DATA?.trim() || undefined;
    if (!sessionDataSeed && !ignoreEnvSessionSeed) {
      sessionDataSeed = await loadSessionFromMongo();
      if (sessionDataSeed) {
        appendLog("sync", `Loaded saved OpenWA session '${sessionId}' from MongoDB`);
      }
    }
    const blockAssets = process.env.OPENWA_BLOCK_ASSETS === "true";

    statusMessage = sessionDataSeed
      ? "Restoring saved WhatsApp session..."
      : "Launching headless WhatsApp Web browser...";
    const profileDirName =
      currentGen > 0 ? `profile-${sessionId}-${currentGen}` : `profile-${sessionId}`;

    const browserOption = executablePath
      ? { download: "never" }
      : process.env.PUPPETEER_CACHE_DIR?.trim()
        ? {
            download: "never",
            cacheDirectory: process.env.PUPPETEER_CACHE_DIR.trim(),
          }
        : undefined;

    const nextCore = await createClient({
      sessionId,
      driver: new PuppeteerDriver(),
      sessionDataPath: sessionDir,
      sessionData: sessionDataSeed,
      userDataDir: path.join(sessionDir, profileDirName),
      executablePath,
      browserArgs: linuxBrowserArgs,
      browser: browserOption,
      headless: true,
      blockAssets,
      qrTimeoutMs: 0,
      authTimeoutMs: 0,
      killClientOnLogout: false,
      blockCrashLogs: true,
      logConsole: false,
    });

    if (currentGen !== bootGeneration) {
      await nextCore.stop("superseded-by-reset").catch(() => {});
      return;
    }
    coreClient = nextCore;

    coreClient.events.on("launch.auth.qr.generated", (event) => {
      if (currentGen !== bootGeneration) return;
      const qr = event?.details?.qr;
      if (!qr) return;
      latestQr = qr;
      clientStarted = false;
      statusMessage = "Waiting for WhatsApp QR scan";
      appendLog("qr", "QR generated and exposed via /health and /qr");
    });

    coreClient.events.on("launch.auth.qr.scanned", () => {
      if (currentGen !== bootGeneration) return;
      latestQr = null;
      statusMessage = "QR scanned, syncing WhatsApp session...";
      appendLog("status", "QR code scanned");
    });

    coreClient.events.on("launch.auth.qr.expired", () => {
      if (currentGen !== bootGeneration) return;
      latestQr = null;
      statusMessage = "QR expired, refreshing...";
      appendLog("status", "QR code expired");
    });

    coreClient.events.on("session.logout", () => {
      if (currentGen !== bootGeneration) return;
      appendLog("status", "WhatsApp device logged out remotely; rotating QR...");
      void logoutAndResetSession("reset");
    });

    const nextWa = new Client({
      client: coreClient,
      transport: coreClient.getTransport(),
    });
    waClient = nextWa;

    await nextWa.start();
    if (currentGen !== bootGeneration) return;
    clientStarted = true;
    latestQr = null;
    startupError = null;
    statusMessage = "Connected";
    appendLog("ready", `WhatsApp session ready (state=${coreClient.getState()})`);
    void saveSessionToMongo();
  } catch (err) {
    if (currentGen !== bootGeneration) return;
    startupError = err instanceof Error ? err.message : String(err);
    statusMessage = `Error: ${startupError}`;
    appendLog("error", err instanceof Error ? err.stack || err.message : String(err));
  }
}

let cleaningUp = false;
async function cleanup() {
  if (cleaningUp) return;
  cleaningUp = true;
  appendLog("shutdown", "Stopping background OpenWA worker...");
  try {
    if (waClient && typeof waClient.stop === "function") {
      await waClient.stop("process-exit").catch(() => {});
    } else if (coreClient && typeof coreClient.stop === "function") {
      await coreClient.stop("process-exit").catch(() => {});
    }
  } catch {
    // Ignore stop errors during shutdown
  }
  try {
    server.close();
    if (fs.existsSync(pidFile)) fs.unlinkSync(pidFile);
  } catch {
    // Ignore cleanup errors
  }
  process.exit(0);
}

process.on("SIGINT", () => {
  void cleanup();
});
process.on("SIGTERM", () => {
  void cleanup();
});
