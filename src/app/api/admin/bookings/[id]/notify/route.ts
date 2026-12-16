import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { ObjectId } from "mongodb";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import {
  generateRegistrationNumber,
  getBookingsCollection,
} from "@/lib/mongodb";
import { dispatchStudentNotification } from "@/lib/notifications";
import { NotificationEventType } from "@/lib/seats";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid booking id." }, { status: 400 });
  }

  let body: { eventType?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    const col = await getBookingsCollection();
    const doc = await col.findOne({ _id: new ObjectId(id) });
    if (!doc) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    if (!doc.phone) {
      return NextResponse.json(
        { error: "No customer mobile number recorded for this booking." },
        { status: 400 }
      );
    }

    const registrationNumber =
      doc.registrationNumber ||
      generateRegistrationNumber(doc.seatId, doc.date);

    if (!doc.registrationNumber) {
      await col.updateOne(
        { _id: doc._id },
        { $set: { registrationNumber, updatedAt: new Date() } }
      );
    }

    const eventType: NotificationEventType =
      body.eventType === "fee_paid" ||
      body.eventType === "booking_confirmed" ||
      body.eventType === "fee_reminder"
        ? body.eventType
        : doc.feeStatus === "paid"
          ? "fee_paid"
          : doc.feeStatus === "pending" || doc.feeStatus === "partial"
            ? "fee_reminder"
            : "booking_confirmed";

    const notification = await dispatchStudentNotification({
      bookingId: doc._id!,
      registrationNumber,
      studentName: doc.studentName,
      phone: doc.phone,
      seatId: doc.seatId,
      date: doc.date,
      timingLabel: doc.timingLabel,
      price: doc.price,
      amountPaid: doc.amountPaid ?? (doc.feeStatus === "paid" ? doc.price : 0),
      eventType,
    });

    await logAdminAudit({
      action:
        eventType === "fee_reminder"
          ? "notification.fee_reminder"
          : "notification.resend",
      actor: auth.session.sub,
      ip: auth.ip,
      target: `${registrationNumber} (${doc.phone})`,
      details: `Dispatched ${eventType} via ${notification.channel} (${notification.status})`,
    });

    const actionLabel =
      eventType === "fee_paid"
        ? "fee paid receipt"
        : eventType === "fee_reminder"
          ? "WhatsApp fee reminder"
          : "booking confirmation";

    return NextResponse.json({
      registrationNumber,
      notification,
      message:
        notification.status === "sent"
          ? `Sent ${actionLabel} to ${doc.phone} via OpenWA.`
          : notification.status === "failed"
            ? `OpenWA send failed for ${doc.phone}: ${notification.providerResponse || "Start OpenWA and connect WhatsApp QR."}`
            : `OpenWA not configured in .env.local (set OPENWA_API_URL).`,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to dispatch notification.",
      },
      { status: 503 }
    );
  }
}
