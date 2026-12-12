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
  paymentRef?: string;
}

export interface DispatchNotificationResult {
  status: NotificationDeliveryStatus;
  channel: string;
  message: string;
  whatsappUrl: string | null;
  providerResponse?: string;
}

export function getNotificationProviderStatus() {
  const hasFast2Sms = Boolean(process.env.FAST2SMS_API_KEY?.trim());
  const hasTwilio = Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim()
  );
  const hasWebhook = Boolean(process.env.SMS_WEBHOOK_URL?.trim());

  const activeProvider = hasFast2Sms
    ? "fast2sms"
    : hasTwilio
      ? "twilio"
      : hasWebhook
        ? "webhook"
        : "none";

  return {
    configured: activeProvider !== "none",
    activeProvider,
  };
}

export function formatBookingSmsText(input: {
  registrationNumber: string;
  studentName: string;
  seatId: string;
  date: string;
  timingLabel: string;
  price: number;
  amountPaid: number;
  eventType: NotificationEventType;
  paymentRef?: string;
}): string {
  if (input.eventType === "fee_paid") {
    const paid = input.amountPaid > 0 ? input.amountPaid : input.price;
    const refPart = input.paymentRef ? ` Ref: ${input.paymentRef}.` : "";
    return `Vidya Library: Hi ${input.studentName}, your fees ₹${paid} are successfully paid & verified! Reg No: ${input.registrationNumber}. Seat ${input.seatId} (${input.timingLabel}, ${input.date}) is confirmed.${refPart}`;
  }

  return `Vidya Library: Hi ${input.studentName}, Seat ${input.seatId} (${input.timingLabel}, ${input.date}) is successfully booked! Reg No: ${input.registrationNumber}. Fee: ₹${input.price} (Pay at desk or online).`;
}

export function buildWhatsAppReceiptUrl(
  rawPhone: string,
  message: string
): string | null {
  const parsed = normalizeCustomerPhone(rawPhone);
  if (!parsed.valid || !parsed.waDigits) return null;
  return `https://wa.me/${parsed.waDigits}?text=${encodeURIComponent(message)}`;
}

async function sendViaConfiguredProvider(params: {
  e164Phone: string;
  local10: string;
  message: string;
  payload: DispatchNotificationInput;
}): Promise<{
  status: NotificationDeliveryStatus;
  channel: string;
  providerResponse?: string;
}> {
  const fast2SmsKey = process.env.FAST2SMS_API_KEY?.trim();
  if (fast2SmsKey && params.local10.length === 10) {
    try {
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: fast2SmsKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "q",
          message: params.message,
          language: "english",
          flash: 0,
          numbers: params.local10,
        }),
        cache: "no-store",
      });
      const text = await res.text();
      return {
        status: res.ok ? "sent" : "failed",
        channel: "fast2sms",
        providerResponse: text.slice(0, 220),
      };
    } catch (err) {
      return {
        status: "failed",
        channel: "fast2sms",
        providerResponse: err instanceof Error ? err.message : "Network error",
      };
    }
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const to = twilioFrom.startsWith("whatsapp:")
        ? `whatsapp:${params.e164Phone}`
        : params.e164Phone;
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`, "utf8").toString(
        "base64"
      );
      const body = new URLSearchParams({
        From: twilioFrom,
        To: to,
        Body: params.message,
      });

      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
          twilioSid
        )}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: body.toString(),
          cache: "no-store",
        }
      );
      const text = await res.text();
      return {
        status: res.ok ? "sent" : "failed",
        channel: twilioFrom.startsWith("whatsapp:")
          ? "twilio_whatsapp"
          : "twilio_sms",
        providerResponse: text.slice(0, 220),
      };
    } catch (err) {
      return {
        status: "failed",
        channel: "twilio",
        providerResponse: err instanceof Error ? err.message : "Network error",
      };
    }
  }

  const webhookUrl = process.env.SMS_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      const webhookSecret = process.env.SMS_WEBHOOK_SECRET?.trim();
      if (webhookSecret) {
        headers["X-Webhook-Secret"] = webhookSecret;
      }

      const res = await fetch(webhookUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          eventType: params.payload.eventType,
          registrationNumber: params.payload.registrationNumber,
          phone: params.e164Phone,
          studentName: params.payload.studentName,
          seatId: params.payload.seatId,
          date: params.payload.date,
          timingLabel: params.payload.timingLabel,
          price: params.payload.price,
          amountPaid: params.payload.amountPaid,
          paymentRef: params.payload.paymentRef,
          message: params.message,
        }),
        cache: "no-store",
      });
      const text = await res.text();
      return {
        status: res.ok ? "sent" : "failed",
        channel: "sms_webhook",
        providerResponse: text.slice(0, 220),
      };
    } catch (err) {
      return {
        status: "failed",
        channel: "sms_webhook",
        providerResponse: err instanceof Error ? err.message : "Network error",
      };
    }
  }

  return {
    status: "queued_local",
    channel: "receipt_whatsapp_ready",
    providerResponse:
      "No SMS gateway API key configured in .env.local; registration receipt logged and ready via WhatsApp/screen.",
  };
}

export async function dispatchStudentNotification(
  input: DispatchNotificationInput
): Promise<DispatchNotificationResult> {
  const parsedPhone = normalizeCustomerPhone(input.phone);
  const targetPhone = parsedPhone.valid ? parsedPhone.e164 : input.phone;
  const message = formatBookingSmsText(input);
  const whatsappUrl = buildWhatsAppReceiptUrl(targetPhone, message);

  const delivery = parsedPhone.valid
    ? await sendViaConfiguredProvider({
        e164Phone: parsedPhone.e164,
        local10: parsedPhone.local10,
        message,
        payload: input,
      })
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
    whatsappUrl,
    providerResponse: delivery.providerResponse,
  };
}
