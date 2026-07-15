"use client";

import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  configurePayrollPersistenceAdapter,
  createEmptyPersistedAppSnapshot,
  createEmptyPersistedSettingsSnapshot,
  type PayrollRuntimeMode,
  type PayrollRuntimeUser,
  usePayrollStore,
} from "@demo-payroll/store";
import {
  GoogleAuthProvider,
  getRedirectResult,
  isSignInWithEmailLink,
  onIdTokenChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
  signInWithCustomToken,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { getFirebaseClientAuth, prepareFirebaseClientAuth } from "@/lib/firebase-client";
import {
  PAYROLL_AUTH_PROBE_CUSTOM_TOKEN_STORAGE_KEY,
  PAYROLL_EMAIL_LINK_STORAGE_KEY,
  type PayrollRuntimeSessionPayload,
  PUBLIC_DEMO_WORKSPACE_ID,
  createAnonymousFirebaseAuthCapabilities,
  resolveCanonicalPayrollAppOrigin,
} from "@/lib/payroll-auth-contract";
import {
  configureWebPayrollRuntime,
  createFirebaseAuthPublicPreviewAdapter,
  createFirebaseAuthWorkspaceAdapter,
  resolveRequestedRuntimeMode,
} from "@/lib/payroll-runtime";

type PayrollAuthContextValue = {
  requestedRuntimeMode: PayrollRuntimeMode;
  runtimeReady: boolean;
  authError: string | null;
  session: PayrollRuntimeSessionPayload;
  signInWithGoogle: () => Promise<void>;
  sendEmailLink: (email: string) => Promise<void>;
  signOutCurrentUser: () => Promise<void>;
};

const AUTH_CONTEXT_DEFAULT: PayrollAuthContextValue = {
  requestedRuntimeMode: "local-demo",
  runtimeReady: false,
  authError: null,
  session: {
    capabilities: createAnonymousFirebaseAuthCapabilities(),
  },
  signInWithGoogle: async () => {},
  sendEmailLink: async () => {},
  signOutCurrentUser: async () => {},
};

const PayrollAuthContext = createContext<PayrollAuthContextValue>(AUTH_CONTEXT_DEFAULT);

function resetStoreForRuntimeHydration(session: PayrollRuntimeSessionPayload) {
  const emptyAppSnapshot = createEmptyPersistedAppSnapshot();
  const emptySettingsSnapshot = createEmptyPersistedSettingsSnapshot();

  usePayrollStore.setState({
    employees: emptyAppSnapshot.employees,
    compProfiles: emptyAppSnapshot.compProfiles,
    deductions: emptyAppSnapshot.deductions,
    adjustments: {},
    payrollRuns: emptyAppSnapshot.payrollRuns,
    payrollEntries: emptyAppSnapshot.payrollEntries,
    statutoryProfileTemplates: emptyAppSnapshot.statutoryProfileTemplates,
    employeeStatutoryAssignments: emptyAppSnapshot.employeeStatutoryAssignments,
    alerts: {},
    auditLogs: emptyAppSnapshot.auditLogs,
    organizationSettings: emptySettingsSnapshot.organizationSettings,
    personalSettings: emptySettingsSnapshot.personalSettings,
    appDataHydrated: false,
    settingsHydrated: false,
    demoDataBootstrapped: emptyAppSnapshot.demoDataBootstrapped,
    runtimeCapabilities: session.capabilities,
    runtimeLoadError: null,
    runtimePersistenceStatus: "idle",
    pendingPersistenceCount: 0,
    lastPersistedAt: null,
    runtimePersistenceError: null,
  });
}

async function fetchRuntimeSession() {
  const response = await fetch("/api/workspace/current", {
    cache: "no-store",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Failed to resolve the current workspace session.");
  }

  return (await response.json()) as PayrollRuntimeSessionPayload;
}

async function postSessionCookie(idToken: string) {
  const response = await fetch("/api/auth/session", {
    method: "POST",
    credentials: "include",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({ idToken }),
  });

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errorBody?.error || "Failed to create a Firebase session.");
  }
}

