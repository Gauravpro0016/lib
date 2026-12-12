import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import { getFeeSettingsCollection } from "@/lib/mongodb";
import { buildBookingPlans } from "@/lib/seats";

export async function PATCH(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  let body: { sixHourFee?: unknown; fullDayFee?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const sixHourFee = Number(body.sixHourFee);
  const fullDayFee = Number(body.fullDayFee);

  if (
    !Number.isFinite(sixHourFee) ||
    !Number.isInteger(sixHourFee) ||
    sixHourFee < 0 ||
    sixHourFee > 100000
  ) {
    return NextResponse.json(
      { error: "6 Hour Plan fee must be a whole number between 0 and 100000." },
      { status: 400 }
    );
  }

  if (
    !Number.isFinite(fullDayFee) ||
    !Number.isInteger(fullDayFee) ||
    fullDayFee < 0 ||
    fullDayFee > 100000
  ) {
    return NextResponse.json(
      {
        error: "Full Day Plan fee must be a whole number between 0 and 100000.",
      },
      { status: 400 }
    );
  }

  try {
    const col = await getFeeSettingsCollection();
    const now = new Date();
    await col.updateOne(
      { _id: "fee_schedule" },
      {
        $set: {
          sixHourFee,
          fullDayFee,
          updatedAt: now,
          updatedBy: auth.session.sub,
        },
      },
      { upsert: true }
    );

    await logAdminAudit({
      action: "fees.update",
      actor: auth.session.sub,
      ip: auth.ip,
      target: "fee_schedule",
      details: `Updated library fees: 6-Hour = ₹${sixHourFee}, Full Day = ₹${fullDayFee}`,
    });

    const fees = {
      sixHourFee,
      fullDayFee,
      updatedAt: now.toISOString(),
      updatedBy: auth.session.sub,
    };

    return NextResponse.json({
      message: "Fee schedule updated in MongoDB.",
      fees,
      plans: buildBookingPlans(fees),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to save fees.",
      },
      { status: 503 }
    );
  }
}
