import type {
  PayrollRuntimeCapabilities,
  PayrollRuntimeUser,
  WorkspaceRole,
} from "@demo-payroll/store";

export const PAYROLL_SESSION_COOKIE_NAME = "__session";
export const PAYROLL_EMAIL_LINK_STORAGE_KEY = "demo-payroll:auth-email-link";
export const PAYROLL_AUTH_PROBE_CUSTOM_TOKEN_STORAGE_KEY = "demo-payroll:auth-probe-custom-token";
export const PUBLIC_DEMO_WORKSPACE_ID = "public-demo";
export const DEFAULT_CANONICAL_PAYROLL_ORIGIN = "https://payroll.globalapps.world";
export const DEFAULT_OWNER_EMAIL = "nilhan@gmail.com";

const READ_ONLY_REASON_SIGN_IN = "Sign in to access your private workspace.";
const READ_ONLY_REASON_NO_MEMBERSHIP =
  "This account does not have access to a private workspace yet.";
const READ_ONLY_REASON_VIEWER = "Your workspace access is view-only.";

const WRITE_ENABLED_WORKSPACE_ROLES = new Set<WorkspaceRole>([
  "owner",
  "admin",
  "payroll-manager",
]);

export interface PayrollRuntimeSessionPayload {
  capabilities: PayrollRuntimeCapabilities;
}

export function resolveCanonicalPayrollAppOrigin() {
  return process.env.NEXT_PUBLIC_PAYROLL_APP_ORIGIN || DEFAULT_CANONICAL_PAYROLL_ORIGIN;
}

export function canWorkspaceRoleMutate(role: WorkspaceRole | null) {
  return role ? WRITE_ENABLED_WORKSPACE_ROLES.has(role) : false;
}

export function humanizeWorkspaceLabel(workspaceId: string) {
  const normalized = workspaceId.trim();
  if (!normalized) {
    return "Workspace";
  }

  const titleCased = normalized
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");

  if (/workspace$/i.test(titleCased)) {
    return titleCased;
  }

  return `${titleCased} Workspace`;
}

export function createAnonymousFirebaseAuthCapabilities(): PayrollRuntimeCapabilities {
  return {
    runtimeMode: "firebase-auth",
    workspaceSource: "firestore-public-demo",
    canMutateData: false,
    canAcknowledgeAlerts: false,
    readOnlyReason: READ_ONLY_REASON_SIGN_IN,
    authStatus: "anonymous",
    accessState: "public-demo",
    currentUser: null,
    currentWorkspaceId: PUBLIC_DEMO_WORKSPACE_ID,
    currentWorkspaceLabel: "Public demo",
    currentWorkspaceRole: null,
  };
}

export function createNoWorkspaceAccessCapabilities(
  user: PayrollRuntimeUser
): PayrollRuntimeCapabilities {
  return {
    runtimeMode: "firebase-auth",
    workspaceSource: "firestore-public-demo",
    canMutateData: false,
    canAcknowledgeAlerts: false,
    readOnlyReason: READ_ONLY_REASON_NO_MEMBERSHIP,
    authStatus: "authenticated",
    accessState: "no-workspace-access",
    currentUser: user,
    currentWorkspaceId: PUBLIC_DEMO_WORKSPACE_ID,
    currentWorkspaceLabel: "Public demo",
    currentWorkspaceRole: null,
  };
}

export function createWorkspaceMemberCapabilities(
  user: PayrollRuntimeUser,
  workspaceId: string,
  role: WorkspaceRole,
  workspaceLabel?: string | null
): PayrollRuntimeCapabilities {
  const canMutate = canWorkspaceRoleMutate(role);

  return {
    runtimeMode: "firebase-auth",
    workspaceSource: "firestore-private-workspace",
    canMutateData: canMutate,
    canAcknowledgeAlerts: canMutate,
    readOnlyReason: canMutate ? null : READ_ONLY_REASON_VIEWER,
    authStatus: "authenticated",
    accessState: canMutate ? "workspace-editable" : "workspace-readonly",
    currentUser: user,
    currentWorkspaceId: workspaceId,
    currentWorkspaceLabel: workspaceLabel?.trim() || humanizeWorkspaceLabel(workspaceId),
    currentWorkspaceRole: role,
  };
}
