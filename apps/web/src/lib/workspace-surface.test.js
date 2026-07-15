import { describe, expect, test } from "bun:test";

import {
  resolveLoginEmailPlaceholder,
  resolveReadOnlyWorkspaceMessage,
  resolveShellWorkspaceBadgeLabel,
  shouldShowLoginMethods,
} from "./workspace-surface";

describe("workspace surface helpers", () => {
  test("uses a neutral placeholder for email-link sign-in", () => {
    expect(resolveLoginEmailPlaceholder()).toBe("you@example.com");
  });

  test("collapses login methods once a workspace session is already active", () => {
    expect(
      shouldShowLoginMethods({
        authStatus: "authenticated",
        accessState: "workspace-editable",
      })
    ).toBe(false);
  });

  test("keeps login methods visible for anonymous visitors", () => {
    expect(
      shouldShowLoginMethods({
        authStatus: "anonymous",
        accessState: "public-demo",
      })
    ).toBe(true);
  });

  test("prefers the runtime workspace label in firebase-auth mode", () => {
    expect(
      resolveShellWorkspaceBadgeLabel(
        {
          runtimeMode: "firebase-auth",
          currentWorkspaceLabel: "Personal Workspace",
        },
        "Production workspace"
      )
    ).toBe("Personal Workspace");
  });

  test("falls back to the environment label outside firebase-auth mode", () => {
    expect(
      resolveShellWorkspaceBadgeLabel(
        {
          runtimeMode: "local-demo",
          currentWorkspaceLabel: null,
        },
        "Production workspace"
      )
    ).toBe("Production workspace");
  });

  test("returns no read-only message for editable authenticated personal workspaces", () => {
    expect(
      resolveReadOnlyWorkspaceMessage({
        runtimeMode: "firebase-auth",
        canMutateData: true,
        accessState: "workspace-editable",
        readOnlyReason: null,
      })
    ).toBeNull();
  });

  test("returns a public demo sign-in message for anonymous firebase-auth sessions", () => {
    expect(
      resolveReadOnlyWorkspaceMessage({
        runtimeMode: "firebase-auth",
        canMutateData: false,
        accessState: "public-demo",
        readOnlyReason: null,
      })
    ).toBe("Sign in to access your private workspace.");
  });

  test("returns a no-workspace-access message for authenticated users without a workspace", () => {
    expect(
      resolveReadOnlyWorkspaceMessage({
        runtimeMode: "firebase-auth",
        canMutateData: false,
        accessState: "no-workspace-access",
        readOnlyReason: null,
      })
    ).toBe("This account does not have access to a private workspace yet.");
  });

  test("returns a viewer message for read-only workspace memberships", () => {
    expect(
      resolveReadOnlyWorkspaceMessage({
        runtimeMode: "firebase-auth",
        canMutateData: false,
        accessState: "workspace-readonly",
        readOnlyReason: null,
      })
    ).toBe("Your workspace access is view-only.");
  });

  test("returns a staging read-only message for readonly staging mode", () => {
    expect(
      resolveReadOnlyWorkspaceMessage({
        runtimeMode: "firebase-readonly-staging",
        canMutateData: false,
        accessState: "public-demo",
        readOnlyReason: null,
      })
    ).toBe("Public staging preview is read-only.");
  });
});