async function deleteSessionCookie() {
  await fetch("/api/auth/session", {
    method: "DELETE",
    credentials: "include",
  });
}

function consumeStoredAuthProbeCustomToken() {
  if (typeof window === "undefined") {
    return null;
  }

  const token = window.localStorage.getItem(PAYROLL_AUTH_PROBE_CUSTOM_TOKEN_STORAGE_KEY);
  if (!token) {
    return null;
  }

  window.localStorage.removeItem(PAYROLL_AUTH_PROBE_CUSTOM_TOKEN_STORAGE_KEY);
  return token;
}

function resolveEmailLinkTarget() {
  if (typeof window !== "undefined") {
    const currentOrigin = window.location.origin;
    if (
      currentOrigin.includes("localhost") ||
      currentOrigin.includes("127.0.0.1")
    ) {
      return `${currentOrigin}/login`;
    }
  }

  return `${resolveCanonicalPayrollAppOrigin()}/login`;
}

function shouldUseRedirectSignIn() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }

  return window.matchMedia("(max-width: 767px)").matches;
}

function mapResolvedUser(user: User | null): PayrollRuntimeUser | null {
  if (!user) {
    return null;
  }

  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
  };
}

export function PayrollAuthProvider({ children }: { children: ReactNode }) {
  const requestedRuntimeMode = useMemo(() => resolveRequestedRuntimeMode(), []);
  const hydrationRevisionRef = useRef(0);
  const initialAuthSettledRef = useRef(requestedRuntimeMode !== "firebase-auth");
  const [session, setSession] = useState<PayrollRuntimeSessionPayload>(() => ({
    capabilities:
      requestedRuntimeMode === "firebase-auth"
        ? createAnonymousFirebaseAuthCapabilities()
        : configureWebPayrollRuntime().capabilities,
  }));
  const [runtimeReady, setRuntimeReady] = useState(requestedRuntimeMode !== "firebase-auth");
  const [authError, setAuthError] = useState<string | null>(null);
  const flushPendingPersistence = usePayrollStore((state) => state.flushPendingPersistence);

  const activateSession = useEffectEvent(async (nextSession: PayrollRuntimeSessionPayload) => {
    const hydrationRevision = hydrationRevisionRef.current + 1;
    hydrationRevisionRef.current = hydrationRevision;
    setSession(nextSession);
    setRuntimeReady(false);
    const adapter =
      nextSession.capabilities.currentWorkspaceId &&
      nextSession.capabilities.currentWorkspaceId !== PUBLIC_DEMO_WORKSPACE_ID
        ? createFirebaseAuthWorkspaceAdapter(nextSession.capabilities)
        : createFirebaseAuthPublicPreviewAdapter(nextSession.capabilities);

    resetStoreForRuntimeHydration(nextSession);
    configurePayrollPersistenceAdapter(adapter);
    const store = usePayrollStore.getState();
    const shouldApply = () => hydrationRevisionRef.current === hydrationRevision;
    await Promise.all([
      store.hydrateAppData({ shouldApply }),
      store.hydrateSettings({ shouldApply }),
    ]);
    if (shouldApply()) {
      setRuntimeReady(true);
    }
  });

  useEffect(() => {
    if (requestedRuntimeMode !== "firebase-auth") {
      return;
    }

    let cancelled = false;
    initialAuthSettledRef.current = false;
    const auth = getFirebaseClientAuth();

    const resolveSessionFromUser = async (
      user: User | null,
      options: { clearAnonymousSession?: boolean } = {}
    ) => {
      try {
        setAuthError(null);
        if (user) {
          await postSessionCookie(await user.getIdToken());
        } else if (options.clearAnonymousSession) {
          await deleteSessionCookie();
        }

        const nextSession = await fetchRuntimeSession();
        if (!cancelled) {
          await activateSession(nextSession);
        }
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof Error
              ? error.message
              : "Failed to resolve the authenticated workspace session.";
          setAuthError(message);
          await activateSession({
            capabilities: {
              ...createAnonymousFirebaseAuthCapabilities(),
              currentUser: mapResolvedUser(user),
            },
          });
        }
      }
    };

    void (async () => {
      try {
        await prepareFirebaseClientAuth();

        if (typeof window !== "undefined" && isSignInWithEmailLink(auth, window.location.href)) {
          const storedEmail = window.localStorage.getItem(PAYROLL_EMAIL_LINK_STORAGE_KEY);
          if (storedEmail) {
            await signInWithEmailLink(auth, storedEmail, window.location.href);
            window.localStorage.removeItem(PAYROLL_EMAIL_LINK_STORAGE_KEY);
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }

        await getRedirectResult(auth);

        const authProbeCustomToken = consumeStoredAuthProbeCustomToken();
        if (authProbeCustomToken && !auth.currentUser) {
          await signInWithCustomToken(auth, authProbeCustomToken);
        }

        if (typeof auth.authStateReady === "function") {
          await auth.authStateReady();
        }

        initialAuthSettledRef.current = true;
        await resolveSessionFromUser(auth.currentUser, { clearAnonymousSession: true });
      } catch (error) {
        if (!cancelled) {
          setAuthError(
            error instanceof Error ? error.message : "Failed to complete sign-in redirect."
          );
        }
        initialAuthSettledRef.current = true;
      }
    })();

    const unsubscribe = onIdTokenChanged(auth, (user) => {
      if (!initialAuthSettledRef.current) {
        return;
      }
      void resolveSessionFromUser(user, { clearAnonymousSession: true });
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [requestedRuntimeMode]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (usePayrollStore.getState().pendingPersistenceCount <= 0) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    };

    const handlePageHide = () => {
      if (usePayrollStore.getState().pendingPersistenceCount <= 0) {
        return;
      }

      void usePayrollStore.getState().flushPendingPersistence();
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, []);

  const contextValue = useMemo<PayrollAuthContextValue>(
    () => ({
      requestedRuntimeMode,
      runtimeReady,
      authError,
      session,
      signInWithGoogle: async () => {
        const auth = getFirebaseClientAuth();
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });

        if (shouldUseRedirectSignIn()) {
          await signInWithRedirect(auth, provider);
          return;
        }

        try {
          await signInWithPopup(auth, provider);
        } catch {
          await signInWithRedirect(auth, provider);
        }
      },
      sendEmailLink: async (email: string) => {
        const auth = getFirebaseClientAuth();
        await sendSignInLinkToEmail(auth, email, {
          handleCodeInApp: true,
          url: resolveEmailLinkTarget(),
        });

        if (typeof window !== "undefined") {
          window.localStorage.setItem(PAYROLL_EMAIL_LINK_STORAGE_KEY, email);
        }
      },
      signOutCurrentUser: async () => {
        const auth = getFirebaseClientAuth();
        await flushPendingPersistence();
        await signOut(auth);
      },
    }),
    [authError, flushPendingPersistence, requestedRuntimeMode, runtimeReady, session]
  );

  if (!runtimeReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        <div className="surface-shell rounded-[1.4rem] px-6 py-6 text-center">
          <p className="premium-kicker">Workspace access</p>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.05em]">Preparing your session</h1>
          <p className="mt-3 max-w-sm text-sm leading-6 text-muted-foreground">
            We&apos;re resolving the correct payroll workspace before loading the app.
          </p>
        </div>
      </div>
    );
  }

  return (
    <PayrollAuthContext.Provider value={contextValue}>
      {children}
    </PayrollAuthContext.Provider>
  );
}

export function usePayrollAuth() {
  return useContext(PayrollAuthContext);
}
