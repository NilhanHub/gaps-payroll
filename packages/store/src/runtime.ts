import {
  createEmptyPersistedAppData,
  readPersistedAppData,
  writePersistedAppData,
} from "./app-data";
import {
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_PERSONAL_SETTINGS,
  readPersistedSettings,
  writePersistedSettings,
} from "./settings";
import type {
  PayrollRuntimeCapabilities,
  PersistedAppDataSnapshot,
  PersistedSettingsSnapshot,
} from "./types";

export interface PayrollPersistenceAdapter {
  capabilities: PayrollRuntimeCapabilities;
  readAppData: () => Promise<PersistedAppDataSnapshot | null> | PersistedAppDataSnapshot | null;
  writeAppData: (payload: PersistedAppDataSnapshot) => Promise<void> | void;
  readSettings: () => Promise<PersistedSettingsSnapshot | null> | PersistedSettingsSnapshot | null;
  writeSettings: (payload: PersistedSettingsSnapshot) => Promise<void> | void;
}

export const LOCAL_DEMO_RUNTIME_CAPABILITIES: PayrollRuntimeCapabilities = {
  runtimeMode: "local-demo",
  workspaceSource: "browser-local-storage",
  canMutateData: true,
  canAcknowledgeAlerts: true,
  readOnlyReason: null,
  authStatus: "anonymous",
  accessState: "local-demo",
  currentUser: null,
  currentWorkspaceId: null,
  currentWorkspaceLabel: null,
  currentWorkspaceRole: null,
};

export function createLocalDemoPersistenceAdapter(): PayrollPersistenceAdapter {
  return {
    capabilities: LOCAL_DEMO_RUNTIME_CAPABILITIES,
    readAppData: () => readPersistedAppData(),
    writeAppData: (payload) => {
      writePersistedAppData(payload);
    },
    readSettings: () =>
      readPersistedSettings() ?? {
        organizationSettings: DEFAULT_ORGANIZATION_SETTINGS,
        personalSettings: DEFAULT_PERSONAL_SETTINGS,
      },
    writeSettings: (payload) => {
      writePersistedSettings(payload);
    },
  };
}

let activePayrollPersistenceAdapter: PayrollPersistenceAdapter = createLocalDemoPersistenceAdapter();

export function configurePayrollPersistenceAdapter(adapter: PayrollPersistenceAdapter) {
  activePayrollPersistenceAdapter = adapter;
}

export function resetPayrollPersistenceAdapter() {
  activePayrollPersistenceAdapter = createLocalDemoPersistenceAdapter();
}

export function getPayrollPersistenceAdapter() {
  return activePayrollPersistenceAdapter;
}

export function createEmptyPersistedSettingsSnapshot(): PersistedSettingsSnapshot {
  return {
    organizationSettings: DEFAULT_ORGANIZATION_SETTINGS,
    personalSettings: DEFAULT_PERSONAL_SETTINGS,
  };
}

export function createEmptyPersistedAppSnapshot(): PersistedAppDataSnapshot {
  return createEmptyPersistedAppData();
}
