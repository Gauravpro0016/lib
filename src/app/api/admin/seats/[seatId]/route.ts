import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import {
  getSeatOverridesCollection,
  serializeSeatOverride,
} from "@/lib/mongodb";
import { PhysicalSeatStatus, SEAT_MAP } from "@/lib/seats";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ seatId: string }> }
) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  const { seatId: rawSeatId } = await context.params;
  const seatId = rawSeatId.trim().toUpperCase();

  if (!SEAT_MAP.has(seatId)) {
    return NextResponse.json({ error: "Invalid seat id." }, { status: 400 });
  }

  let body: { status?: unknown; note?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const status = body.status as PhysicalSeatStatus;
  if (status !== "open" && status !== "maintenance") {
    return NextResponse.json(
      { error: "Seat override status must be 'open' or 'maintenance'." },
      { status: 400 }
    );
  }

  const note =
    typeof body.note === "string" ? body.note.trim().slice(0, 140) : "";

  try {
    const col = await getSeatOverridesCollection();
    const now = new Date();

    if (status === "open") {
      await col.deleteOne({ seatId });
      await logAdminAudit({
        action: "seat.open",
        actor: auth.session.sub,
        ip: auth.ip,
        target: `Seat ${seatId}`,
        details: `Marked Seat ${seatId} open for student booking`,
      });
      return NextResponse.json({
        message: `Seat ${seatId} is now Open for booking.`,
        override: {
          seatId,
          status: "open",
          note: "",
          updatedAt: now.toISOString(),
          updatedBy: auth.session.sub,
        },
      });
    }

    await col.updateOne(
      { seatId },
      {
        $set: {
          seatId,
          status: "maintenance",
          note: note || "Desk / power check",
          updatedAt: now,
          updatedBy: auth.session.sub,
        },
      },
      { upsert: true }
    );

    await logAdminAudit({
      action: "seat.maintenance",
      actor: auth.session.sub,
      ip: auth.ip,
      target: `Seat ${seatId}`,
      details: `Marked Seat ${seatId} Maintenance (${note || "Desk / power check"})`,
    });

    return NextResponse.json({
      message: `Seat ${seatId} marked as Maintenance.`,
      override: serializeSeatOverride({
        seatId,
        status: "maintenance",
        note: note || "Desk / power check",
        updatedAt: now,
        updatedBy: auth.session.sub,
      }),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to update seat status.",
      },
      { status: 503 }
    );
  }
}
