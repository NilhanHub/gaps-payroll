import {
  createEmptyPersistedAppSnapshot,
  createEmptyPersistedSettingsSnapshot,
  type PayrollRuntimeUser,
} from "@demo-payroll/store";

export const PERSONAL_WORKSPACE_LABEL = "Personal Workspace";
const PERSONAL_WORKSPACE_ID_PREFIX = "user-";

type PersonalWorkspaceBootstrapInput = {
  now: string;
  projectId: string;
  canonicalOrigin: string;
  user: PayrollRuntimeUser;
};

export function resolvePersonalWorkspaceId(uid: string) {
  const normalizedUid = uid.trim().replace(/[^A-Za-z0-9_-]/g, "_");
  return `${PERSONAL_WORKSPACE_ID_PREFIX}${normalizedUid || "anonymous"}`;
}

export function createPersonalWorkspaceBootstrapPayload({
  now,
  projectId,
  canonicalOrigin,
  user,
}: PersonalWorkspaceBootstrapInput) {
  const workspaceId = resolvePersonalWorkspaceId(user.uid);

  return {
    workspaceId,
    workspace: {
      workspaceId,
      workspaceLabel: PERSONAL_WORKSPACE_LABEL,
      ownerEmail: user.email ?? null,
      projectId,
      runtimeMode: "firebase-auth" as const,
      canonicalOrigin,
      seededAt: now,
      updatedAt: now,
    },
    member: {
      uid: user.uid,
      email: user.email ?? null,
      role: "owner" as const,
      status: "active" as const,
      joinedAt: now,
    },
    user: {
      uid: user.uid,
      email: user.email ?? null,
      displayName: user.displayName ?? null,
      primaryWorkspaceId: workspaceId,
      role: "owner" as const,
      updatedAt: now,
    },
    appData: createEmptyPersistedAppSnapshot(),
    settings: createEmptyPersistedSettingsSnapshot(),
  };
}
