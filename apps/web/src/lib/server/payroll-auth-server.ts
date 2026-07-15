import {
  type PayrollRuntimeSessionPayload,
  PAYROLL_SESSION_COOKIE_NAME,
  PUBLIC_DEMO_WORKSPACE_ID,
  createAnonymousFirebaseAuthCapabilities,
  createWorkspaceMemberCapabilities,
  resolveCanonicalPayrollAppOrigin,
} from "@/lib/payroll-auth-contract";
import {
  PERSONAL_WORKSPACE_LABEL,
  createPersonalWorkspaceBootstrapPayload,
} from "@/lib/personal-workspace";
import { getFirebaseAdminAuth, getFirebaseAdminFirestore } from "./firebase-admin";
import type {
  PayrollRuntimeUser,
  PersistedAppDataSnapshot,
  PersistedSettingsSnapshot,
} from "@demo-payroll/store";
import {
  normalizePersistedAppPayload,
  normalizePersistedSettingsPayload,
  serializePersistedAppData,
  serializePersistedSettings,
} from "@demo-payroll/store";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 5;

type WorkspaceMetadataRecord = {
  workspaceId: string;
  workspaceLabel: string;
  ownerEmail: string | null;
  runtimeMode: "firebase-auth";
  seededAt: string;
  updatedAt: string;
};

function mapSessionUser(decodedToken: {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}): PayrollRuntimeUser {
  return {
    uid: decodedToken.uid,
    email: decodedToken.email ?? null,
    displayName: decodedToken.name ?? null,
    photoURL: decodedToken.picture ?? null,
  };
}

function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  };
}

export async function createSessionCookieFromIdToken(idToken: string) {
  const auth = getFirebaseAdminAuth();
  return auth.createSessionCookie(idToken, { expiresIn: SESSION_DURATION_MS });
}

export async function setSessionCookie(idToken: string) {
  const sessionCookie = await createSessionCookieFromIdToken(idToken);
  const cookieStore = await cookies();
  cookieStore.set(PAYROLL_SESSION_COOKIE_NAME, sessionCookie, sessionCookieOptions());
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(PAYROLL_SESSION_COOKIE_NAME, "", {
    ...sessionCookieOptions(),
    maxAge: 0,
  });
}

export async function readDecodedSession(request: NextRequest) {
  const sessionCookie = request.cookies.get(PAYROLL_SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) {
    return null;
  }

  try {
    const auth = getFirebaseAdminAuth();
    return await auth.verifySessionCookie(sessionCookie, true);
  } catch {
    return null;
  }
}

function assertTrustedOrigin(request: NextRequest) {
  const origin = normalizeTrustedOrigin(request.headers.get("origin"));
  if (!origin) {
    return;
  }

  if (!resolveTrustedOrigins(request).has(origin)) {
    throw new Error("Rejected cross-origin request.");
  }
}

function resolveTrustedOrigins(request: NextRequest) {
  const trustedOrigins = new Set<string>();
  const requestOrigin = normalizeTrustedOrigin(request.nextUrl.origin);
  const canonicalOrigin = normalizeTrustedOrigin(resolveCanonicalPayrollAppOrigin());
  const forwardedProto =
    normalizeForwardedProtocol(request.headers.get("x-forwarded-proto")) ??
    inferProtocolFromOrigin(requestOrigin);

  addTrustedOrigin(trustedOrigins, canonicalOrigin);
  addTrustedOrigin(trustedOrigins, requestOrigin);
  addTrustedOrigin(
    trustedOrigins,
    normalizeTrustedHostOrigin(request.headers.get("x-forwarded-host"), forwardedProto)
  );
  addTrustedOrigin(
    trustedOrigins,
    normalizeTrustedHostOrigin(request.headers.get("host"), forwardedProto)
  );

  return trustedOrigins;
}

function inferProtocolFromOrigin(origin: string | null): "http" | "https" {
  if (!origin) {
    return "https";
  }

  return origin.startsWith("http://") ? "http" : "https";
}

function addTrustedOrigin(origins: Set<string>, origin: string | null) {
  if (origin) {
    origins.add(origin);
  }
}

function normalizeTrustedHostOrigin(hostValue: string | null, protocol: "http" | "https") {
  const normalizedHost = pickPrimaryHeaderValue(hostValue);
  if (!normalizedHost) {
    return null;
  }

  return normalizeTrustedOrigin(`${protocol}://${normalizedHost}`);
}

function normalizeForwardedProtocol(headerValue: string | null): "http" | "https" | null {
  const protocol = pickPrimaryHeaderValue(headerValue)?.toLowerCase();
  if (protocol === "http" || protocol === "https") {
    return protocol;
  }
  return null;
}

function pickPrimaryHeaderValue(headerValue: string | null) {
  return headerValue
    ?.split(",")[0]
    ?.trim()
    .replace(/\/+$/, "");
}

function normalizeTrustedOrigin(originValue: string | null) {
  const normalizedValue = pickPrimaryHeaderValue(originValue);
  if (!normalizedValue) {
    return null;
  }

  try {
    const url = new URL(normalizedValue);
    const protocol = url.protocol.toLowerCase();
    const hostname = url.hostname.toLowerCase();
    const port =
      (protocol === "https:" && url.port === "443") || (protocol === "http:" && url.port === "80")
        ? ""
        : url.port;

    return `${protocol}//${hostname}${port ? `:${port}` : ""}`;
  } catch {
    return null;
  }
}

function resolveRuntimeProjectId() {
  return (
    process.env.FIREBASE_STAGING_PROJECT_ID ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.GCLOUD_PROJECT ||
    null
  );
}

