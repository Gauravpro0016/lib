import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import { getOpenWaStatus, initOpenWaSession } from "@/lib/notifications";

export async function GET(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  const status = await getOpenWaStatus();
  return NextResponse.json(status, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  const status = await initOpenWaSession();

  await logAdminAudit({
    action: "openwa.session_init",
    actor: auth.session.sub,
    ip: auth.ip,
    target: status.sessionId,
    details: `OpenWA state=${status.state}, connected=${status.connected}`,
    severity: status.reachable ? "info" : "warning",
  });

  return NextResponse.json(status, {
    headers: { "Cache-Control": "no-store" },
  });
}
