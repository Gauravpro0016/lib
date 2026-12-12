import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import {
  getAdminSessionFromRequest,
  isAdminConfigured,
} from "@/lib/admin-auth";

export async function GET(request: NextRequest) {
  await connection();

  const configured = isAdminConfigured();
  const session = getAdminSessionFromRequest(request);

  return NextResponse.json({
    configured,
    authenticated: Boolean(session),
    username: session?.sub ?? null,
    expiresAt: session ? new Date(session.exp * 1000).toISOString() : null,
  });
}
