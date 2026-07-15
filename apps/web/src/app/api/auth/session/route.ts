import { NextRequest, NextResponse } from "next/server";
import {
  buildBadRequestResponse,
  buildUnauthorizedResponse,
  clearSessionCookie,
  resolveFirebaseAuthRuntimeSession,
  setSessionCookie,
  assertTrustedOrigin,
} from "@/lib/server/payroll-auth-server";

export async function GET(request: NextRequest) {
  const session = await resolveFirebaseAuthRuntimeSession(request);
  return NextResponse.json(session);
}

export async function POST(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
  } catch (error) {
    return buildUnauthorizedResponse(error instanceof Error ? error.message : "Rejected request.");
  }

  const body = (await request.json().catch(() => null)) as { idToken?: string } | null;
  if (!body?.idToken) {
    return buildBadRequestResponse("Missing Firebase ID token.");
  }

  await setSessionCookie(body.idToken);
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
  } catch (error) {
    return buildUnauthorizedResponse(error instanceof Error ? error.message : "Rejected request.");
  }

  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
