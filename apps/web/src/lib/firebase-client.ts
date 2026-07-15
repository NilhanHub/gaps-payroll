import { getApp, getApps, initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  setPersistence,
  type Auth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

type FirebaseClientConfig = Record<string, unknown> & {
  authDomain?: string;
};

function resolveCanonicalAuthDomain(appOrigin: string | undefined) {
  if (!appOrigin) {
    return null;
  }

  try {
    return new URL(appOrigin).host;
  } catch {
    return null;
  }
}

export function resolveFirebaseClientConfig(
  rawConfig = process.env.NEXT_PUBLIC_FIREBASE_WEBAPP_CONFIG,
  runtimeMode = process.env.NEXT_PUBLIC_PAYROLL_RUNTIME_MODE,
  appOrigin = process.env.NEXT_PUBLIC_PAYROLL_APP_ORIGIN
) {
  if (!rawConfig) {
    return null;
  }

  const parsedConfig = JSON.parse(rawConfig) as FirebaseClientConfig;
  if (runtimeMode !== "firebase-auth") {
    return parsedConfig;
  }

  const canonicalAuthDomain = resolveCanonicalAuthDomain(appOrigin);
  return canonicalAuthDomain
    ? {
        ...parsedConfig,
        authDomain: canonicalAuthDomain,
      }
    : parsedConfig;
}

export function getFirebaseClientApp() {
  if (getApps().length > 0) {
    return getApp();
  }

  const explicitConfig = resolveFirebaseClientConfig();
  return explicitConfig ? initializeApp(explicitConfig) : initializeApp();
}

let firebaseClientAuthSingleton: Auth | null = null;
let firebaseClientAuthReadyPromise: Promise<Auth> | null = null;

export function getFirebaseClientAuth() {
  if (firebaseClientAuthSingleton) {
    return firebaseClientAuthSingleton;
  }

  const app = getFirebaseClientApp();
  try {
    firebaseClientAuthSingleton = initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    firebaseClientAuthSingleton = getAuth(app);
  }

  return firebaseClientAuthSingleton;
}

export async function prepareFirebaseClientAuth() {
  const auth = getFirebaseClientAuth();
  if (!firebaseClientAuthReadyPromise) {
    firebaseClientAuthReadyPromise = (async () => {
      try {
        await setPersistence(auth, indexedDBLocalPersistence);
      } catch {
        try {
          await setPersistence(auth, browserLocalPersistence);
        } catch {
          // Fall back to the browser default if neither persistence layer is available.
        }
      }
      return auth;
    })();
  }

  return firebaseClientAuthReadyPromise;
}

export function getFirebaseClientFirestore() {
  return getFirestore(getFirebaseClientApp());
}
