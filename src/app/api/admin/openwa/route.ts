import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { logAdminAudit, requireAdminRequest } from "@/lib/admin-auth";
import {
  getOpenWaStatus,
  initOpenWaSession,
  resetOpenWaSession,
} from "@/lib/notifications";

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

  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
  };
  const action =
    body?.action === "logout"
      ? "logout"
      : body?.action === "reset"
        ? "reset"
        : "init";
  const status =
    action === "logout" || action === "reset"
      ? await resetOpenWaSession(action)
      : await initOpenWaSession();

  await logAdminAudit({
    action:
      action === "logout"
        ? "openwa.session_logout"
        : action === "reset"
          ? "openwa.session_reset"
          : "openwa.session_init",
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

export async function DELETE(request: NextRequest) {
  await connection();

  const auth = await requireAdminRequest(request);
  if (!auth.ok) return auth.response;

  const status = await resetOpenWaSession();

  await logAdminAudit({
    action: "openwa.session_reset",
    actor: auth.session.sub,
    ip: auth.ip,
    target: status.sessionId,
    details: `OpenWA session cleared (state=${status.state})`,
    severity: "info",
  });

  return NextResponse.json(status, {
    headers: { "Cache-Control": "no-store" },
  });
}
