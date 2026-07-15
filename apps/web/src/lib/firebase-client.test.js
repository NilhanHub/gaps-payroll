import { describe, expect, test } from "bun:test";

import { resolveFirebaseClientConfig } from "./firebase-client";

describe("resolveFirebaseClientConfig", () => {
  test("uses the canonical auth domain for firebase-auth runtime", () => {
    const resolved = resolveFirebaseClientConfig(
      JSON.stringify({
        apiKey: "test-api-key",
        authDomain: "gaps-payroll.firebaseapp.com",
        projectId: "gaps-payroll",
        appId: "1:803446268991:web:2b6818bb5f209d656b448a",
      }),
      "firebase-auth",
      "https://payroll.globalapps.world"
    );

    expect(resolved).toEqual({
      apiKey: "test-api-key",
      authDomain: "payroll.globalapps.world",
      projectId: "gaps-payroll",
      appId: "1:803446268991:web:2b6818bb5f209d656b448a",
    });
  });

  test("preserves the configured auth domain outside firebase-auth runtime", () => {
    const resolved = resolveFirebaseClientConfig(
      JSON.stringify({
        apiKey: "test-api-key",
        authDomain: "gaps-payroll.firebaseapp.com",
        projectId: "gaps-payroll",
      }),
      "firebase-readonly-staging",
      "https://payroll.globalapps.world"
    );

    expect(resolved?.authDomain).toBe("gaps-payroll.firebaseapp.com");
  });
});
