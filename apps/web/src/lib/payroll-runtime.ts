import {
  configurePayrollPersistenceAdapter,
  createLocalDemoPersistenceAdapter,
  normalizePersistedAppPayload,
  normalizePersistedSettingsPayload,
  serializePersistedAppData,
  serializePersistedSettings,
  type PayrollPersistenceAdapter,
  type PayrollRuntimeCapabilities,
  type PayrollRuntimeMode,
  type PersistedAppDataSnapshot,
  type PersistedSettingsSnapshot,
} from "@demo-payroll/store";
import { doc, getDoc } from "firebase/firestore";
import { getFirebaseClientFirestore } from "@/lib/firebase-client";
import {
  PUBLIC_DEMO_WORKSPACE_ID,
  createAnonymousFirebaseAuthCapabilities,
} from "@/lib/payroll-auth-contract";

const READ_ONLY_REASON = "Public staging preview is read-only.";

export function resolveRequestedRuntimeMode(): PayrollRuntimeMode {
  const requestedMode = process.env.NEXT_PUBLIC_PAYROLL_RUNTIME_MODE;
  if (
    requestedMode === "firebase-readonly-staging" ||
    requestedMode === "firebase-auth"
  ) {
    return requestedMode;
  }

  return "local-demo";
}

function resolveStagingWorkspaceId() {
  return process.env.NEXT_PUBLIC_FIREBASE_STAGING_WORKSPACE_ID || PUBLIC_DEMO_WORKSPACE_ID;
}

async function readHostedSnapshotDocument<TSnapshot>(
  workspaceId: string,
  documentId: "appData" | "settings",
  normalize: (payload: Record<string, unknown> | null | undefined) => TSnapshot | null
) {
  const firestore = getFirebaseClientFirestore();
  const snapshot = await getDoc(doc(firestore, "stagingWorkspaces", workspaceId, "payloads", documentId));

  if (!snapshot.exists()) {
    return null;
  }

  return normalize(snapshot.data() as Record<string, unknown>);
}

async function readWorkspacePayloadFromApi<TSnapshot>(
  endpoint: "/api/workspace/app-data" | "/api/workspace/settings",
  normalize: (payload: Record<string, unknown> | null | undefined) => TSnapshot | null
) {
  const response = await fetch(endpoint, {
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errorBody?.error || `Workspace request failed for ${endpoint}.`);
  }

  const body = (await response.json()) as { payload?: Record<string, unknown> | null };
  return normalize(body.payload ?? null);
}

async function writeWorkspacePayloadToApi(
  endpoint: "/api/workspace/app-data" | "/api/workspace/settings",
  payload: PersistedAppDataSnapshot | PersistedSettingsSnapshot
) {
  const response = await fetch(endpoint, {
    method: "PUT",
    credentials: "include",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      payload:
        endpoint === "/api/workspace/app-data"
          ? serializePersistedAppData(payload as PersistedAppDataSnapshot)
          : serializePersistedSettings(payload as PersistedSettingsSnapshot),
    }),
  });

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errorBody?.error || `Workspace write failed for ${endpoint}.`);
  }
}

export function createFirebaseReadonlyStagingAdapter(): PayrollPersistenceAdapter {
  const workspaceId = resolveStagingWorkspaceId();

  return {
    capabilities: {
      runtimeMode: "firebase-readonly-staging",
      workspaceSource: "firestore-staging",
      canMutateData: false,
      canAcknowledgeAlerts: false,
      readOnlyReason: READ_ONLY_REASON,
      authStatus: "anonymous",
      accessState: "public-demo",
      currentUser: null,
      currentWorkspaceId: workspaceId,
      currentWorkspaceLabel: null,
      currentWorkspaceRole: null,
    },
    readAppData: () =>
      readHostedSnapshotDocument(workspaceId, "appData", normalizePersistedAppPayload),
    writeAppData: () => {},
    readSettings: () =>
      readHostedSnapshotDocument(workspaceId, "settings", normalizePersistedSettingsPayload),
    writeSettings: () => {},
  };
}

export function createFirebaseAuthPublicPreviewAdapter(
  capabilities: PayrollRuntimeCapabilities = createAnonymousFirebaseAuthCapabilities()
): PayrollPersistenceAdapter {
  return {
    capabilities,
    readAppData: () =>
      readHostedSnapshotDocument(PUBLIC_DEMO_WORKSPACE_ID, "appData", normalizePersistedAppPayload),
    writeAppData: () => {},
    readSettings: () =>
      readHostedSnapshotDocument(
        PUBLIC_DEMO_WORKSPACE_ID,
        "settings",
        normalizePersistedSettingsPayload
      ),
    writeSettings: () => {},
  };
}

export function createFirebaseAuthWorkspaceAdapter(
  capabilities: PayrollRuntimeCapabilities
): PayrollPersistenceAdapter {
  return {
    capabilities,
    readAppData: () =>
      readWorkspacePayloadFromApi("/api/workspace/app-data", normalizePersistedAppPayload),
    writeAppData: (payload) => writeWorkspacePayloadToApi("/api/workspace/app-data", payload),
    readSettings: () =>
      readWorkspacePayloadFromApi("/api/workspace/settings", normalizePersistedSettingsPayload),
    writeSettings: (payload) => writeWorkspacePayloadToApi("/api/workspace/settings", payload),
  };
}

export function createConfiguredPayrollPersistenceAdapter(): PayrollPersistenceAdapter {
  const requestedMode = resolveRequestedRuntimeMode();

  if (requestedMode === "firebase-readonly-staging") {
    return createFirebaseReadonlyStagingAdapter();
  }

  if (requestedMode === "firebase-auth") {
    return createFirebaseAuthPublicPreviewAdapter();
  }

  return createLocalDemoPersistenceAdapter();
}

export function configureWebPayrollRuntime() {
  const adapter = createConfiguredPayrollPersistenceAdapter();
  configurePayrollPersistenceAdapter(adapter);
  return adapter;
}

export function getPayrollRuntimeWorkspaceSource() {
  const requestedMode = resolveRequestedRuntimeMode();
  if (requestedMode === "firebase-readonly-staging") {
    return "firestore-staging";
  }

  if (requestedMode === "firebase-auth") {
    return "firestore-public-demo";
  }

  return "browser-local-storage";
}
