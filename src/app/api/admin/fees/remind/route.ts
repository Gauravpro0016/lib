import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import {
  generateRegistrationNumber,
  getBookingsCollection,
} from "@/lib/mongodb";
import { dispatchStudentNotification } from "@/lib/notifications";
import { getTodayDateString } from "@/lib/seats";

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function POST(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  let body: { date?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const date =
    typeof body.date === "string" && isValidDateString(body.date)
      ? body.date
      : getTodayDateString();

  try {
    const col = await getBookingsCollection();
    const dueBookings = await col
      .find({
        date,
        status: { $in: ["active", "checked-in"] },
        feeStatus: { $in: ["pending", "partial"] },
      })
      .toArray();

    const dueWithPhone = dueBookings.filter((b) => Boolean(b.phone));
    if (dueWithPhone.length === 0) {
      return NextResponse.json({
        count: 0,
        reminders: [],
        message: `No pending or partial fee dues with a phone number for ${date}.`,
      });
    }

    const reminders = [];
    for (const doc of dueWithPhone) {
      const registrationNumber =
        doc.registrationNumber ||
        generateRegistrationNumber(doc.seatId, doc.date);

      const dispatch = await dispatchStudentNotification({
        bookingId: doc._id!,
        registrationNumber,
        studentName: doc.studentName,
        phone: doc.phone,
        seatId: doc.seatId,
        date: doc.date,
        timingLabel: doc.timingLabel,
        price: doc.price,
        amountPaid: doc.amountPaid ?? 0,
        eventType: "fee_reminder",
      });

      reminders.push({
        bookingId: doc._id!.toString(),
        registrationNumber,
        seatId: doc.seatId,
        studentName: doc.studentName,
        phone: doc.phone,
        balance: Math.max(doc.price - (doc.amountPaid ?? 0), 0),
        status: dispatch.status,
        message: dispatch.message,
      });
    }

    await logAdminAudit({
      action: "notification.bulk_fee_reminder",
      actor: auth.session.sub,
      ip: auth.ip,
      target: date,
      details: `Dispatched ${reminders.length} Meta WhatsApp Cloud reminder(s) for ${date}`,
    });

    const autoSent = reminders.filter((r) => r.status === "sent").length;
    const failed = reminders.filter((r) => r.status === "failed").length;
    return NextResponse.json({
      count: reminders.length,
      autoSent,
      failed,
      reminders,
      message:
        autoSent > 0
          ? `Sent ${autoSent} of ${reminders.length} WhatsApp fee reminder(s) via Meta Cloud API.`
          : failed > 0
            ? `Attempted ${reminders.length} reminder(s), ${failed} failed. Check Meta WhatsApp Cloud status in Admin.`
            : `Logged ${reminders.length} reminder(s). Configure WHATSAPP_CLOUD_ACCESS_TOKEN and WHATSAPP_CLOUD_PHONE_NUMBER_ID.`,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to prepare bulk fee reminders.",
      },
      { status: 503 }
    );
  }
}
