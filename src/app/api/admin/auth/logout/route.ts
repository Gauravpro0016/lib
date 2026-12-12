import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  clearSessionCookie,
  getAdminSessionFromRequest,
  getClientIp,
  logAdminAudit,
  verifySameOrigin,
} from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  await connection();

  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request blocked." },
      { status: 403 }
    );
  }

  const session = getAdminSessionFromRequest(request);
  if (session) {
    await logAdminAudit({
      action: "auth.logout",
      actor: session.sub,
      ip: getClientIp(request),
      details: "Signed out of Admin Portal",
      severity: "info",
    });
  }

  const response = NextResponse.json({ authenticated: false });
  clearSessionCookie(response);
  return response;
}
