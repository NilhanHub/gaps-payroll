import {
  serializePersistedAppData,
  serializePersistedSettings,
  type PersistedAppDataSnapshot,
  type PersistedSettingsPayload,
  type PersistedSettingsSnapshot,
} from "@demo-payroll/store";

export function serializeWorkspaceAppDataResponsePayload(
  snapshot: PersistedAppDataSnapshot | null
) {
  return snapshot ? serializePersistedAppData(snapshot) : null;
}

export function serializeWorkspaceSettingsResponsePayload(
  snapshot: PersistedSettingsSnapshot | null
): PersistedSettingsPayload | null {
  return snapshot ? serializePersistedSettings(snapshot) : null;
}
