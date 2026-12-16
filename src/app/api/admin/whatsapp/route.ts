import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import {
  getWhatsAppCloudStatus,
  sendTestWhatsAppMessage,
} from "@/lib/notifications";

export async function GET(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  const status = await getWhatsAppCloudStatus();
  return NextResponse.json(status, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    phone?: string;
    mode?: "hello_world" | "text";
  };

  if (body?.action === "test") {
    const testResult = await sendTestWhatsAppMessage(
      body.phone || "",
      body.mode === "text" ? "text" : "hello_world"
    );
    const status = await getWhatsAppCloudStatus();

    await logAdminAudit({
      action: "whatsapp_cloud.test",
      actor: auth.session.sub,
      ip: auth.ip,
      target: testResult.phone || "unknown",
      details: `${testResult.ok ? "Sent" : "Failed"} test (${
        body.mode === "text" ? "text" : "hello_world"
      }): ${testResult.detail}`,
      severity: testResult.ok ? "info" : "warning",
    });

    return NextResponse.json(
      { status, testResult },
      { status: testResult.ok ? 200 : 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const status = await getWhatsAppCloudStatus();
  await logAdminAudit({
    action: "whatsapp_cloud.check",
    actor: auth.session.sub,
    ip: auth.ip,
    target: status.phoneNumberId || "unconfigured",
    details: `Meta Cloud API connected=${status.connected}`,
    severity: status.connected ? "info" : "warning",
  });

  return NextResponse.json(status, {
    headers: { "Cache-Control": "no-store" },
  });
}
