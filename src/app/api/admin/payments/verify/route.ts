import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import { reconcilePhonePeOrder } from "@/lib/phonepe";

export async function POST(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  let body: { merchantOrderId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const merchantOrderId =
    typeof body.merchantOrderId === "string" ? body.merchantOrderId.trim() : "";

  if (!merchantOrderId) {
    return NextResponse.json(
      { error: "merchantOrderId is required." },
      { status: 400 }
    );
  }

  try {
    const result = await reconcilePhonePeOrder(merchantOrderId, "admin");
    await logAdminAudit({
      action: "payment.admin_verify",
      actor: auth.session.sub,
      ip: auth.ip,
      target: merchantOrderId,
      details: `${result.message} (${result.transaction.status})`,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not verify transaction with PhonePe.",
      },
      { status: 502 }
    );
  }
}
