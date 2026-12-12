import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { ObjectId } from "mongodb";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import {
  generateRegistrationNumber,
  getBookingsCollection,
  getSeatOverridesCollection,
  serializeBooking,
} from "@/lib/mongodb";
import { dispatchStudentNotification } from "@/lib/notifications";
import {
  BookingSeatStatus,
  doTimingsOverlap,
  FeeStatus,
  normalizeCustomerPhone,
  SEAT_MAP,
} from "@/lib/seats";

const VALID_FEE_STATUSES: FeeStatus[] = ["paid", "pending", "partial", "waived"];
const VALID_SEAT_STATUSES: BookingSeatStatus[] = [
  "active",
  "checked-in",
  "cancelled",
];

export async function PATCH(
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

  let body: {
    seatId?: unknown;
    studentName?: unknown;
    phone?: unknown;
    price?: unknown;
    amountPaid?: unknown;
    feeStatus?: unknown;
    seatStatus?: unknown;
    notes?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  try {
    const col = await getBookingsCollection();
    const existing = await col.findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    }

    const nextSeatId =
      typeof body.seatId === "string" && body.seatId.trim()
        ? body.seatId.trim().toUpperCase()
        : existing.seatId;

    if (!SEAT_MAP.has(nextSeatId)) {
      return NextResponse.json({ error: "Invalid seat id." }, { status: 400 });
    }

    const nextSeatStatus: BookingSeatStatus = VALID_SEAT_STATUSES.includes(
      body.seatStatus as BookingSeatStatus
    )
      ? (body.seatStatus as BookingSeatStatus)
      : existing.status;

    // Check conflicts when moving seats or restoring a cancelled booking
    const seatOrActivationChanged =
      nextSeatId !== existing.seatId ||
      (existing.status === "cancelled" && nextSeatStatus !== "cancelled");

    if (seatOrActivationChanged && nextSeatStatus !== "cancelled") {
      const overridesCol = await getSeatOverridesCollection();
      const seatOverride = await overridesCol.findOne({ seatId: nextSeatId });
      if (seatOverride?.status === "maintenance") {
        return NextResponse.json(
          { error: `Seat ${nextSeatId} is currently under maintenance.` },
          { status: 409 }
        );
      }

      const candidates = await col
        .find({
          seatId: nextSeatId,
          date: existing.date,
          status: { $in: ["active", "checked-in"] },
          _id: { $ne: existing._id },
        })
        .toArray();

      const conflict = candidates.find((b) =>
        doTimingsOverlap(
          existing.startHour,
          existing.endHour,
          b.startHour,
          b.endHour
        )
      );

      if (conflict) {
        return NextResponse.json(
          {
            error: `Seat ${nextSeatId} is already occupied by ${conflict.studentName} (${conflict.timingLabel}).`,
          },
          { status: 409 }
        );
      }
    }

    const nextStudentName =
      typeof body.studentName === "string"
        ? body.studentName.trim()
        : existing.studentName;
    if (nextStudentName.length < 2 || nextStudentName.length > 80) {
      return NextResponse.json(
        { error: "Student name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }

    let nextPhone = existing.phone;
    if (typeof body.phone === "string" && body.phone.trim().length > 0) {
      const parsedPhone = normalizeCustomerPhone(body.phone);
      if (!parsedPhone.valid) {
        return NextResponse.json(
          { error: "Customer phone number must be 10–15 digits." },
          { status: 400 }
        );
      }
      nextPhone = parsedPhone.e164;
    }

    const parsedPrice =
      body.price !== undefined ? Number(body.price) : existing.price;
    if (
      !Number.isInteger(parsedPrice) ||
      parsedPrice < 0 ||
      parsedPrice > 100000
    ) {
      return NextResponse.json(
        { error: "Fee price must be a whole number between 0 and 100000." },
        { status: 400 }
      );
    }

    const nextFeeStatus: FeeStatus = VALID_FEE_STATUSES.includes(
      body.feeStatus as FeeStatus
    )
      ? (body.feeStatus as FeeStatus)
      : existing.feeStatus ?? "pending";

    let nextAmountPaid =
      body.amountPaid !== undefined
        ? Number(body.amountPaid)
        : existing.amountPaid ?? 0;

    if (
      !Number.isFinite(nextAmountPaid) ||
      nextAmountPaid < 0 ||
      nextAmountPaid > 100000
    ) {
      return NextResponse.json(
        { error: "Amount paid must be a valid non-negative number." },
        { status: 400 }
      );
    }
    nextAmountPaid = Math.round(nextAmountPaid);

    // Sync convenient defaults when feeStatus is explicitly changed without explicit amountPaid
    if (body.feeStatus !== undefined && body.amountPaid === undefined) {
      if (nextFeeStatus === "paid") nextAmountPaid = parsedPrice;
      if (nextFeeStatus === "pending" || nextFeeStatus === "waived") {
        nextAmountPaid = 0;
      }
    }

    const nextNotes =
      typeof body.notes === "string"
        ? body.notes.trim().slice(0, 240)
        : existing.notes ?? "";

    const now = new Date();
    const registrationNumber =
      existing.registrationNumber ||
      generateRegistrationNumber(nextSeatId, existing.date);

    const updatedDoc = await col.findOneAndUpdate(
      { _id: existing._id },
      {
        $set: {
          registrationNumber,
          seatId: nextSeatId,
          studentName: nextStudentName,
          phone: nextPhone,
          price: parsedPrice,
          amountPaid: nextAmountPaid,
          feeStatus: nextFeeStatus,
          status: nextSeatStatus,
          notes: nextNotes,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (!updatedDoc) {
      return NextResponse.json(
        { error: "Unable to update booking." },
        { status: 404 }
      );
    }

    let notification = null;
    if (
      existing.feeStatus !== "paid" &&
      nextFeeStatus === "paid" &&
      nextPhone
    ) {
      notification = await dispatchStudentNotification({
        bookingId: updatedDoc._id!,
        registrationNumber,
        studentName: nextStudentName,
        phone: nextPhone,
        seatId: nextSeatId,
        date: updatedDoc.date,
        timingLabel: updatedDoc.timingLabel,
        price: parsedPrice,
        amountPaid: nextAmountPaid,
        eventType: "fee_paid",
      });
      updatedDoc.notificationStatus = notification.status;
      updatedDoc.notificationChannel = notification.channel;
    }

    await logAdminAudit({
      action: "booking.update",
      actor: auth.session.sub,
      ip: auth.ip,
      target: `Seat ${nextSeatId} (${registrationNumber})`,
      details: `Status=${nextSeatStatus}, Fee=${nextFeeStatus} (₹${nextAmountPaid}/₹${parsedPrice})`,
    });

    return NextResponse.json({
      message: `Updated Seat ${nextSeatId} (${nextStudentName}).`,
      booking: serializeBooking(updatedDoc),
      notification,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update booking.",
      },
      { status: 503 }
    );
  }
}