async function ensurePersonalWorkspaceForUser(user: PayrollRuntimeUser) {
  const firestore = getFirebaseAdminFirestore();
  const now = new Date().toISOString();
  const bootstrap = createPersonalWorkspaceBootstrapPayload({
    now,
    projectId: resolveRuntimeProjectId() ?? "unknown-project",
    canonicalOrigin: resolveCanonicalPayrollAppOrigin(),
    user,
  });
  const workspaceRef = firestore.doc(`workspaces/${bootstrap.workspaceId}`);
  const memberRef = firestore.doc(`workspaces/${bootstrap.workspaceId}/members/${user.uid}`);
  const userRef = firestore.doc(`users/${user.uid}`);
  const appDataRef = firestore.doc(payloadDocPath(bootstrap.workspaceId, "appData"));
  const settingsRef = firestore.doc(payloadDocPath(bootstrap.workspaceId, "settings"));

  let workspaceLabel = PERSONAL_WORKSPACE_LABEL;

  await firestore.runTransaction(async (transaction) => {
    const [workspaceSnapshot, appDataSnapshot, settingsSnapshot] = await Promise.all([
      transaction.get(workspaceRef),
      transaction.get(appDataRef),
      transaction.get(settingsRef),
    ]);

    const existingWorkspace = workspaceSnapshot.exists
      ? (workspaceSnapshot.data() as Partial<WorkspaceMetadataRecord>)
      : null;

    workspaceLabel =
      existingWorkspace?.workspaceLabel?.trim() || bootstrap.workspace.workspaceLabel;

    transaction.set(
      workspaceRef,
      {
        ...bootstrap.workspace,
        workspaceLabel,
        seededAt: existingWorkspace?.seededAt ?? bootstrap.workspace.seededAt,
        updatedAt: now,
      },
      { merge: true }
    );
    transaction.set(memberRef, bootstrap.member, { merge: true });
    transaction.set(userRef, bootstrap.user, { merge: true });

    if (!appDataSnapshot.exists) {
      transaction.set(appDataRef, serializePersistedAppData(bootstrap.appData));
    }

    if (!settingsSnapshot.exists) {
      transaction.set(settingsRef, serializePersistedSettings(bootstrap.settings));
    }
  });

  return {
    workspaceId: bootstrap.workspaceId,
    workspaceLabel,
    role: "owner" as const,
  };
}

export async function resolveFirebaseAuthRuntimeSession(
  request: NextRequest
): Promise<PayrollRuntimeSessionPayload> {
  const decodedSession = await readDecodedSession(request);
  if (!decodedSession) {
    return {
      capabilities: createAnonymousFirebaseAuthCapabilities(),
    };
  }

  const user = mapSessionUser(decodedSession);
  const provisionedWorkspace = await ensurePersonalWorkspaceForUser(user);

  return {
    capabilities: createWorkspaceMemberCapabilities(
      user,
      provisionedWorkspace.workspaceId,
      provisionedWorkspace.role,
      provisionedWorkspace.workspaceLabel
    ),
  };
}

export async function requireAuthenticatedWorkspaceSession(request: NextRequest) {
  const session = await resolveFirebaseAuthRuntimeSession(request);
  const { capabilities } = session;
  if (capabilities.accessState !== "workspace-readonly" && capabilities.accessState !== "workspace-editable") {
    return null;
  }
  return session;
}

export async function requireWritableWorkspaceSession(request: NextRequest) {
  const session = await requireAuthenticatedWorkspaceSession(request);
  if (!session || !session.capabilities.canMutateData) {
    return null;
  }
  return session;
}

function payloadDocPath(workspaceId: string, documentId: "appData" | "settings") {
  return `workspaces/${workspaceId}/payloads/${documentId}`;
}

export async function readWorkspaceAppData(workspaceId: string): Promise<PersistedAppDataSnapshot | null> {
  const firestore = getFirebaseAdminFirestore();
  const snapshot = await firestore.doc(payloadDocPath(workspaceId, "appData")).get();
  if (!snapshot.exists) {
    return null;
  }
  return normalizePersistedAppPayload(snapshot.data() as Record<string, unknown>);
}

export async function writeWorkspaceAppData(workspaceId: string, payload: PersistedAppDataSnapshot) {
  const firestore = getFirebaseAdminFirestore();
  await firestore.doc(payloadDocPath(workspaceId, "appData")).set(serializePersistedAppData(payload));
}

export async function readWorkspaceSettings(
  workspaceId: string
): Promise<PersistedSettingsSnapshot | null> {
  const firestore = getFirebaseAdminFirestore();
  const snapshot = await firestore.doc(payloadDocPath(workspaceId, "settings")).get();
  if (!snapshot.exists) {
    return null;
  }
  return normalizePersistedSettingsPayload(snapshot.data() as Record<string, unknown>);
}

export async function writeWorkspaceSettings(workspaceId: string, payload: PersistedSettingsSnapshot) {
  const firestore = getFirebaseAdminFirestore();
  await firestore
    .doc(payloadDocPath(workspaceId, "settings"))
    .set(serializePersistedSettings(payload));
}

export function buildForbiddenResponse(message: string) {
  return NextResponse.json({ error: message }, { status: 403 });
}

export function buildBadRequestResponse(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function buildUnauthorizedResponse(message = "Authentication required.") {
  return NextResponse.json({ error: message }, { status: 401 });
}

export { assertTrustedOrigin, PUBLIC_DEMO_WORKSPACE_ID };
