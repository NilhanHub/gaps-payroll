import { NextRequest, NextResponse } from "next/server";
import {
  buildBadRequestResponse,
  buildForbiddenResponse,
  buildUnauthorizedResponse,
  readWorkspaceAppData,
  requireAuthenticatedWorkspaceSession,
  requireWritableWorkspaceSession,
  writeWorkspaceAppData,
  assertTrustedOrigin,
} from "@/lib/server/payroll-auth-server";
import { normalizePersistedAppPayload } from "@demo-payroll/store";
import { serializeWorkspaceAppDataResponsePayload } from "@/lib/workspace-api-payloads";

export async function GET(request: NextRequest) {
  const session = await requireAuthenticatedWorkspaceSession(request);
  if (!session) {
    return buildUnauthorizedResponse();
  }

  const workspaceId = session.capabilities.currentWorkspaceId;
  if (!workspaceId) {
    return buildForbiddenResponse("No workspace is available for this session.");
  }

  const appData = await readWorkspaceAppData(workspaceId);
  return NextResponse.json(
    { payload: serializeWorkspaceAppDataResponsePayload(appData) },
    {
      headers: {
        "cache-control": "no-store",
      },
    }
  );
}

export async function PUT(request: NextRequest) {
  try {
    assertTrustedOrigin(request);
  } catch (error) {
    return buildUnauthorizedResponse(error instanceof Error ? error.message : "Rejected request.");
  }

  const session = await requireWritableWorkspaceSession(request);
  if (!session) {
    return buildForbiddenResponse("This session cannot write workspace data.");
  }

  const workspaceId = session.capabilities.currentWorkspaceId;
  if (!workspaceId) {
    return buildForbiddenResponse("No workspace is available for this session.");
  }

  const body = (await request.json().catch(() => null)) as { payload?: Record<string, unknown> } | null;
  const payload = normalizePersistedAppPayload(body?.payload);
  if (!payload) {
    return buildBadRequestResponse("Workspace app-data payload is invalid.");
  }

  await writeWorkspaceAppData(workspaceId, payload);
  return NextResponse.json({ ok: true });
}
