import { NextRequest, NextResponse } from "next/server";
import {
  buildBadRequestResponse,
  buildForbiddenResponse,
  buildUnauthorizedResponse,
  readWorkspaceSettings,
  requireAuthenticatedWorkspaceSession,
  requireWritableWorkspaceSession,
  writeWorkspaceSettings,
  assertTrustedOrigin,
} from "@/lib/server/payroll-auth-server";
import { normalizePersistedSettingsPayload } from "@demo-payroll/store";
import { serializeWorkspaceSettingsResponsePayload } from "@/lib/workspace-api-payloads";

export async function GET(request: NextRequest) {
  const session = await requireAuthenticatedWorkspaceSession(request);
  if (!session) {
    return buildUnauthorizedResponse();
  }

  const workspaceId = session.capabilities.currentWorkspaceId;
  if (!workspaceId) {
    return buildForbiddenResponse("No workspace is available for this session.");
  }

  const settings = await readWorkspaceSettings(workspaceId);
  return NextResponse.json(
    { payload: serializeWorkspaceSettingsResponsePayload(settings) },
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
    return buildForbiddenResponse("This session cannot write workspace settings.");
  }

  const workspaceId = session.capabilities.currentWorkspaceId;
  if (!workspaceId) {
    return buildForbiddenResponse("No workspace is available for this session.");
  }

  const body = (await request.json().catch(() => null)) as { payload?: Record<string, unknown> } | null;
  const payload = normalizePersistedSettingsPayload(body?.payload);
  if (!payload) {
    return buildBadRequestResponse("Workspace settings payload is invalid.");
  }

  await writeWorkspaceSettings(workspaceId, payload);
  return NextResponse.json({ ok: true });
}
