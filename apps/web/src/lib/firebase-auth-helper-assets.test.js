import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "bun:test";

import {
  FIREBASE_AUTH_HELPER_FILES,
  buildFirebaseInitPayload,
} from "./firebase-auth-helper-assets";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("firebase auth helper assets", () => {
  test("lists the committed helper files required for self-hosted Firebase sign-in", () => {
    expect(FIREBASE_AUTH_HELPER_FILES).toEqual([
      "auth/handler",
      "auth/handler.js",
      "auth/experiments.js",
      "auth/iframe",
      "auth/iframe.js",
      "auth/links",
      "auth/links.js",
    ]);
  });

  test("generates canonical init json for firebase-auth mode", () => {
    expect(
      buildFirebaseInitPayload(
        JSON.stringify({
          apiKey: "test-api-key",
          authDomain: "gaps-payroll.firebaseapp.com",
          projectId: "gaps-payroll",
          storageBucket: "gaps-payroll.firebasestorage.app",
          messagingSenderId: "803446268991",
          appId: "1:803446268991:web:2b6818bb5f209d656b448a",
          measurementId: "G-NP4JVFECMX",
        }),
        "firebase-auth",
        "https://payroll.globalapps.world"
      )
    ).toEqual({
      apiKey: "test-api-key",
      authDomain: "payroll.globalapps.world",
      projectId: "gaps-payroll",
      storageBucket: "gaps-payroll.firebasestorage.app",
      messagingSenderId: "803446268991",
      appId: "1:803446268991:web:2b6818bb5f209d656b448a",
      measurementId: "G-NP4JVFECMX",
    });
  });

  test("keeps the synced helper assets and init json committed under public/__", () => {
    for (const helperFile of FIREBASE_AUTH_HELPER_FILES) {
      expect(
        fs.existsSync(path.join(webRoot, "public", "__", helperFile)),
        `${helperFile} should exist in apps/web/public/__`
      ).toBe(true);
    }

    const initJsonPath = path.join(webRoot, "public", "__", "firebase", "init.json");
    expect(fs.existsSync(initJsonPath), "firebase/init.json should exist in apps/web/public/__").toBe(
      true
    );

    expect(JSON.parse(fs.readFileSync(initJsonPath, "utf8"))).toMatchObject({
      authDomain: "payroll.globalapps.world",
      projectId: "gaps-payroll",
    });
  });
});
