import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { logAdminAudit } from "@/lib/admin-auth";
import { getPaymentsCollection } from "@/lib/mongodb";
import {
  applyVerifiedPaymentState,
  fetchPhonePeOrderStatus,
  getPhonePeConfig,
  VerifiedGatewayStatus,
  verifyPhonePeV1Checksum,
  verifyPhonePeV2WebhookAuth,
} from "@/lib/phonepe";

export async function POST(request: NextRequest) {
  await connection();

  const config = getPhonePeConfig();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "phonepe";

  if (!config.webhookConfigured) {
    return NextResponse.json(
      { error: "PhonePe webhook authentication is not configured." },
      { status: 503 }
    );
  }

  let rawBodyText = "";
  try {
    rawBodyText = await request.text();
  } catch {
    return NextResponse.json({ error: "Invalid body." }, { status: 400 });
  }

  if (config.mode === "v2") {
    const authHeader = request.headers.get("authorization");
    if (!verifyPhonePeV2WebhookAuth(authHeader)) {
      await logAdminAudit({
        action: "payment.webhook_rejected",
        actor: "phonepe-webhook",
        ip,
        details: "Rejected PhonePe v2 webhook with invalid SHA256 Authorization",
        severity: "warning",
      });
      return NextResponse.json({ error: "Unauthorized webhook." }, { status: 401 });
    }

    let body: {
      event?: string;
      payload?: {
        orderId?: string;
        merchantOrderId?: string;
        state?: string;
        amount?: number;
        paymentDetails?: Array<{
          transactionId?: string;
          paymentMode?: string;
        }>;
      };
    };
    try {
      body = JSON.parse(rawBodyText);
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
    }

    const payload = body.payload;
    const merchantOrderId = payload?.merchantOrderId?.trim() ?? "";
    if (!merchantOrderId) {
      return NextResponse.json({ received: true });
    }

    const paymentsCol = await getPaymentsCollection();
    const txDoc = await paymentsCol.findOne({ merchantOrderId });
    if (!txDoc) {
      return NextResponse.json({ received: true });
    }

    const rawState = (payload?.state ?? "PENDING").toUpperCase();
    const mappedState: VerifiedGatewayStatus["state"] =
      rawState === "COMPLETED" || body.event === "checkout.order.completed"
        ? "COMPLETED"
        : rawState === "FAILED" || body.event === "checkout.order.failed"
          ? "FAILED"
          : "PENDING";

    const detail = payload?.paymentDetails?.[0];
    const verified: VerifiedGatewayStatus = {
      state: mappedState,
      amountPaise:
        typeof payload?.amount === "number"
          ? payload.amount
          : txDoc.amountPaise,
      gatewayOrderId: payload?.orderId,
      gatewayTransactionId: detail?.transactionId,
      paymentMode: detail?.paymentMode,
      rawState,
    };

    const result = await applyVerifiedPaymentState({
      txDoc,
      verified,
      verifiedBy: "webhook",
    });

    await logAdminAudit({
      action: `payment.webhook_${result.transaction.status.toLowerCase()}`,
      actor: "phonepe-webhook",
      ip,
      target: merchantOrderId,
      details: `${result.message} (Seat ${txDoc.seatId}, ₹${txDoc.amountRupees})`,
      severity: result.transaction.status === "FAILED" ? "warning" : "info",
    });

    return NextResponse.json({
      received: true,
      status: result.transaction.status,
    });
  }

  // PhonePe PG v1 X-VERIFY webhook
  let v1Body: { response?: string };
  try {
    v1Body = JSON.parse(rawBodyText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const base64Response = v1Body.response ?? "";
  const xVerify = request.headers.get("x-verify");
  if (!base64Response || !verifyPhonePeV1Checksum(base64Response, xVerify)) {
    await logAdminAudit({
      action: "payment.webhook_rejected",
      actor: "phonepe-webhook-v1",
      ip,
      details: "Rejected PhonePe v1 webhook with invalid X-VERIFY checksum",
      severity: "warning",
    });
    return NextResponse.json({ error: "Invalid X-VERIFY checksum." }, { status: 401 });
  }

  let decoded: {
    code?: string;
    data?: {
      merchantTransactionId?: string;
      transactionId?: string;
      amount?: number;
      state?: string;
      paymentInstrument?: { type?: string };
    };
  };
  try {
    decoded = JSON.parse(Buffer.from(base64Response, "base64").toString("utf8"));
  } catch {
    return NextResponse.json({ error: "Invalid encoded payload." }, { status: 400 });
  }

  const merchantOrderId = decoded.data?.merchantTransactionId?.trim() ?? "";
  if (!merchantOrderId) {
    return NextResponse.json({ received: true });
  }

  const paymentsCol = await getPaymentsCollection();
  const txDoc = await paymentsCol.findOne({ merchantOrderId });
  if (!txDoc) {
    return NextResponse.json({ received: true });
  }

  // Double-verify status directly with PhonePe v1 Status API before settling
  const verified = await fetchPhonePeOrderStatus(merchantOrderId);
  const result = await applyVerifiedPaymentState({
    txDoc,
    verified,
    verifiedBy: "webhook",
  });

  await logAdminAudit({
    action: `payment.webhook_${result.transaction.status.toLowerCase()}`,
    actor: "phonepe-webhook-v1",
    ip,
    target: merchantOrderId,
    details: `${result.message} (Seat ${txDoc.seatId}, ₹${txDoc.amountRupees})`,
    severity: result.transaction.status === "FAILED" ? "warning" : "info",
  });

  return NextResponse.json({
    received: true,
    status: result.transaction.status,
  });
}
