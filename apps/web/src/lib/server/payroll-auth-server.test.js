import { afterEach, describe, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { assertTrustedOrigin } from "./payroll-auth-server";

const originalCanonicalOrigin = process.env.NEXT_PUBLIC_PAYROLL_APP_ORIGIN;

function createSessionRequest(url, headers = {}) {
  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers).filter((entry) => typeof entry[1] === "string")
  );

  return new NextRequest(url, { headers: normalizedHeaders });
}

afterEach(() => {
  if (typeof originalCanonicalOrigin === "string") {
    process.env.NEXT_PUBLIC_PAYROLL_APP_ORIGIN = originalCanonicalOrigin;
  } else {
    delete process.env.NEXT_PUBLIC_PAYROLL_APP_ORIGIN;
  }
});

describe("assertTrustedOrigin", () => {
  test("accepts the canonical custom-domain origin even when the request resolves under the technical hosted.app origin", () => {
    process.env.NEXT_PUBLIC_PAYROLL_APP_ORIGIN = "https://payroll.globalapps.world";

    const request = createSessionRequest(
      "https://gaps-payroll-staging--gaps-payroll.asia-southeast1.hosted.app/api/auth/session",
      {
        origin: "https://payroll.globalapps.world",
      }
    );

    expect(() => assertTrustedOrigin(request)).not.toThrow();
  });

  test("accepts the forwarded public origin when app hosting passes the custom host through proxy headers", () => {
    const request = createSessionRequest(
      "https://gaps-payroll-staging--gaps-payroll.asia-southeast1.hosted.app/api/auth/session",
      {
        origin: "https://payroll.globalapps.world",
        "x-forwarded-host": "payroll.globalapps.world",
        "x-forwarded-proto": "https",
      }
    );

    expect(() => assertTrustedOrigin(request)).not.toThrow();
  });

  test("accepts the technical hosted.app origin when the app is served directly there", () => {
    const request = createSessionRequest(
      "https://gaps-payroll-staging--gaps-payroll.asia-southeast1.hosted.app/api/auth/session",
      {
        origin: "https://gaps-payroll-staging--gaps-payroll.asia-southeast1.hosted.app",
      }
    );

    expect(() => assertTrustedOrigin(request)).not.toThrow();
  });

  test("rejects an unrelated foreign origin", () => {
    const request = createSessionRequest("https://payroll.globalapps.world/api/auth/session", {
      origin: "https://evil.example",
    });

    expect(() => assertTrustedOrigin(request)).toThrow("Rejected cross-origin request.");
  });

  test("allows requests without an origin header", () => {
    const request = createSessionRequest("https://payroll.globalapps.world/api/auth/session");

    expect(() => assertTrustedOrigin(request)).not.toThrow();
  });
});
