import { createHash, timingSafeEqual } from "crypto";
import { NextRequest } from "next/server";
import {
  getBookingsCollection,
  getPaymentsCollection,
  PaymentTransactionDocument,
  serializeBooking,
  serializePaymentTransaction,
} from "./mongodb";
import {
  buildWhatsAppReceiptUrl,
  dispatchStudentNotification,
  DispatchNotificationResult,
  formatBookingSmsText,
} from "./notifications";
import { PaymentTransactionRecord, SeatBookingRecord } from "./seats";

export type PhonePeEnv = "sandbox" | "production";
export type PhonePeMode = "v2" | "v1";

export interface PhonePeConfig {
  env: PhonePeEnv;
  mode: PhonePeMode;
  configured: boolean;
  webhookConfigured: boolean;
  clientId: string;
  clientVersion: string;
  clientSecret: string;
  webhookUsername: string;
  webhookPassword: string;
  merchantId: string;
  saltKey: string;
  saltIndex: string;
  appBaseUrl: string;
}

interface CachedOAuthToken {
  accessToken: string;
  expiresAtMs: number;
  cacheKey: string;
}

declare global {
  var _phonePeOAuthCache: CachedOAuthToken | undefined;
}

export function getPhonePeConfig(): PhonePeConfig {
  const env: PhonePeEnv =
    process.env.PHONEPE_ENV?.trim().toLowerCase() === "production"
      ? "production"
      : "sandbox";
  const mode: PhonePeMode =
    process.env.PHONEPE_MODE?.trim().toLowerCase() === "v1" ? "v1" : "v2";

  const clientId = process.env.PHONEPE_CLIENT_ID?.trim() ?? "";
  const clientVersion = process.env.PHONEPE_CLIENT_VERSION?.trim() || "1";
  const clientSecret = process.env.PHONEPE_CLIENT_SECRET?.trim() ?? "";
  const webhookUsername = process.env.PHONEPE_WEBHOOK_USERNAME?.trim() ?? "";
  const webhookPassword = process.env.PHONEPE_WEBHOOK_PASSWORD?.trim() ?? "";

  const merchantId = process.env.PHONEPE_MERCHANT_ID?.trim() ?? "";
  const saltKey = process.env.PHONEPE_SALT_KEY?.trim() ?? "";
  const saltIndex = process.env.PHONEPE_SALT_INDEX?.trim() || "1";
  const appBaseUrl =
    process.env.APP_BASE_URL?.trim().replace(/\/+$/, "") || "";

  const v2Ready = clientId.length > 0 && clientSecret.length > 0;
  const v1Ready = merchantId.length > 0 && saltKey.length > 0;
  const configured = mode === "v2" ? v2Ready : v1Ready;
  const webhookConfigured =
    mode === "v2"
      ? webhookUsername.length > 0 && webhookPassword.length > 0
      : v1Ready;

  return {
    env,
    mode,
    configured,
    webhookConfigured,
    clientId,
    clientVersion,
    clientSecret,
    webhookUsername,
    webhookPassword,
    merchantId,
    saltKey,
    saltIndex,
    appBaseUrl,
  };
}

export function resolveBaseUrl(request: NextRequest, config: PhonePeConfig): string {
  if (config.appBaseUrl) return config.appBaseUrl;
  const proto =
    request.headers.get("x-forwarded-proto") ??
    (request.nextUrl.protocol.replace(":", "") || "http");
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    "localhost:3000";
  return `${proto}://${host}`;
}

function getEndpoints(config: PhonePeConfig) {
  if (config.env === "production") {
    return {
      oauthUrl: "https://api.phonepe.com/apis/identity-manager/v1/oauth/token",
      v2PayUrl: "https://api.phonepe.com/apis/pg/checkout/v2/pay",
      v2StatusBase: "https://api.phonepe.com/apis/pg/checkout/v2/order",
      v1Base: "https://api.phonepe.com/apis/hermes",
    };
  }
  return {
    oauthUrl: "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token",
    v2PayUrl: "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay",
    v2StatusBase:
      "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/order",
    v1Base: "https://api-preprod.phonepe.com/apis/pg-sandbox",
  };
}

function timingSafeHexEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a.toLowerCase(), "utf8");
  const bufB = Buffer.from(b.toLowerCase(), "utf8");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

