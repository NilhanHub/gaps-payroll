import { describe, expect, test } from "bun:test";
import {
  createEmptyPersistedAppSnapshot,
  createEmptyPersistedSettingsSnapshot,
} from "@demo-payroll/store";

import {
  PERSONAL_WORKSPACE_LABEL,
  createPersonalWorkspaceBootstrapPayload,
  resolvePersonalWorkspaceId,
} from "./personal-workspace";

describe("personal workspace provisioning", () => {
  test("builds deterministic sanitized workspace ids per user", () => {
    expect(resolvePersonalWorkspaceId("uid.with:punctuation")).toBe(
      "user-uid_with_punctuation"
    );
  });

  test("creates an empty owner workspace payload for a signer", () => {
    const payload = createPersonalWorkspaceBootstrapPayload({
      now: "2026-03-20T12:00:00.000Z",
      projectId: "gaps-payroll",
      canonicalOrigin: "https://payroll.globalapps.world",
      user: {
        uid: "prashanthi.r",
        email: "prashanthi@example.com",
        displayName: "Prashanthi Ratnayake",
        photoURL: null,
      },
    });

    expect(payload.workspaceId).toBe("user-prashanthi_r");
    expect(payload.workspace.workspaceLabel).toBe(PERSONAL_WORKSPACE_LABEL);
    expect(payload.workspace.runtimeMode).toBe("firebase-auth");
    expect(payload.workspace.ownerEmail).toBe("prashanthi@example.com");
    expect(payload.member.role).toBe("owner");
    expect(payload.user.primaryWorkspaceId).toBe("user-prashanthi_r");
    expect(payload.appData).toEqual(createEmptyPersistedAppSnapshot());
    expect(payload.settings).toEqual(createEmptyPersistedSettingsSnapshot());
  });
});
