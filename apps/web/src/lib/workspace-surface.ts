type LoginSurfaceCapabilities = {
  authStatus: "anonymous" | "authenticated";
  accessState:
    | "local-demo"
    | "public-demo"
    | "no-workspace-access"
    | "workspace-readonly"
    | "workspace-editable";
};

type ShellBadgeCapabilities = {
  runtimeMode: "local-demo" | "firebase-readonly-staging" | "firebase-auth";
  currentWorkspaceLabel: string | null;
};

type ReadOnlyMessageCapabilities = {
  runtimeMode: "local-demo" | "firebase-readonly-staging" | "firebase-auth";
  canMutateData: boolean;
  accessState:
    | "local-demo"
    | "public-demo"
    | "no-workspace-access"
    | "workspace-readonly"
    | "workspace-editable";
  readOnlyReason: string | null;
};

export function resolveLoginEmailPlaceholder() {
  return "you@example.com";
}

export function shouldShowLoginMethods(capabilities: LoginSurfaceCapabilities) {
  return !(
    capabilities.authStatus === "authenticated" &&
    (capabilities.accessState === "workspace-readonly" ||
      capabilities.accessState === "workspace-editable")
  );
}

export function resolveShellWorkspaceBadgeLabel(
  capabilities: ShellBadgeCapabilities,
  fallbackLabel: string
) {
  if (capabilities.runtimeMode === "firebase-auth") {
    return capabilities.currentWorkspaceLabel ?? fallbackLabel;
  }

  return fallbackLabel;
}

export function resolveReadOnlyWorkspaceMessage(
  capabilities: ReadOnlyMessageCapabilities
) {
  if (capabilities.canMutateData) {
    return null;
  }

  if (capabilities.readOnlyReason?.trim()) {
    return capabilities.readOnlyReason.trim();
  }

  if (capabilities.runtimeMode === "firebase-readonly-staging") {
    return "Public staging preview is read-only.";
  }

  if (capabilities.runtimeMode === "firebase-auth") {
    if (capabilities.accessState === "public-demo") {
      return "Sign in to access your private workspace.";
    }

    if (capabilities.accessState === "no-workspace-access") {
      return "This account does not have access to a private workspace yet.";
    }

    if (capabilities.accessState === "workspace-readonly") {
      return "Your workspace access is view-only.";
    }
  }

  return "This workspace is read-only in the current mode.";
}
