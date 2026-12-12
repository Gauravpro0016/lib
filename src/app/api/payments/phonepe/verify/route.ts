import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { reconcilePhonePeOrder } from "@/lib/phonepe";

export async function GET(request: NextRequest) {
  await connection();

  const orderId = request.nextUrl.searchParams.get("orderId")?.trim() ?? "";
  if (!/^VIDYA_[A-Z0-9_-]{6,64}$/i.test(orderId)) {
    return NextResponse.json(
      { error: "Invalid PhonePe merchantOrderId." },
      { status: 400 }
    );
  }

  try {
    const result = await reconcilePhonePeOrder(orderId, "status_api");
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const msg =
      error instanceof Error
        ? error.message
        : "Automatic payment verification failed.";
    const status = msg.toLowerCase().includes("not found") ? 404 : 502;
    return NextResponse.json(
      { error: msg },
      { status, headers: { "Cache-Control": "no-store" } }
    );
  }
}
