import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { requireAdminRequest } from "@/lib/admin-auth";
import {
  getAuditLogsCollection,
  getBookingsCollection,
  getLiveFeeSettings,
  getNotificationLogsCollection,
  getPaymentsCollection,
  getSeatOverridesCollection,
  serializeAuditLog,
  serializeBooking,
  serializeNotificationLog,
  serializePaymentTransaction,
  serializeSeatOverride,
} from "@/lib/mongodb";
import { getNotificationProviderStatus } from "@/lib/notifications";
import { getPhonePeConfig } from "@/lib/phonepe";
import { ALL_SEATS, buildBookingPlans, getTodayDateString } from "@/lib/seats";

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function GET(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  const dateParam = request.nextUrl.searchParams.get("date");
  const date =
    dateParam && isValidDateString(dateParam)
      ? dateParam
      : getTodayDateString();

  try {
    const [bookingsCol, fees, overridesCol, auditCol, paymentsCol, notifyCol] =
      await Promise.all([
        getBookingsCollection(),
        getLiveFeeSettings(),
        getSeatOverridesCollection(),
        getAuditLogsCollection(),
        getPaymentsCollection(),
        getNotificationLogsCollection(),
      ]);

    const [bookingDocs, overrideDocs, auditDocs, paymentDocs, notifyDocs] =
      await Promise.all([
        bookingsCol.find({ date }).sort({ createdAt: -1 }).toArray(),
        overridesCol.find({}).toArray(),
        auditCol.find({}).sort({ createdAt: -1 }).limit(30).toArray(),
        paymentsCol.find({}).sort({ createdAt: -1 }).limit(50).toArray(),
        notifyCol.find({}).sort({ createdAt: -1 }).limit(30).toArray(),
      ]);

    const phonepe = getPhonePeConfig();
    const notificationProvider = getNotificationProviderStatus();

    const bookings = bookingDocs.map(serializeBooking);
    const liveBookings = bookings.filter((b) => b.seatStatus !== "cancelled");

    let collectedAmount = 0;
    let pendingAmount = 0;
    let checkedInCount = 0;
    let paidCount = 0;
    let pendingCount = 0;

    for (const b of liveBookings) {
      if (b.seatStatus === "checked-in") checkedInCount++;
      const effectivePaid =
        b.feeStatus === "waived"
          ? 0
          : b.feeStatus === "paid"
            ? Math.max(b.amountPaid, b.price)
            : Math.min(b.amountPaid, b.price);
      collectedAmount += effectivePaid;

      if (b.feeStatus === "paid" || b.feeStatus === "waived") {
        paidCount++;
      } else {
        pendingCount++;
        pendingAmount += Math.max(b.price - effectivePaid, 0);
      }
    }

    const maintenanceOverrides = overrideDocs
      .filter((o) => o.status === "maintenance")
      .map(serializeSeatOverride);

    return NextResponse.json({
      date,
      username: auth.session.sub,
      fees,
      plans: buildBookingPlans(fees),
      phonepe: {
        configured: phonepe.configured,
        env: phonepe.env,
        mode: phonepe.mode,
        webhookConfigured: phonepe.webhookConfigured,
      },
      notificationProvider,
      notificationLogs: notifyDocs.map(serializeNotificationLog),
      paymentTransactions: paymentDocs.map(serializePaymentTransaction),
      seatOverrides: maintenanceOverrides,
      bookings,
      auditLogs: auditDocs.map(serializeAuditLog),
      stats: {
        totalSeats: ALL_SEATS.length,
        activeBookingsCount: liveBookings.length,
        occupiedSeatsCount: new Set(liveBookings.map((b) => b.seatId)).size,
        checkedInCount,
        maintenanceCount: maintenanceOverrides.length,
        collectedAmount,
        pendingAmount,
        paidCount,
        pendingCount,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load admin dashboard from MongoDB.",
      },
      { status: 503 }
    );
  }
}
