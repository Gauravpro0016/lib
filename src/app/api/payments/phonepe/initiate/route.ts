import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  buildLiveSeatFilter,
  generateRegistrationNumber,
  getBookingsCollection,
  getLiveFeeSettings,
  getPaymentsCollection,
  getSeatOverridesCollection,
  PaymentTransactionDocument,
  SeatBookingDocument,
  serializeBooking,
} from "@/lib/mongodb";
import {
  createPhonePeCheckoutOrder,
  getPhonePeConfig,
  resolveBaseUrl,
} from "@/lib/phonepe";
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

export async function POST(request: NextRequest) {
  await connection();

  const config = getPhonePeConfig();
  if (!config.configured) {
    return NextResponse.json(
      {
        error:
          "PhonePe Payment Gateway credentials are not configured yet in .env.local. Add PHONEPE_CLIENT_ID & PHONEPE_CLIENT_SECRET (or v1 Merchant ID & Salt Key).",
        phonepeConfigured: false,
      },
      { status: 503 }
    );
  }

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
          "Valid 10-digit customer mobile number is required for registration & payment alerts.",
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
    const [bookingsCol, fees, overridesCol, paymentsCol] = await Promise.all([
      getBookingsCollection(),
      getLiveFeeSettings(),
      getSeatOverridesCollection(),
      getPaymentsCollection(),
    ]);

    const seatOverride = await overridesCol.findOne({ seatId });
    if (seatOverride?.status === "maintenance") {
      return NextResponse.json(
        {
          error: `Seat ${seatId} is currently under maintenance (${
            seatOverride.note || "Unavailable"
          }).`,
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
              "For the 6-hour plan, start timing must be between 8:00 AM and 4:00 PM.",
          },
          { status: 400 }
        );
      }
      startHour = parsedStart;
      endHour = parsedStart + plan.durationHours;
    }

    const existingForSeat = await bookingsCol
      .find(buildLiveSeatFilter(date, seatId))
      .toArray();

    const conflict = existingForSeat.find((b) =>
      doTimingsOverlap(startHour, endHour, b.startHour, b.endHour)
    );
    if (conflict) {
      return NextResponse.json(
        {
          error:
            conflict.status === "pending_payment"
              ? `Seat ${seatId} is temporarily held by another student completing payment (${conflict.timingLabel}).`
              : `Seat ${seatId} is already booked by ${conflict.studentName} (${conflict.timingLabel}).`,
          conflict: serializeBooking(conflict),
        },
        { status: 409 }
      );
    }

    const amountRupees = plan.price;
    const amountPaise = Math.round(amountRupees * 100);
    if (amountPaise < 100) {
      return NextResponse.json(
        { error: "Online PhonePe payment requires a fee of at least ₹1." },
        { status: 400 }
      );
    }

    const now = new Date();
    const holdExpiresAt = new Date(now.getTime() + 15 * 60 * 1000);
    const registrationNumber = generateRegistrationNumber(seatId, date);
    const merchantOrderId = `VIDYA_${Date.now().toString(36).toUpperCase()}_${randomBytes(
      3
    )
      .toString("hex")
      .toUpperCase()}`;
    const timingLabel = formatTimingRange(startHour, endHour);

    const bookingDoc: SeatBookingDocument = {
      registrationNumber,
      seatId,
      studentName,
      phone: parsedPhone.e164,
      planId: plan.id,
      planLabel: plan.name,
      price: amountRupees,
      amountPaid: 0,
      feeStatus: "pending",
      paymentProvider: "phonepe",
      paymentOrderId: merchantOrderId,
      holdExpiresAt,
      notes: "Awaiting PhonePe checkout verification",
      date,
      startHour,
      endHour,
      timingLabel,
      status: "pending_payment",
      createdAt: now,
      updatedAt: now,
    };

    const insertBooking = await bookingsCol.insertOne(bookingDoc);
    bookingDoc._id = insertBooking.insertedId;

    const txDoc: PaymentTransactionDocument = {
      merchantOrderId,
      registrationNumber,
      bookingId: bookingDoc._id,
      seatId,
      studentName,
      phone: parsedPhone.e164,
      date,
      timingLabel,
      planId: plan.id,
      amountRupees,
      amountPaise,
      mode: config.mode,
      env: config.env,
      status: "PENDING",
      expiresAt: holdExpiresAt,
      createdAt: now,
      updatedAt: now,
    };

    const insertTx = await paymentsCol.insertOne(txDoc);
    txDoc._id = insertTx.insertedId;

    const baseUrl = resolveBaseUrl(request, config);
    const redirectUrl = `${baseUrl}/payments/phonepe/callback?orderId=${encodeURIComponent(
      merchantOrderId
    )}`;
    const callbackUrl = `${baseUrl}/api/payments/phonepe/webhook`;

    try {
      const gatewayOrder = await createPhonePeCheckoutOrder({
        merchantOrderId,
        amountPaise,
        redirectUrl,
        callbackUrl,
        seatId,
        studentName,
        phone: parsedPhone.e164,
        date,
        planId: plan.id,
      });

      if (gatewayOrder.gatewayOrderId) {
        await paymentsCol.updateOne(
          { _id: txDoc._id },
          {
            $set: {
              gatewayOrderId: gatewayOrder.gatewayOrderId,
              updatedAt: new Date(),
            },
          }
        );
      }

      return NextResponse.json(
        {
          merchantOrderId,
          registrationNumber,
          redirectUrl: gatewayOrder.redirectUrl,
          amountRupees,
          env: config.env,
          mode: config.mode,
        },
        { status: 201 }
      );
    } catch (gatewayError) {
      // Roll back hold immediately if PhonePe gateway session failed to initialize
      const failTime = new Date();
      await Promise.all([
        bookingsCol.updateOne(
          { _id: bookingDoc._id },
          { $set: { status: "cancelled", updatedAt: failTime } }
        ),
        paymentsCol.updateOne(
          { _id: txDoc._id },
          {
            $set: {
              status: "FAILED",
              gatewayState: "INIT_FAILED",
              updatedAt: failTime,
            },
          }
        ),
      ]);

      return NextResponse.json(
        {
          error:
            gatewayError instanceof Error
              ? gatewayError.message
              : "Could not initialize PhonePe checkout.",
        },
        { status: 502 }
      );
    }
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Database error creating PhonePe order.",
      },
      { status: 503 }
    );
  }
}
