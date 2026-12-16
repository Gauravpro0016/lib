import { ObjectId } from "mongodb";
import QRCode from "qrcode";
import {
  getBookingsCollection,
  getNotificationLogsCollection,
} from "./mongodb";
import { ensureOpenWaBackgroundRunning } from "./openwa-manager";
import {
  NotificationDeliveryStatus,
  NotificationEventType,
  normalizeCustomerPhone,
} from "./seats";

export interface DispatchNotificationInput {
  bookingId: ObjectId;
  registrationNumber: string;
  studentName: string;
  phone: string;
  seatId: string;
  date: string;
  timingLabel: string;
  price: number;
  amountPaid: number;
  eventType: NotificationEventType;
}

export interface DispatchNotificationResult {
  status: NotificationDeliveryStatus;
  channel: string;
  message: string;
  providerResponse?: string;
}

export interface OpenWaConfig {
  configured: boolean;
  apiUrl: string;
  apiKey: string;
  sessionId: string;
}

export interface OpenWaStatusSnapshot {
  configured: boolean;
  apiUrl: string;
  sessionId: string;
  reachable: boolean;
  connected: boolean;
  state: string;
  qrCode?: string | null;
  hostNumber?: string | null;
  error?: string | null;
}

export function getOpenWaConfig(): OpenWaConfig {
  const envUrl = process.env.OPENWA_API_URL?.trim();
  const isVercel = Boolean(process.env.VERCEL);
  const rawUrl = envUrl || (isVercel ? "" : "http://127.0.0.1:8002");
  const normalizedUrl =
    rawUrl && !/^https?:\/\//i.test(rawUrl) ? `https://${rawUrl}` : rawUrl;
  const apiUrl = normalizedUrl.replace(/\/+$/, "");
  const apiKey = process.env.OPENWA_API_KEY?.trim() || "";
  const sessionId = process.env.OPENWA_SESSION_ID?.trim() || "vidya-library";

  return {
    configured: apiUrl.length > 0,
    apiUrl,
    apiKey,
    sessionId,
  };
}

function isRemoteOpenWaUrl(apiUrl: string): boolean {
  try {
    const parsed = new URL(apiUrl);
    return parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost";
  } catch {
    return false;
  }
}

export function getNotificationProviderStatus() {
  const openwa = getOpenWaConfig();
  return {
    configured: openwa.configured,
    activeProvider: "openwa",
    apiUrl: openwa.apiUrl,
    sessionId: openwa.sessionId,
  };
}

export function formatWhatsAppMessageText(input: {
  registrationNumber: string;
  studentName: string;
  seatId: string;
  date: string;
  timingLabel: string;
  price: number;
  amountPaid: number;
  eventType: NotificationEventType;
}): string {
  if (input.eventType === "fee_paid") {
    const paid = input.amountPaid > 0 ? input.amountPaid : input.price;
    return `Vidya Library: Hi ${input.studentName}, your fees ₹${paid} are successfully paid! Reg No: ${input.registrationNumber}. Seat ${input.seatId} (${input.timingLabel}, ${input.date}) is confirmed.`;
  }

  if (input.eventType === "fee_reminder") {
    const due = Math.max(input.price - input.amountPaid, 0);
    return `Vidya Library Fee Reminder: Hi ${input.studentName}, your pending seat fee is ₹${due} for Seat ${input.seatId} (${input.timingLabel}, ${input.date}). Reg No: ${input.registrationNumber}. Please submit fees at the Billing Counter.`;
  }

  return `Vidya Library: Hi ${input.studentName}, Seat ${input.seatId} (${input.timingLabel}, ${input.date}) is successfully booked! Reg No: ${input.registrationNumber}. Fee Due: ₹${input.price} (Pay at Billing Counter).`;
}

function buildOpenWaHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers["X-API-Key"] = apiKey;
    headers["api_key"] = apiKey;
  }
  return headers;
}

async function renderQrToDataUrl(raw: unknown): Promise<string | null> {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith("data:image")) return trimmed;
  if (trimmed.startsWith("<svg")) {
    return `data:image/svg+xml;utf8,${encodeURIComponent(trimmed)}`;
  }
  try {
    return await QRCode.toDataURL(trimmed, {
      margin: 2,
      width: 240,
      color: { dark: "#15130e", light: "#ffffff" },
    });
  } catch {
    return null;
  }
}

