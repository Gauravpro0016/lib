import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import {
  buildLiveSeatFilter,
  generateRegistrationNumber,
  getBookingsCollection,
  getLiveFeeSettings,
  getSeatOverridesCollection,
  SeatBookingDocument,
  serializeBooking,
} from "@/lib/mongodb";
import { dispatchStudentNotification } from "@/lib/notifications";
import {
  BookingSeatStatus,
  buildBookingPlans,
  CLOSE_HOUR,
  doTimingsOverlap,
  FeeStatus,
  formatTimingRange,
  getTodayDateString,
  normalizeCustomerPhone,
  OPEN_HOUR,
  PlanId,
  SEAT_MAP,
} from "@/lib/seats";

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

const VALID_FEE_STATUSES: FeeStatus[] = ["paid", "pending", "partial", "waived"];
const VALID_SEAT_STATUSES: BookingSeatStatus[] = ["active", "checked-in"];

export async function POST(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  let body: {
    seatId?: unknown;
    studentName?: unknown;
    phone?: unknown;
    planId?: unknown;
    startHour?: unknown;
    date?: unknown;
    feeStatus?: unknown;
    amountPaid?: unknown;
    customPrice?: unknown;
    seatStatus?: unknown;
    notes?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const seatId =
    typeof body.seatId === "string" ? body.seatId.trim().toUpperCase() : "";
  const studentName =
    typeof body.studentName === "string" ? body.studentName.trim() : "";
  const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
  const parsedPhone = normalizeCustomerPhone(rawPhone);
  const planId = body.planId as PlanId;
  const date =
    typeof body.date === "string" && isValidDateString(body.date)
      ? body.date
      : getTodayDateString();
  const feeStatus = VALID_FEE_STATUSES.includes(body.feeStatus as FeeStatus)
    ? (body.feeStatus as FeeStatus)
    : "paid";
  const seatStatus = VALID_SEAT_STATUSES.includes(
    body.seatStatus as BookingSeatStatus
  )
    ? (body.seatStatus as BookingSeatStatus)
    : "checked-in";
  const notes =
    typeof body.notes === "string" ? body.notes.trim().slice(0, 240) : "";

  if (!SEAT_MAP.has(seatId)) {
    return NextResponse.json(
      { error: "Please select a valid library seat (1–45)." },
      { status: 400 }
    );
  }

  if (studentName.length < 2 || studentName.length > 80) {
    return NextResponse.json(
      { error: "Student name must be between 2 and 80 characters." },
      { status: 400 }
    );
  }

  if (!parsedPhone.valid) {
    return NextResponse.json(
      {
        error:
          "Valid 10-digit customer mobile number is required for registration.",
      },
      { status: 400 }
    );
  }

  if (planId !== "6-hour" && planId !== "full-day") {
    return NextResponse.json(
      { error: "Invalid plan. Choose 6-hour or full-day." },
      { status: 400 }
    );
  }

  try {
    const [collection, fees, overridesCol] = await Promise.all([
      getBookingsCollection(),
      getLiveFeeSettings(),
      getSeatOverridesCollection(),
    ]);

    const seatOverride = await overridesCol.findOne({ seatId });
    if (seatOverride?.status === "maintenance") {
      return NextResponse.json(
        {
          error: `Seat ${seatId} is under maintenance. Re-open the seat before assigning a student.`,
        },
        { status: 409 }
      );
    }

    const plans = buildBookingPlans(fees);
    const plan = plans[planId];
    let startHour = OPEN_HOUR;
    let endHour = CLOSE_HOUR;

    if (planId === "6-hour") {
      const parsedStart = Number(body.startHour);
      if (
        !Number.isInteger(parsedStart) ||
        parsedStart < OPEN_HOUR ||
        parsedStart > CLOSE_HOUR - plan.durationHours
      ) {
        return NextResponse.json(
          { error: "6-hour start timing must be between 8 AM and 4 PM." },
          { status: 400 }
        );
      }
      startHour = parsedStart;
      endHour = parsedStart + plan.durationHours;
    }

    const existingForSeat = await collection
      .find(buildLiveSeatFilter(date, seatId))
      .toArray();

    const conflict = existingForSeat.find((b) =>
      doTimingsOverlap(startHour, endHour, b.startHour, b.endHour)
    );
    if (conflict) {
      return NextResponse.json(
        {
          error: `Seat ${seatId} already assigned to ${conflict.studentName} (${conflict.timingLabel}).`,
        },
        { status: 409 }
      );
    }

    const parsedPrice = Number(body.customPrice);
    const price =
      Number.isInteger(parsedPrice) && parsedPrice >= 0 && parsedPrice <= 100000
        ? parsedPrice
        : plan.price;

    const parsedPaid = Number(body.amountPaid);
    const amountPaid =
      feeStatus === "paid"
        ? Number.isInteger(parsedPaid) && parsedPaid >= 0
          ? parsedPaid
          : price
        : feeStatus === "waived" || feeStatus === "pending"
          ? 0
          : Number.isInteger(parsedPaid) && parsedPaid >= 0
            ? Math.min(parsedPaid, price)
            : 0;

    const now = new Date();
    const registrationNumber = generateRegistrationNumber(seatId, date);
    const timingLabel = formatTimingRange(startHour, endHour);

    const doc: SeatBookingDocument = {
      registrationNumber,
      seatId,
      studentName,
      phone: parsedPhone.e164,
      planId: plan.id,
      planLabel: plan.name,
      price,
      amountPaid,
      feeStatus,
      paymentProvider: "counter",
      notes,
      date,
      startHour,
      endHour,
      timingLabel,
      status: seatStatus,
      createdAt: now,
      updatedAt: now,
    };

    const result = await collection.insertOne(doc);
    doc._id = result.insertedId;

    const notification = await dispatchStudentNotification({
      bookingId: doc._id,
      registrationNumber,
      studentName,
      phone: parsedPhone.e164,
      seatId,
      date,
      timingLabel,
      price,
      amountPaid,
      eventType: feeStatus === "paid" ? "fee_paid" : "booking_confirmed",
    });

    doc.notificationStatus = notification.status;
    doc.notificationChannel = notification.channel;

    await logAdminAudit({
      action: "booking.admin_create",
      actor: auth.session.sub,
      ip: auth.ip,
      target: `Seat ${seatId} (${registrationNumber})`,
      details: `Assigned Seat ${seatId} to ${studentName} (${feeStatus.toUpperCase()} • ₹${amountPaid}/${price})`,
    });

    return NextResponse.json(
      {
        message: `Assigned Seat ${seatId} to ${studentName} (Reg No: ${registrationNumber}).`,
        booking: serializeBooking(doc),
        notification,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create booking.",
      },
      { status: 503 }
    );
  }
}
