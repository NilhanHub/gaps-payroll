import { NextRequest, NextResponse } from "next/server";
import { resolveFirebaseAuthRuntimeSession } from "@/lib/server/payroll-auth-server";

export async function GET(request: NextRequest) {
  const session = await resolveFirebaseAuthRuntimeSession(request);
  return NextResponse.json(session);
}