export async function getOpenWaStatus(): Promise<OpenWaStatusSnapshot> {
  const cfg = getOpenWaConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      apiUrl: "",
      sessionId: cfg.sessionId,
      reachable: false,
      connected: false,
      state: "unconfigured",
      error: process.env.VERCEL
        ? "OPENWA_API_URL is not configured in Vercel Environment Variables."
        : "OPENWA_API_URL is not configured in .env.local.",
    };
  }

  const headers = buildOpenWaHeaders(cfg.apiKey);
  const isRemote = isRemoteOpenWaUrl(cfg.apiUrl);

  // 1. Check OpenWA HTTP API /health endpoint
  try {
    const baseRoot = cfg.apiUrl.replace(/\/api$/, "");
    const healthRes = await fetch(`${baseRoot}/health`, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(isRemote ? 10000 : 3500),
    });

    if (healthRes.ok) {
      const health = (await healthRes.json().catch(() => ({}))) as {
        connected?: boolean;
        qr?: string | null;
        startupError?: string | null;
        session?: {
          ready?: boolean;
          status?: string;
          state?: string;
        };
      };

      const connected =
        Boolean(health.connected) || Boolean(health.session?.ready);
      const state = String(
        health.session?.state ||
          health.session?.status ||
          (connected ? "CONNECTED" : "WAITING_QR")
      ).toUpperCase();

      let qrCode: string | null = null;
      if (!connected) {
        let rawQr = health.qr ?? null;
        if (!rawQr) {
          const qrRes = await fetch(`${baseRoot}/qr`, {
            method: "GET",
            headers,
            cache: "no-store",
            signal: AbortSignal.timeout(isRemote ? 5000 : 2500),
          }).catch(() => null);
          if (qrRes?.ok) {
            const qrData = (await qrRes.json().catch(() => ({}))) as {
              qr?: string;
            };
            rawQr = qrData.qr ?? null;
          }
        }
        qrCode = await renderQrToDataUrl(rawQr);
      }

      let hostNumber: string | null = null;
      if (connected) {
        const hostRes = await fetch(`${baseRoot}/getHostNumber`, {
          method: "POST",
          headers,
          body: JSON.stringify({ args: {} }),
          cache: "no-store",
          signal: AbortSignal.timeout(isRemote ? 5000 : 2500),
        }).catch(() => null);
        if (hostRes?.ok) {
          const hostData = (await hostRes.json().catch(() => ({}))) as {
            response?: string;
          };
          hostNumber = hostData.response ?? null;
        }
      }

      return {
        configured: true,
        apiUrl: cfg.apiUrl,
        sessionId: cfg.sessionId,
        reachable: true,
        connected,
        state,
        qrCode,
        hostNumber,
        error: health.startupError ?? null,
      };
    }
  } catch {
    // Fall through to remote session-router check / unreachable
  }

  // 2. Fallback for external multi-session OpenWA REST containers (/api/sessions/{sessionId})
  try {
    const sessionUrl = `${cfg.apiUrl}/sessions/${encodeURIComponent(
      cfg.sessionId
    )}`;
    const res = await fetch(sessionUrl, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        state?: string;
        connected?: boolean;
        phoneNumber?: string;
      };
      const connected = Boolean(data.connected);
      const state = String(data.status || data.state || "UNKNOWN").toUpperCase();
      return {
        configured: true,
        apiUrl: cfg.apiUrl,
        sessionId: cfg.sessionId,
        reachable: true,
        connected,
        state,
        hostNumber: data.phoneNumber ?? null,
        error: null,
      };
    }
  } catch {
    // Server down
  }

  return {
    configured: true,
    apiUrl: cfg.apiUrl,
    sessionId: cfg.sessionId,
    reachable: false,
    connected: false,
    state: isRemote ? "unreachable" : "starting",
    error: isRemote
      ? `Remote OpenWA service at ${cfg.apiUrl} is unreachable or still waking up. Wait a few seconds and retry.`
      : "Background OpenWA worker has not finished starting yet.",
  };
}

export async function initOpenWaSession(): Promise<OpenWaStatusSnapshot> {
  const boot = await ensureOpenWaBackgroundRunning();
  const status = await getOpenWaStatus();
  if (!boot.started && !status.reachable && boot.error) {
    return { ...status, error: boot.error };
  }
  return status;
}

export async function resetOpenWaSession(
  mode: "reset" | "logout" = "reset"
): Promise<OpenWaStatusSnapshot> {
  const cfg = getOpenWaConfig();
  if (!cfg.configured) {
    return getOpenWaStatus();
  }

  await ensureOpenWaBackgroundRunning();
  const headers = buildOpenWaHeaders(cfg.apiKey);
  const isRemote = isRemoteOpenWaUrl(cfg.apiUrl);
  const baseRoot = cfg.apiUrl.replace(/\/api$/, "");
  const endpoint = mode === "logout" ? "logout" : "reset";

  try {
    let res = await fetch(`${baseRoot}/${endpoint}`, {
      method: "POST",
      headers,
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(isRemote ? 15000 : 10000),
    });

    if (res.status === 404 && endpoint === "logout") {
      res = await fetch(`${baseRoot}/reset`, {
        method: "POST",
        headers,
        body: "{}",
        cache: "no-store",
        signal: AbortSignal.timeout(isRemote ? 15000 : 10000),
      });
    }

    if (res.status === 401) {
      const status = await getOpenWaStatus();
      return {
        ...status,
        error:
          "OpenWA rejected authorization (HTTP 401). Make sure OPENWA_API_KEY in Vercel/.env.local matches Render.",
      };
    }

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const status = await getOpenWaStatus();
      return {
        ...status,
        error:
          text ||
          `Failed to ${endpoint} OpenWA session (HTTP ${res.status}).`,
      };
    }

    await new Promise((r) => setTimeout(r, 1200));
    return await getOpenWaStatus();
  } catch (err) {
    const status = await getOpenWaStatus();
    return {
      ...status,
      error:
        err instanceof Error
          ? `Failed to ${endpoint} OpenWA session: ${err.message}`
          : `Failed to ${endpoint} OpenWA session.`,
    };
  }
}

