import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { ObjectId } from "mongodb";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import {
  buildLiveSeatFilter,
  generateRegistrationNumber,
  getBookingsCollection,
  getLiveFeeSettings,
  getSeatOverridesCollection,
  SeatBookingDocument,
  serializeBooking,
  serializeSeatOverride,
} from "@/lib/mongodb";
import { dispatchStudentNotification } from "@/lib/notifications";
import { getPhonePeConfig } from "@/lib/phonepe";
import {
  buildBookingPlans,
  CLOSE_HOUR,
  doTimingsOverlap,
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

function dbErrorResponse(error: unknown) {
  const message =
    error instanceof Error ? error.message : "Database connection failed";
  return NextResponse.json(
    {
      error:
        "Unable to connect to MongoDB. Ensure MongoDB is running or configure MONGODB_URI in .env.local.",
      details: message,
      dbConnected: false,
    },
    { status: 503 }
  );
}

export async function GET(request: NextRequest) {
  await connection();

  const dateParam = request.nextUrl.searchParams.get("date");
  const date =
    dateParam && isValidDateString(dateParam)
      ? dateParam
      : getTodayDateString();

  try {
    const [collection, fees, overridesCol] = await Promise.all([
      getBookingsCollection(),
      getLiveFeeSettings(),
      getSeatOverridesCollection(),
    ]);

    const [docs, maintenanceDocs] = await Promise.all([
      collection
        .find(buildLiveSeatFilter(date))
        .sort({ createdAt: -1 })
        .toArray(),
      overridesCol.find({ status: "maintenance" }).toArray(),
    ]);

    const phonepe = getPhonePeConfig();

    return NextResponse.json({
      date,
      dbConnected: true,
      fees,
      plans: buildBookingPlans(fees),
      phonepe: {
        configured: phonepe.configured,
        env: phonepe.env,
        mode: phonepe.mode,
      },
      maintenanceSeats: maintenanceDocs.map(serializeSeatOverride),
      bookings: docs.map(serializeBooking),
    });
  } catch (error) {
    return dbErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  await connection();

  let body: {
    seatId?: unknown;
    studentName?: unknown;
    phone?: unknown;
    planId?: unknown;
    startHour?: unknown;
    date?: unknown;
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

  if (!SEAT_MAP.has(seatId)) {
    return NextResponse.json(
      { error: "Please select a valid library seat." },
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
      { error: "Invalid plan. Choose 6 Hour Plan or Full Day Plan." },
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
          error: `Seat ${seatId} is currently marked under maintenance by Admin${
            seatOverride.note ? ` (${seatOverride.note})` : ""
          }.`,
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
          {
            error:
              "For the 6-hour plan, start timing must be between 8:00 AM and 4:00 PM (ends by 10:00 PM).",
          },
          { status: 400 }
        );
      }
      startHour = parsedStart;
      endHour = parsedStart + plan.durationHours;
    }

    // Check overlapping active, checked-in, or unexpired pending_payment holds
    const existingForSeat = await collection
      .find(buildLiveSeatFilter(date, seatId))
      .toArray();

    const conflict = existingForSeat.find((booking) =>
      doTimingsOverlap(
        startHour,
        endHour,
        booking.startHour,
        booking.endHour
      )
    );

    if (conflict) {
      return NextResponse.json(
        {
          error: `Seat ${seatId} is already booked by ${conflict.studentName} (${conflict.timingLabel}).`,
          conflict: serializeBooking(conflict),
        },
        { status: 409 }
      );
    }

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
      price: plan.price,
      amountPaid: 0,
      feeStatus: "pending",
      paymentProvider: "counter",
      notes: "",
      date,
      startHour,
      endHour,
      timingLabel,
      status: "active",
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
      price: plan.price,
      amountPaid: 0,
      eventType: "booking_confirmed",
    });

    doc.notificationStatus = notification.status;
    doc.notificationChannel = notification.channel;

    return NextResponse.json(
      {
        message: `Seat ${seatId} booked! Reg No: ${registrationNumber}`,
        booking: serializeBooking(doc),
        notification,
      },
      { status: 201 }
    );
  } catch (error) {
    return dbErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  await connection();

  // Only authenticated Admin sessions can release/cancel bookings
  const auth = await requireAdminRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!ObjectId.isValid(id)) {
    return NextResponse.json(
      { error: "Invalid booking id." },
      { status: 400 }
    );
  }

  try {
    const collection = await getBookingsCollection();
    const res = await collection.updateOne(
      {
        _id: new ObjectId(id),
        status: { $in: ["active", "checked-in"] },
      },
      { $set: { status: "cancelled", updatedAt: new Date() } }
    );

    if (res.matchedCount === 0) {
      return NextResponse.json(
        { error: "Active booking not found." },
        { status: 404 }
      );
    }

    await logAdminAudit({
      action: "booking.release",
      actor: auth.session.sub,
      ip: auth.ip,
      target: id,
      details: `Released booking ${id}`,
    });

    return NextResponse.json({ message: "Seat booking released." });
  } catch (error) {
    return dbErrorResponse(error);
  }
}
