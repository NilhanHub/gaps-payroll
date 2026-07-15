"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { usePayrollStore } from "@demo-payroll/store";
import { usePayrollAuth } from "@/lib/payroll-auth-client";
import {
  resolveLoginEmailPlaceholder,
  shouldShowLoginMethods,
} from "@/lib/workspace-surface";

export default function LoginPage() {
  const { session, signInWithGoogle, sendEmailLink, authError } = usePayrollAuth();
  const personalSettings = usePayrollStore((state) => state.personalSettings);
  const [email, setEmail] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSendingLink, setIsSendingLink] = useState(false);
  const [isGooglePending, setIsGooglePending] = useState(false);

  const returnHref = useMemo(() => {
    return personalSettings.landingPage === "dashboard" ? "/" : `/${personalSettings.landingPage}`;
  }, [personalSettings.landingPage]);

  const isAuthenticated = session.capabilities.authStatus === "authenticated";
  const hasWorkspaceAccess =
    session.capabilities.accessState === "workspace-editable" ||
    session.capabilities.accessState === "workspace-readonly";
  const showLoginMethods = shouldShowLoginMethods(session.capabilities);
  const heroTitle =
    isAuthenticated && hasWorkspaceAccess ? "Workspace ready" : "Sign in";
  const heroCopy =
    isAuthenticated && hasWorkspaceAccess
      ? "This session is already authenticated. Continue into your private payroll workspace or sign out from the shell if you need to switch accounts."
      : "Anonymous visitors can keep exploring the public demo. Sign in with Google or an email link to load your private payroll workspace on the same routes.";

  async function handleGoogleSignIn() {
    setStatusMessage(null);
    setIsGooglePending(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Google sign-in could not be started."
      );
    } finally {
      setIsGooglePending(false);
    }
  }

  async function handleEmailLinkSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) {
      setStatusMessage("Enter an email address to receive a sign-in link.");
      return;
    }

    setStatusMessage(null);
    setIsSendingLink(true);
    try {
      await sendEmailLink(email.trim());
      setStatusMessage(
        `A sign-in link was sent to ${email.trim()}. Open it on this same device to complete sign-in.`
      );
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Email link sign-in could not be started."
      );
    } finally {
      setIsSendingLink(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl animate-in fade-in space-y-6">
      <div className="surface-shell rounded-[1.4rem] px-5 py-6 sm:rounded-[2rem] sm:px-7 sm:py-8">
        <p className="premium-kicker">Identity access</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.06em] sm:text-4xl">{heroTitle}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
          {heroCopy}
        </p>
      </div>

      {authError ? (
        <div className="tone-error-surface rounded-[1rem] px-4 py-3 text-sm">
          <p className="font-semibold">Auth setup needs attention</p>
          <p className="tone-error-copy mt-1">{authError}</p>
        </div>
      ) : null}

      {statusMessage ? (
        <div className="rounded-[1rem] border border-primary/25 bg-primary/10 px-4 py-3 text-sm text-primary">
          {statusMessage}
        </div>
      ) : null}

      {showLoginMethods ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="surface-card rounded-[1.4rem] p-5 sm:rounded-[1.7rem] sm:p-6">
            <p className="premium-kicker">Preferred</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em]">Google sign-in</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Use your Google account for the fastest path into the authenticated workspace.
            </p>
            <button
              type="button"
              className="mt-5 inline-flex items-center justify-center rounded-full border border-primary/18 bg-primary/12 px-5 py-3 text-sm font-semibold text-primary transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
              onClick={handleGoogleSignIn}
              disabled={isGooglePending}
            >
              {isGooglePending ? "Starting Google sign-in..." : "Continue with Google"}
            </button>
          </div>

          <div className="surface-card rounded-[1.4rem] p-5 sm:rounded-[1.7rem] sm:p-6">
            <p className="premium-kicker">Fallback</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em]">Email link</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Prefer a passwordless link? We can send a one-time sign-in link to your email.
            </p>
            <form className="mt-5 space-y-3" onSubmit={handleEmailLinkSubmit}>
              <label className="block space-y-2">
                <span className="text-sm font-medium text-foreground">Email address</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full rounded-[1rem] border border-border/70 bg-background/55 px-4 py-3 text-sm text-foreground outline-none transition-colors focus:border-primary/30"
                  placeholder={resolveLoginEmailPlaceholder()}
                  autoComplete="email"
                />
              </label>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center rounded-full border border-border/70 bg-background/55 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:border-primary/20 hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSendingLink}
              >
                {isSendingLink ? "Sending sign-in link..." : "Send email sign-in link"}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <div className="surface-card rounded-[1.4rem] p-5 sm:rounded-[1.7rem] sm:p-6">
        <p className="premium-kicker">Current access</p>
        {isAuthenticated ? (
          <>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em]">You are signed in</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {hasWorkspaceAccess
                ? "This session already has a private workspace. Continue back into the app."
                : "This session is signed in but does not currently have private workspace access."}
            </p>
            <Link
              href={returnHref}
              className="mt-5 inline-flex items-center justify-center rounded-full border border-primary/18 bg-primary/12 px-5 py-3 text-sm font-semibold text-primary transition-colors hover:text-foreground"
            >
              Continue to workspace
            </Link>
          </>
        ) : (
          <>
            <h2 className="mt-3 text-2xl font-semibold tracking-[-0.04em]">Public demo remains available</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              You can keep browsing the public demo without signing in, or authenticate to move
              into the private workspace experience.
            </p>
            <Link
              href={returnHref}
              className="mt-5 inline-flex items-center justify-center rounded-full border border-border/70 bg-background/55 px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:border-primary/20 hover:text-primary"
            >
              Back to public demo
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