async function getPhonePeAccessToken(config: PhonePeConfig): Promise<string> {
  const cacheKey = `${config.env}:${config.clientId}:${config.clientVersion}`;
  const now = Date.now();

  if (
    global._phonePeOAuthCache &&
    global._phonePeOAuthCache.cacheKey === cacheKey &&
    global._phonePeOAuthCache.expiresAtMs > now + 60_000
  ) {
    return global._phonePeOAuthCache.accessToken;
  }

  const { oauthUrl } = getEndpoints(config);
  const form = new URLSearchParams({
    client_id: config.clientId,
    client_version: config.clientVersion,
    client_secret: config.clientSecret,
    grant_type: "client_credentials",
  });

  const res = await fetch(oauthUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    cache: "no-store",
  });

  const data = (await res.json()) as {
    access_token?: string;
    expires_at?: number;
    expires_in?: number;
    message?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description ||
        data.message ||
        `PhonePe OAuth failed with HTTP ${res.status}`
    );
  }

  // PhonePe expires_at can be epoch seconds or ms; fall back cleanly to expires_in
  let expiresAtMs = now + 15 * 60_000;
  if (typeof data.expires_at === "number") {
    expiresAtMs =
      data.expires_at < 1e12 ? data.expires_at * 1000 : data.expires_at;
  } else if (typeof data.expires_in === "number") {
    expiresAtMs = now + data.expires_in * 1000;
  }

  global._phonePeOAuthCache = {
    accessToken: data.access_token,
    expiresAtMs,
    cacheKey,
  };

  return data.access_token;
}

export async function createPhonePeCheckoutOrder(params: {
  merchantOrderId: string;
  amountPaise: number;
  redirectUrl: string;
  callbackUrl: string;
  seatId: string;
  studentName: string;
  phone: string;
  date: string;
  planId: string;
}): Promise<{ redirectUrl: string; gatewayOrderId?: string }> {
  const config = getPhonePeConfig();
  if (!config.configured) {
    throw new Error(
      config.mode === "v2"
        ? "PhonePe v2 credentials (PHONEPE_CLIENT_ID & PHONEPE_CLIENT_SECRET) are not configured in .env.local."
        : "PhonePe v1 credentials (PHONEPE_MERCHANT_ID & PHONEPE_SALT_KEY) are not configured in .env.local."
    );
  }

  const endpoints = getEndpoints(config);

  if (config.mode === "v2") {
    const token = await getPhonePeAccessToken(config);
    const payload = {
      merchantOrderId: params.merchantOrderId,
      amount: params.amountPaise,
      expireAfter: 900,
      metaInfo: {
        udf1: params.seatId,
        udf2: params.date,
        udf3: params.planId,
        udf4: params.studentName.slice(0, 60),
      },
      paymentFlow: {
        type: "PG_CHECKOUT",
        message: `Vidya Library Seat ${params.seatId} (${params.date})`,
        merchantUrls: {
          redirectUrl: params.redirectUrl,
        },
      },
    };

    const res = await fetch(endpoints.v2PayUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `O-Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const data = (await res.json()) as {
      orderId?: string;
      redirectUrl?: string;
      state?: string;
      message?: string;
      code?: string;
    };

    if (!res.ok || !data.redirectUrl) {
      throw new Error(
        data.message ||
          `PhonePe checkout creation failed (${data.code || res.status}).`
      );
    }

    return {
      redirectUrl: data.redirectUrl,
      gatewayOrderId: data.orderId,
    };
  }

  // PhonePe PG v1 fallback
  const v1Payload = {
    merchantId: config.merchantId,
    merchantTransactionId: params.merchantOrderId,
    merchantUserId: `VIDYA_${params.seatId}`,
    amount: params.amountPaise,
    redirectUrl: params.redirectUrl,
    redirectMode: "REDIRECT",
    callbackUrl: params.callbackUrl,
    mobileNumber: params.phone.replace(/\D/g, "").slice(-10) || undefined,
    paymentInstrument: {
      type: "PAY_PAGE",
    },
  };

  const base64Payload = Buffer.from(JSON.stringify(v1Payload), "utf8").toString(
    "base64"
  );
  const checksum = createHash("sha256")
    .update(`${base64Payload}/pg/v1/pay${config.saltKey}`)
    .digest("hex");
  const xVerify = `${checksum}###${config.saltIndex}`;

  const res = await fetch(`${endpoints.v1Base}/pg/v1/pay`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-VERIFY": xVerify,
    },
    body: JSON.stringify({ request: base64Payload }),
    cache: "no-store",
  });

  const data = (await res.json()) as {
    success?: boolean;
    message?: string;
    data?: {
      merchantTransactionId?: string;
      instrumentResponse?: {
        redirectInfo?: { url?: string };
      };
    };
  };

  const url = data.data?.instrumentResponse?.redirectInfo?.url;
  if (!res.ok || !data.success || !url) {
    throw new Error(
      data.message || `PhonePe v1 checkout creation failed (${res.status}).`
    );
  }

  return { redirectUrl: url };
}

