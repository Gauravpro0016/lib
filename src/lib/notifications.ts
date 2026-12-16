import { ObjectId } from "mongodb";
import {
  getBookingsCollection,
  getNotificationLogsCollection,
} from "./mongodb";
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

export interface WhatsAppCloudConfig {
  configured: boolean;
  accessToken: string;
  phoneNumberId: string;
  apiVersion: string;
  languageCode: string;
  templates: {
    booking: string;
    feePaid: string;
    feeReminder: string;
  };
}

export interface WhatsAppCloudStatusSnapshot {
  configured: boolean;
  connected: boolean;
  phoneNumberId: string;
  apiVersion: string;
  displayPhoneNumber?: string | null;
  verifiedName?: string | null;
  qualityRating?: string | null;
  templates: {
    booking: string | null;
    feePaid: string | null;
    feeReminder: string | null;
  };
  error?: string | null;
}

function stripQuotes(value: string | undefined): string {
  return (value?.trim() || "").replace(/^["']|["']$/g, "");
}

export function getWhatsAppCloudConfig(): WhatsAppCloudConfig {
  const accessToken = stripQuotes(process.env.WHATSAPP_CLOUD_ACCESS_TOKEN);
  const phoneNumberId = stripQuotes(process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID);
  const apiVersion =
    stripQuotes(process.env.WHATSAPP_CLOUD_API_VERSION) || "v21.0";
  const languageCode =
    stripQuotes(process.env.WHATSAPP_CLOUD_LANGUAGE) || "en_US";

  const booking = stripQuotes(process.env.WHATSAPP_TEMPLATE_BOOKING);
  const feePaid = stripQuotes(process.env.WHATSAPP_TEMPLATE_FEE_PAID);
  const feeReminder = stripQuotes(process.env.WHATSAPP_TEMPLATE_FEE_REMINDER);

  return {
    configured: Boolean(accessToken && phoneNumberId),
    accessToken,
    phoneNumberId,
    apiVersion,
    languageCode,
    templates: {
      booking,
      feePaid,
      feeReminder,
    },
  };
}

export function getNotificationProviderStatus() {
  const cfg = getWhatsAppCloudConfig();
  return {
    configured: cfg.configured,
    activeProvider: "whatsapp_cloud",
    phoneNumberId: cfg.phoneNumberId,
    apiVersion: cfg.apiVersion,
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

export async function getWhatsAppCloudStatus(): Promise<WhatsAppCloudStatusSnapshot> {
  const cfg = getWhatsAppCloudConfig();
  const templates = {
    booking: cfg.templates.booking || null,
    feePaid: cfg.templates.feePaid || null,
    feeReminder: cfg.templates.feeReminder || null,
  };

  if (!cfg.configured) {
    return {
      configured: false,
      connected: false,
      phoneNumberId: cfg.phoneNumberId,
      apiVersion: cfg.apiVersion,
      templates,
      error: process.env.VERCEL
        ? "Set WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_CLOUD_PHONE_NUMBER_ID in Vercel Environment Variables."
        : "Set WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_CLOUD_PHONE_NUMBER_ID in .env.local.",
    };
  }

  try {
    const url = `https://graph.facebook.com/${encodeURIComponent(
      cfg.apiVersion
    )}/${encodeURIComponent(
      cfg.phoneNumberId
    )}?fields=display_phone_number,verified_name,quality_rating`;

    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      display_phone_number?: string;
      verified_name?: string;
      quality_rating?: string;
      error?: { message?: string; code?: number };
    };

    if (!res.ok) {
      return {
        configured: true,
        connected: false,
        phoneNumberId: cfg.phoneNumberId,
        apiVersion: cfg.apiVersion,
        templates,
        error:
          data.error?.message ||
          `Meta Graph API error (HTTP ${res.status}). Check your Access Token and Phone Number ID.`,
      };
    }

    return {
      configured: true,
      connected: true,
      phoneNumberId: cfg.phoneNumberId,
      apiVersion: cfg.apiVersion,
      displayPhoneNumber: data.display_phone_number ?? null,
      verifiedName: data.verified_name ?? null,
      qualityRating: data.quality_rating ?? null,
      templates,
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      phoneNumberId: cfg.phoneNumberId,
      apiVersion: cfg.apiVersion,
      templates,
      error:
        err instanceof Error
          ? `Could not reach Meta Graph API: ${err.message}`
          : "Could not reach Meta Graph API.",
    };
  }
}

async function callMetaMessagesApi(
  cfg: WhatsAppCloudConfig,
  payload: Record<string, unknown>
): Promise<{
  status: NotificationDeliveryStatus;
  channel: string;
  providerResponse: string;
}> {
  const endpoint = `https://graph.facebook.com/${encodeURIComponent(
    cfg.apiVersion
  )}/${encodeURIComponent(cfg.phoneNumberId)}/messages`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number; error_data?: { details?: string } };
    };

    if (res.ok) {
      const msgId = data.messages?.[0]?.id;
      return {
        status: "sent",
        channel: "whatsapp_cloud",
        providerResponse: msgId
          ? `Meta Cloud API sent (id: ${msgId})`
          : "Sent via Meta WhatsApp Cloud API",
      };
    }

    const code = data.error?.code;
    const detail = data.error?.error_data?.details || data.error?.message || "";
    if (code === 131047) {
      return {
        status: "failed",
        channel: "whatsapp_cloud",
        providerResponse:
          "Meta error 131047: Outside 24h window — configure an approved Utility template (WHATSAPP_TEMPLATE_*) or send a message from this student number first during testing.",
      };
    }
    if (code === 190) {
      return {
        status: "failed",
        channel: "whatsapp_cloud",
        providerResponse:
          "Meta error 190: WHATSAPP_CLOUD_ACCESS_TOKEN expired or invalid. Generate a permanent System User token in Meta Business Settings.",
      };
    }

    return {
      status: "failed",
      channel: "whatsapp_cloud",
      providerResponse:
        detail.slice(0, 220) || `Meta Cloud API HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      status: "failed",
      channel: "whatsapp_cloud",
      providerResponse:
        err instanceof Error
          ? `Meta Cloud API request failed: ${err.message}`
          : "Meta Cloud API request failed.",
    };
  }
}

async function sendViaWhatsAppCloud(
  waDigits: string,
  input: DispatchNotificationInput,
  message: string
): Promise<{
  status: NotificationDeliveryStatus;
  channel: string;
  providerResponse: string;
}> {
  const cfg = getWhatsAppCloudConfig();
  if (!cfg.configured) {
    return {
      status: "queued_local",
      channel: "whatsapp_cloud_unconfigured",
      providerResponse:
        "Configure WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_CLOUD_PHONE_NUMBER_ID.",
    };
  }

  const templateName =
    input.eventType === "fee_paid"
      ? cfg.templates.feePaid
      : input.eventType === "fee_reminder"
        ? cfg.templates.feeReminder
        : cfg.templates.booking;

  if (templateName) {
    const amount =
      input.eventType === "fee_paid"
        ? input.amountPaid > 0
          ? input.amountPaid
          : input.price
        : input.eventType === "fee_reminder"
          ? Math.max(input.price - input.amountPaid, 0)
          : input.price;

    return callMetaMessagesApi(cfg, {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: waDigits,
      type: "template",
      template: {
        name: templateName,
        language: { code: cfg.languageCode },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: input.studentName },
              { type: "text", text: input.seatId },
              { type: "text", text: input.timingLabel },
              { type: "text", text: input.date },
              { type: "text", text: input.registrationNumber },
              { type: "text", text: `₹${amount}` },
            ],
          },
        ],
      },
    });
  }

  return callMetaMessagesApi(cfg, {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: waDigits,
    type: "text",
    text: {
      preview_url: false,
      body: message,
    },
  });
}

export async function sendTestWhatsAppMessage(
  rawPhone: string,
  mode: "hello_world" | "text" = "hello_world"
): Promise<{
  ok: boolean;
  phone: string;
  detail: string;
}> {
  const cfg = getWhatsAppCloudConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      phone: rawPhone,
      detail:
        "Set WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_CLOUD_PHONE_NUMBER_ID first.",
    };
  }

  const parsed = normalizeCustomerPhone(rawPhone);
  if (!parsed.valid) {
    return {
      ok: false,
      phone: rawPhone,
      detail: "Enter a valid 10-digit mobile number.",
    };
  }

  const payload =
    mode === "hello_world"
      ? {
          messaging_product: "whatsapp",
          to: parsed.waDigits,
          type: "template",
          template: {
            name: "hello_world",
            language: { code: "en_US" },
          },
        }
      : {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: parsed.waDigits,
          type: "text",
          text: {
            preview_url: false,
            body: "Vidya Library: Meta WhatsApp Cloud API test message connected successfully!",
          },
        };

  const result = await callMetaMessagesApi(cfg, payload);
  return {
    ok: result.status === "sent",
    phone: parsed.e164,
    detail: result.providerResponse,
  };
}

export async function dispatchStudentNotification(
  input: DispatchNotificationInput
): Promise<DispatchNotificationResult> {
  const parsedPhone = normalizeCustomerPhone(input.phone);
  const targetPhone = parsedPhone.valid ? parsedPhone.e164 : input.phone;
  const message = formatWhatsAppMessageText(input);

  const delivery = parsedPhone.valid
    ? await sendViaWhatsAppCloud(parsedPhone.waDigits, input, message)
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
    // Non-fatal if log write fails
  }

  return {
    status: delivery.status,
    channel: delivery.channel,
    message,
    providerResponse: delivery.providerResponse,
  };
}
