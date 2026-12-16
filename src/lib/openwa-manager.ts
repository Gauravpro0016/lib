import { spawn } from "child_process";
import fs from "fs";
import path from "path";

declare global {
  var _openwaBootPromise: Promise<{ started: boolean; error?: string }> | undefined;
}

function getLocalOpenWaTarget(): {
  configured: boolean;
  isLocal: boolean;
  healthUrl: string;
} {
  const envUrl = process.env.OPENWA_API_URL?.trim();
  const isVercel = Boolean(process.env.VERCEL);
  const rawUrl = envUrl || (isVercel ? "" : "http://127.0.0.1:8002");
  const normalizedUrl =
    rawUrl && !/^https?:\/\//i.test(rawUrl) ? `https://${rawUrl}` : rawUrl;
  const apiUrl = normalizedUrl.replace(/\/+$/, "");

  if (!apiUrl) {
    return { configured: false, isLocal: false, healthUrl: "" };
  }

  try {
    const parsed = new URL(apiUrl);
    const isLocal =
      parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    const base = `${parsed.protocol}//${parsed.host}`;
    return { configured: true, isLocal, healthUrl: `${base}/health` };
  } catch {
    return { configured: false, isLocal: false, healthUrl: "" };
  }
}

async function isHealthUp(healthUrl: string): Promise<boolean> {
  if (!healthUrl) return false;
  try {
    const res = await fetch(healthUrl, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(1200),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function ensureOpenWaBackgroundRunning(): Promise<{
  started: boolean;
  error?: string;
}> {
  const { configured, isLocal, healthUrl } = getLocalOpenWaTarget();
  if (process.env.VERCEL) {
    if (!configured || isLocal) {
      return {
        started: false,
        error:
          "Set OPENWA_API_URL in Vercel Environment Variables to your remote OpenWA service URL.",
      };
    }
    return { started: true };
  }

  if (!configured) {
    return { started: false, error: "OPENWA_API_URL is not configured." };
  }

  if (!isLocal) {
    return { started: true };
  }

  if (await isHealthUp(healthUrl)) {
    return { started: true };
  }

  if (global._openwaBootPromise) {
    return global._openwaBootPromise;
  }

  global._openwaBootPromise = (async () => {
    const scriptPath = path.resolve(
      process.cwd(),
      "scripts",
      "openwa-background.mjs"
    );

    if (!fs.existsSync(scriptPath)) {
      return { started: false, error: "Missing scripts/openwa-background.mjs" };
    }

    try {
      const childEnv = { ...process.env };
      delete childEnv.PORT;
      delete childEnv.HOST;

      const child = spawn(process.execPath, [scriptPath], {
        cwd: process.cwd(),
        detached: true,
        windowsHide: true,
        stdio: "ignore",
        env: childEnv,
      });
      child.unref();

      // Wait briefly for HTTP /health listener to bind
      for (let i = 0; i < 12; i++) {
        await new Promise((r) => setTimeout(r, 500));
        if (await isHealthUp(healthUrl)) {
          return { started: true };
        }
      }

      return {
        started: false,
        error:
          "OpenWA background worker is still starting up. Check status again in a few seconds.",
      };
    } catch (err) {
      return {
        started: false,
        error:
          err instanceof Error
            ? err.message
            : "Failed to launch OpenWA background worker.",
      };
    } finally {
      global._openwaBootPromise = undefined;
    }
  })();

  return global._openwaBootPromise;
}