export interface VerifiedGatewayStatus {
  state: "COMPLETED" | "FAILED" | "PENDING";
  amountPaise: number;
  gatewayOrderId?: string;
  gatewayTransactionId?: string;
  paymentMode?: string;
  rawState: string;
}

export async function fetchPhonePeOrderStatus(
  merchantOrderId: string
): Promise<VerifiedGatewayStatus> {
  const config = getPhonePeConfig();
  if (!config.configured) {
    throw new Error("PhonePe credentials are not configured.");
  }
  const endpoints = getEndpoints(config);

  if (config.mode === "v2") {
    const token = await getPhonePeAccessToken(config);
    const url = `${endpoints.v2StatusBase}/${encodeURIComponent(
      merchantOrderId
    )}/status?details=true`;

    const res = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `O-Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = (await res.json()) as {
      orderId?: string;
      state?: string;
      amount?: number;
      paymentDetails?: Array<{
        transactionId?: string;
        paymentMode?: string;
        state?: string;
      }>;
      message?: string;
    };

    if (!res.ok) {
      throw new Error(
        data.message || `PhonePe status API returned HTTP ${res.status}`
      );
    }

    const rawState = (data.state ?? "PENDING").toUpperCase();
    const mapped: "COMPLETED" | "FAILED" | "PENDING" =
      rawState === "COMPLETED"
        ? "COMPLETED"
        : rawState === "FAILED"
          ? "FAILED"
          : "PENDING";

    const latestDetail = data.paymentDetails?.[0];

    return {
      state: mapped,
      amountPaise: typeof data.amount === "number" ? data.amount : 0,
      gatewayOrderId: data.orderId,
      gatewayTransactionId: latestDetail?.transactionId,
      paymentMode: latestDetail?.paymentMode,
      rawState,
    };
  }

  // PhonePe PG v1 status API
  const path = `/pg/v1/status/${config.merchantId}/${merchantOrderId}`;
  const checksum = createHash("sha256")
    .update(`${path}${config.saltKey}`)
    .digest("hex");
  const xVerify = `${checksum}###${config.saltIndex}`;

  const res = await fetch(`${endpoints.v1Base}${path}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "X-VERIFY": xVerify,
      "X-MERCHANT-ID": config.merchantId,
    },
    cache: "no-store",
  });

  const data = (await res.json()) as {
    success?: boolean;
    code?: string;
    state?: string;
    message?: string;
    data?: {
      transactionId?: string;
      amount?: number;
      state?: string;
      paymentInstrument?: { type?: string };
    };
  };

  if (!res.ok) {
    throw new Error(
      data.message || `PhonePe v1 status API returned HTTP ${res.status}`
    );
  }

  const rawState = (data.data?.state || data.code || "PENDING").toUpperCase();
  const mapped: "COMPLETED" | "FAILED" | "PENDING" =
    rawState === "COMPLETED" || data.code === "PAYMENT_SUCCESS"
      ? "COMPLETED"
      : rawState === "FAILED" ||
          data.code === "PAYMENT_ERROR" ||
          data.code === "PAYMENT_DECLINED"
        ? "FAILED"
        : "PENDING";

  return {
    state: mapped,
    amountPaise: typeof data.data?.amount === "number" ? data.data.amount : 0,
    gatewayTransactionId: data.data?.transactionId,
    paymentMode: data.data?.paymentInstrument?.type,
    rawState,
  };
}

export function verifyPhonePeV2WebhookAuth(authHeader: string | null): boolean {
  const config = getPhonePeConfig();
  if (!config.webhookUsername || !config.webhookPassword || !authHeader) {
    return false;
  }

  const expectedHash = createHash("sha256")
    .update(`${config.webhookUsername}:${config.webhookPassword}`)
    .digest("hex");

  const trimmed = authHeader.trim().replace(/^(SHA256|Bearer|O-Bearer)\s+/i, "");
  return timingSafeHexEquals(trimmed, expectedHash);
}

export function verifyPhonePeV1Checksum(
  base64Response: string,
  xVerifyHeader: string | null
): boolean {
  const config = getPhonePeConfig();
  if (!config.saltKey || !xVerifyHeader) return false;

  const [providedHash, providedIndex] = xVerifyHeader.trim().split("###");
  if (!providedHash) return false;
  if (providedIndex && providedIndex !== config.saltIndex) return false;

  const expectedHash = createHash("sha256")
    .update(`${base64Response}${config.saltKey}`)
    .digest("hex");

  return timingSafeHexEquals(providedHash, expectedHash);
}

export interface ReconcileResult {
  transaction: PaymentTransactionRecord;
  booking: SeatBookingRecord | null;
  notification?: DispatchNotificationResult | null;
  statusChanged: boolean;
  message: string;
}

export async function applyVerifiedPaymentState(params: {
  txDoc: PaymentTransactionDocument;
  verified: VerifiedGatewayStatus;
  verifiedBy: "webhook" | "status_api" | "admin";
}): Promise<ReconcileResult> {
  const { txDoc, verified, verifiedBy } = params;
  const paymentsCol = await getPaymentsCollection();
  const bookingsCol = await getBookingsCollection();
  const now = new Date();

  if (txDoc.status === "COMPLETED") {
    const existingBooking = await bookingsCol.findOne({ _id: txDoc.bookingId });
    const regNo =
      existingBooking?.registrationNumber ||
      txDoc.registrationNumber ||
      txDoc.merchantOrderId;
    const msg = formatBookingSmsText({
      registrationNumber: regNo,
      studentName: txDoc.studentName,
      seatId: txDoc.seatId,
      date: txDoc.date,
      timingLabel: txDoc.timingLabel,
      price: txDoc.amountRupees,
      amountPaid: txDoc.amountRupees,
      eventType: "fee_paid",
      paymentRef: existingBooking?.paymentRef ?? txDoc.gatewayTransactionId,
    });
    return {
      transaction: serializePaymentTransaction(txDoc),
      booking: existingBooking ? serializeBooking(existingBooking) : null,
      notification: {
        status: existingBooking?.notificationStatus ?? "queued_local",
        channel: existingBooking?.notificationChannel ?? "receipt_whatsapp_ready",
        message: msg,
        whatsappUrl: buildWhatsAppReceiptUrl(txDoc.phone, msg),
      },
      statusChanged: false,
      message: `Payment verified! Reg No: ${regNo}.`,
    };
  }

  // Reject partial/tampered amounts even if gateway says COMPLETED
  if (
    verified.state === "COMPLETED" &&
    verified.amountPaise < txDoc.amountPaise
  ) {
    const updatedTx = await paymentsCol.findOneAndUpdate(
      { _id: txDoc._id },
      {
        $set: {
          status: "FAILED",
          gatewayState: `AMOUNT_MISMATCH (${verified.amountPaise} < ${txDoc.amountPaise})`,
          gatewayOrderId: verified.gatewayOrderId ?? txDoc.gatewayOrderId,
          gatewayTransactionId: verified.gatewayTransactionId,
          verifiedBy,
          verifiedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    const updatedBooking = await bookingsCol.findOneAndUpdate(
      { _id: txDoc.bookingId, status: "pending_payment" },
      { $set: { status: "cancelled", updatedAt: now } },
      { returnDocument: "after" }
    );

    return {
      transaction: serializePaymentTransaction(updatedTx ?? txDoc),
      booking: updatedBooking ? serializeBooking(updatedBooking) : null,
      statusChanged: true,
      message: "Verification failed: paid amount does not match seat fee.",
    };
  }

  if (verified.state === "COMPLETED") {
    const paymentRef =
      verified.gatewayTransactionId ||
      verified.gatewayOrderId ||
      txDoc.merchantOrderId;

    const updatedTx = await paymentsCol.findOneAndUpdate(
      { _id: txDoc._id },
      {
        $set: {
          status: "COMPLETED",
          gatewayState: verified.rawState,
          gatewayOrderId: verified.gatewayOrderId ?? txDoc.gatewayOrderId,
          gatewayTransactionId: verified.gatewayTransactionId,
          paymentMode: verified.paymentMode,
          verifiedBy,
          verifiedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    const updatedBooking = await bookingsCol.findOneAndUpdate(
      { _id: txDoc.bookingId },
      {
        $set: {
          status: "active",
          feeStatus: "paid",
          amountPaid: txDoc.amountRupees,
          paymentProvider: "phonepe",
          paymentOrderId: txDoc.merchantOrderId,
          paymentRef,
          updatedAt: now,
        },
        $unset: { holdExpiresAt: "" },
      },
      { returnDocument: "after" }
    );

    const regNo =
      updatedBooking?.registrationNumber ||
      txDoc.registrationNumber ||
      `VL-${txDoc.bookingId.toString().slice(-6).toUpperCase()}`;

    const notification = await dispatchStudentNotification({
      bookingId: txDoc.bookingId,
      registrationNumber: regNo,
      studentName: txDoc.studentName,
      phone: txDoc.phone,
      seatId: txDoc.seatId,
      date: txDoc.date,
      timingLabel: txDoc.timingLabel,
      price: txDoc.amountRupees,
      amountPaid: txDoc.amountRupees,
      eventType: "fee_paid",
      paymentRef,
    });

    if (updatedBooking) {
      updatedBooking.notificationStatus = notification.status;
      updatedBooking.notificationChannel = notification.channel;
    }

    return {
      transaction: serializePaymentTransaction(updatedTx ?? txDoc),
      booking: updatedBooking ? serializeBooking(updatedBooking) : null,
      notification,
      statusChanged: true,
      message: `PhonePe payment verified! Seat ${txDoc.seatId} confirmed (Reg No: ${regNo}).`,
    };
  }

  if (verified.state === "FAILED") {
    const updatedTx = await paymentsCol.findOneAndUpdate(
      { _id: txDoc._id },
      {
        $set: {
          status: "FAILED",
          gatewayState: verified.rawState,
          gatewayOrderId: verified.gatewayOrderId ?? txDoc.gatewayOrderId,
          gatewayTransactionId: verified.gatewayTransactionId,
          verifiedBy,
          verifiedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    const updatedBooking = await bookingsCol.findOneAndUpdate(
      { _id: txDoc.bookingId, status: "pending_payment" },
      { $set: { status: "cancelled", updatedAt: now } },
      { returnDocument: "after" }
    );

    return {
      transaction: serializePaymentTransaction(updatedTx ?? txDoc),
      booking: updatedBooking ? serializeBooking(updatedBooking) : null,
      statusChanged: true,
      message: "PhonePe payment failed. Seat hold has been released.",
    };
  }

  // Still PENDING — check expiration of seat hold
  if (txDoc.expiresAt.getTime() <= now.getTime()) {
    const updatedTx = await paymentsCol.findOneAndUpdate(
      { _id: txDoc._id },
      {
        $set: {
          status: "EXPIRED",
          gatewayState: verified.rawState,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    const updatedBooking = await bookingsCol.findOneAndUpdate(
      { _id: txDoc.bookingId, status: "pending_payment" },
      { $set: { status: "cancelled", updatedAt: now } },
      { returnDocument: "after" }
    );

    return {
      transaction: serializePaymentTransaction(updatedTx ?? txDoc),
      booking: updatedBooking ? serializeBooking(updatedBooking) : null,
      statusChanged: true,
      message: "Payment window expired and seat hold was released.",
    };
  }

  const booking = await bookingsCol.findOne({ _id: txDoc.bookingId });
  return {
    transaction: serializePaymentTransaction(txDoc),
    booking: booking ? serializeBooking(booking) : null,
    statusChanged: false,
    message: "Payment is still processing at PhonePe.",
  };
}

export async function reconcilePhonePeOrder(
  merchantOrderId: string,
  verifiedBy: "status_api" | "admin" = "status_api"
): Promise<ReconcileResult> {
  const paymentsCol = await getPaymentsCollection();
  const txDoc = await paymentsCol.findOne({ merchantOrderId });

  if (!txDoc) {
    throw new Error("Payment order not found.");
  }

  if (txDoc.status === "COMPLETED") {
    const bookingsCol = await getBookingsCollection();
    const booking = await bookingsCol.findOne({ _id: txDoc.bookingId });
    const regNo =
      booking?.registrationNumber ||
      txDoc.registrationNumber ||
      txDoc.merchantOrderId;
    const msg = formatBookingSmsText({
      registrationNumber: regNo,
      studentName: txDoc.studentName,
      seatId: txDoc.seatId,
      date: txDoc.date,
      timingLabel: txDoc.timingLabel,
      price: txDoc.amountRupees,
      amountPaid: txDoc.amountRupees,
      eventType: "fee_paid",
      paymentRef: booking?.paymentRef ?? txDoc.gatewayTransactionId,
    });
    return {
      transaction: serializePaymentTransaction(txDoc),
      booking: booking ? serializeBooking(booking) : null,
      notification: {
        status: booking?.notificationStatus ?? "queued_local",
        channel: booking?.notificationChannel ?? "receipt_whatsapp_ready",
        message: msg,
        whatsappUrl: buildWhatsAppReceiptUrl(txDoc.phone, msg),
      },
      statusChanged: false,
      message: `PhonePe payment verified! Seat ${txDoc.seatId} confirmed (Reg No: ${regNo}).`,
    };
  }

  const verified = await fetchPhonePeOrderStatus(merchantOrderId);
  return applyVerifiedPaymentState({ txDoc, verified, verifiedBy });
}
