import { describe, expect, test } from "bun:test";

import {
  createAnonymousFirebaseAuthCapabilities,
  createNoWorkspaceAccessCapabilities,
  createWorkspaceMemberCapabilities,
} from "./payroll-auth-contract";

const authenticatedUser = {
  uid: "owner-1",
  email: "nilhan@gmail.com",
  displayName: "Nilhan de Mel",
  photoURL: null,
};

describe("firebase auth runtime capabilities", () => {
  test("labels anonymous firebase-auth sessions as the public demo", () => {
    const capabilities = createAnonymousFirebaseAuthCapabilities();

    expect(capabilities.currentWorkspaceLabel).toBe("Public demo");
  });

  test("labels authenticated no-membership sessions as the public demo", () => {
    const capabilities = createNoWorkspaceAccessCapabilities(authenticatedUser);

    expect(capabilities.currentWorkspaceLabel).toBe("Public demo");
  });

  test("uses the explicit workspace label for authenticated members", () => {
    const capabilities = createWorkspaceMemberCapabilities(
      authenticatedUser,
      "user-owner-1",
      "owner",
      "Personal Workspace"
    );

    expect(capabilities.currentWorkspaceLabel).toBe("Personal Workspace");
  });

  test("humanizes the workspace id when metadata is missing", () => {
    const capabilities = createWorkspaceMemberCapabilities(
      authenticatedUser,
      "user-owner-1",
      "owner"
    );

    expect(capabilities.currentWorkspaceLabel).toBe("User Owner 1 Workspace");
  });
});
