import fs from "node:fs";
import path from "node:path";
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

loadEnvLocal();

const rawUri = process.env.MONGODB_URI?.trim() || "";
const uri = rawUri.replace(/^["']|["']$/g, "");
const dbName = process.env.MONGODB_DB?.trim() || "vidya_library";
const sessionId = process.env.OPENWA_SESSION_ID?.trim() || "vidya-library";
const sessionDir = path.resolve(
  process.env.OPENWA_SESSION_DIR?.trim() ||
    path.join(process.cwd(), ".openwa-session")
);
const sessionFile = path.join(sessionDir, `${sessionId}.data.json`);

if (!uri || uri.includes("127.0.0.1") || uri.includes("localhost")) {
  console.error(
    "MONGODB_URI in .env.local must point to your cloud MongoDB Atlas URI before uploading to Render."
  );
  process.exit(1);
}

if (!fs.existsSync(sessionFile)) {
  console.error(
    `Missing ${sessionFile}. Pair WhatsApp locally first so OpenWA writes the session file.`
  );
  process.exit(1);
}

const rawData = fs.readFileSync(sessionFile, "utf8").trim();
if (!rawData) {
  console.error("Local OpenWA session file is empty.");
  process.exit(1);
}

const { MongoClient } = require("mongodb");
const isSrv = uri.startsWith("mongodb+srv://");
const client = new MongoClient(uri, {
  serverSelectionTimeoutMS: isSrv ? 8000 : 4000,
  connectTimeoutMS: isSrv ? 8000 : 4000,
  autoSelectFamily: false,
});

try {
  await client.connect();
  const col = client.db(dbName).collection("openwa_sessions");
  await col.updateOne(
    { _id: sessionId },
    { $set: { data: rawData, updatedAt: new Date() } },
    { upsert: true }
  );
  console.log(
    `Uploaded OpenWA session '${sessionId}' to MongoDB (${dbName}.openwa_sessions, ${Buffer.byteLength(rawData, "utf8")} bytes).`
  );
} finally {
  await client.close().catch(() => {});
}