async function sendViaOpenWa(
  waDigits: string,
  message: string
): Promise<{
  status: NotificationDeliveryStatus;
  channel: string;
  providerResponse: string;
}> {
  const cfg = getOpenWaConfig();
  if (!cfg.configured) {
    return {
      status: "queued_local",
      channel: "openwa_unconfigured",
      providerResponse: "Configure OPENWA_API_URL in .env.local.",
    };
  }

  await ensureOpenWaBackgroundRunning();

  const chatId = `${waDigits}@c.us`;
  const headers = buildOpenWaHeaders(cfg.apiKey);
  const isRemote = isRemoteOpenWaUrl(cfg.apiUrl);

  try {
    // 1. Primary OpenWA API: POST /sendText
    const baseRoot = cfg.apiUrl.replace(/\/api$/, "");
    const easyRes = await fetch(`${baseRoot}/sendText`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        args: {
          to: chatId,
          content: message,
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(isRemote ? 6500 : 8000),
    });

    if (easyRes.ok) {
      const txt = await easyRes.text();
      return {
        status: "sent",
        channel: "openwa",
        providerResponse: txt.slice(0, 220) || `Sent to ${chatId} via OpenWA`,
      };
    }

    // 2. Fallback to external OpenWA REST v5 multi-session path if 404
    if (easyRes.status === 404) {
      const v5Url = `${cfg.apiUrl}/sessions/${encodeURIComponent(
        cfg.sessionId
      )}/messages/send-text`;
      const v5Res = await fetch(v5Url, {
        method: "POST",
        headers,
        body: JSON.stringify({ chatId, text: message }),
        cache: "no-store",
        signal: AbortSignal.timeout(isRemote ? 4000 : 8000),
      });
      const v5Txt = await v5Res.text();
      return {
        status: v5Res.ok ? "sent" : "failed",
        channel: "openwa",
        providerResponse:
          v5Txt.slice(0, 220) || `OpenWA HTTP ${v5Res.status}`,
      };
    }

    if (easyRes.status === 401) {
      return {
        status: "failed",
        channel: "openwa",
        providerResponse:
          "OpenWA unauthorized (HTTP 401): Check OPENWA_API_KEY matches Render.",
      };
    }

    const errTxt = (await easyRes.text()).trim();
    const isHtml =
      errTxt.startsWith("<") || errTxt.toLowerCase().includes("<!doctype");
    const cleanErr = isHtml
      ? `OpenWA host returned HTTP ${easyRes.status} (server restarting or out of memory on 512 MB tier).`
      : errTxt.slice(0, 220) ||
        `OpenWA HTTP ${easyRes.status} (Check QR scan in Admin)`;

    return {
      status: "failed",
      channel: "openwa",
      providerResponse: cleanErr,
    };
  } catch (err) {
    return {
      status: "failed",
      channel: "openwa",
      providerResponse:
        err instanceof Error
          ? `OpenWA background worker unavailable: ${err.message}`
          : "OpenWA background worker unavailable.",
    };
  }
}

export async function dispatchStudentNotification(
  input: DispatchNotificationInput
): Promise<DispatchNotificationResult> {
  const parsedPhone = normalizeCustomerPhone(input.phone);
  const targetPhone = parsedPhone.valid ? parsedPhone.e164 : input.phone;
  const message = formatWhatsAppMessageText(input);

  const delivery = parsedPhone.valid
    ? await sendViaOpenWa(parsedPhone.waDigits, message)
    : {
        status: "failed" as const,
        channel: "invalid_phone",
        providerResponse: "Invalid customer mobile number.",
      };

  try {
    const [logsCol, bookingsCol] = await Promise.all([
      getNotificationLogsCollection(),
      getBookingsCollection(),
    ]);
    const now = new Date();
    await Promise.all([
      logsCol.insertOne({
        registrationNumber: input.registrationNumber,
        bookingId: input.bookingId,
        seatId: input.seatId,
        studentName: input.studentName,
        phone: targetPhone,
        eventType: input.eventType,
        channel: delivery.channel,
        status: delivery.status,
        message,
        providerResponse: delivery.providerResponse,
        createdAt: now,
      }),
      bookingsCol.updateOne(
        { _id: input.bookingId },
        {
          $set: {
            notificationStatus: delivery.status,
            notificationChannel: delivery.channel,
            updatedAt: now,
          },
        }
      ),
    ]);
  } catch {
    // Non-fatal if audit log write fails
  }

  return {
    status: delivery.status,
    channel: delivery.channel,
    message,
    providerResponse: delivery.providerResponse,
  };
}
