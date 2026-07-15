import { resolveFirebaseClientConfig } from "./firebase-client";
import { resolveCanonicalPayrollAppOrigin } from "./payroll-auth-contract";

export const FIREBASE_AUTH_HELPER_ORIGIN = "https://gaps-payroll.firebaseapp.com";

export const FIREBASE_AUTH_HELPER_FILES = [
  "auth/handler",
  "auth/handler.js",
  "auth/experiments.js",
  "auth/iframe",
  "auth/iframe.js",
  "auth/links",
  "auth/links.js",
] as const;

export type FirebaseInitPayload = Record<string, unknown>;

export function buildFirebaseInitPayload(
  rawConfig = process.env.NEXT_PUBLIC_FIREBASE_WEBAPP_CONFIG,
  runtimeMode = process.env.NEXT_PUBLIC_PAYROLL_RUNTIME_MODE,
  appOrigin = process.env.NEXT_PUBLIC_PAYROLL_APP_ORIGIN || resolveCanonicalPayrollAppOrigin()
) {
  const resolvedConfig = resolveFirebaseClientConfig(rawConfig, runtimeMode, appOrigin);
  if (!resolvedConfig) {
    throw new Error("NEXT_PUBLIC_FIREBASE_WEBAPP_CONFIG is required to generate Firebase init.json.");
  }

  return Object.fromEntries(
    Object.entries(resolvedConfig).filter(([, value]) => value !== undefined)
  ) as FirebaseInitPayload;
}

export function buildFirebaseAuthHelperUrl(helperFile: (typeof FIREBASE_AUTH_HELPER_FILES)[number]) {
  return `${FIREBASE_AUTH_HELPER_ORIGIN}/__/${helperFile}`;
}
