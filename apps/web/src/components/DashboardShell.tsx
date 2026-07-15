"use client";

import { useState, ReactNode, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePayrollStore } from "@demo-payroll/store";
import { usePayrollAuth } from "@/lib/payroll-auth-client";
import { PUBLIC_DEMO_WORKSPACE_ID } from "@/lib/payroll-auth-contract";
import { resolveShellWorkspaceBadgeLabel } from "@/lib/workspace-surface";

interface DashboardShellProps {
  children: ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isPendingSignOut, startSignOutTransition] = useTransition();
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);
  const personalSettings = usePayrollStore((state) => state.personalSettings);
  const runtimeCapabilities = usePayrollStore((state) => state.runtimeCapabilities);
  const runtimeLoadError = usePayrollStore((state) => state.runtimeLoadError);
  const { requestedRuntimeMode, authError, signOutCurrentUser } = usePayrollAuth();
  const pathname = usePathname();

  const toggleMobileMenu = () => setIsMobileMenuOpen((open) => !open);
  const closeMobileMenu = () => setIsMobileMenuOpen(false);
  const homeHref =
    personalSettings.landingPage === "dashboard" ? "/" : `/${personalSettings.landingPage}`;
  const sidebarWidth = personalSettings.compactSidebar ? "md:w-56" : "md:w-64";
  const navPadding = personalSettings.compactSidebar ? "py-2.5" : "py-4";
  const contentWidthClass =
    organizationSettings.contentWidth === "wide" ? "max-w-[92rem]" : "max-w-7xl";
  const navigationItems = [
    { href: "/", label: "Dashboard" },
    { href: "/employees", label: organizationSettings.employeePlural },
    { href: "/payroll-runs", label: organizationSettings.payrollPlural },
    { href: "/statutory-profiles", label: "Statutory Profiles" },
    { href: "/settings", label: "Settings" },
  ];
  const currentCrumb = resolveBreadcrumb(pathname, organizationSettings);
  const crumbParts = [organizationSettings.workspaceLabel, ...currentCrumb].slice(
    0,
    personalSettings.breadcrumbDepth
  );
  const mobileTitle =
    currentCrumb[currentCrumb.length - 1] ?? organizationSettings.workspaceLabel;
  const isFirebaseAuthMode = requestedRuntimeMode === "firebase-auth";
  const currentUser = runtimeCapabilities.currentUser;
  const currentRoleLabel = formatWorkspaceRole(runtimeCapabilities.currentWorkspaceRole);
  const shellWorkspaceLabel = resolveShellWorkspaceBadgeLabel(
    runtimeCapabilities,
    organizationSettings.environmentLabel
  );

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background text-foreground">
      {isMobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm md:hidden"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      ) : null}

      <div
        data-testid="mobile-nav-drawer"
        aria-hidden={!isMobileMenuOpen}
        className={`fixed inset-y-2 left-2 z-50 w-[min(18rem,calc(100vw-1rem))] max-w-[calc(100vw-1rem)] transition-transform duration-300 md:hidden ${
          isMobileMenuOpen
            ? "pointer-events-auto translate-x-0"
            : "pointer-events-none -translate-x-[calc(100%+1rem)]"
        }`}
      >
        <aside className="surface-shell flex h-full w-full flex-col rounded-[1.5rem]">
          <NavigationPanel
            homeHref={homeHref}
            navigationItems={navigationItems}
            navPadding={navPadding}
            organizationSettings={organizationSettings}
            runtimeCapabilities={runtimeCapabilities}
            isFirebaseAuthMode={isFirebaseAuthMode}
            currentRoleLabel={currentRoleLabel}
            closeMenu={closeMobileMenu}
            onSignOut={
              currentUser
                ? () =>
                    startSignOutTransition(() => {
                      void signOutCurrentUser();
                    })
                : undefined
            }
          />
        </aside>
      </div>

      <div className="md:flex md:min-h-screen">
        <div
          data-testid="desktop-sidebar"
          className={`hidden ${sidebarWidth} md:sticky md:top-0 md:flex md:h-screen md:shrink-0`}
        >
          <aside className="surface-shell flex h-screen w-full flex-col rounded-none">
            <NavigationPanel
              homeHref={homeHref}
              navigationItems={navigationItems}
              navPadding={navPadding}
              organizationSettings={organizationSettings}
              runtimeCapabilities={runtimeCapabilities}
              isFirebaseAuthMode={isFirebaseAuthMode}
              currentRoleLabel={currentRoleLabel}
              onSignOut={
                currentUser
                  ? () =>
                      startSignOutTransition(() => {
                        void signOutCurrentUser();
                      })
                  : undefined
              }
            />
          </aside>
        </div>

        <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col overflow-x-clip overflow-y-hidden">
          <header className="surface-shell z-20 mx-3 mt-3 flex w-auto min-w-0 flex-col gap-3 rounded-[1.2rem] px-4 py-4 sm:px-5 md:h-20 md:flex-row md:items-center md:justify-between md:rounded-[1.5rem] md:px-6 md:py-0">
            <div className="flex w-full min-w-0 items-center gap-3 md:w-auto md:flex-1">
              <button
                className="-ml-2 rounded-full p-2 text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground md:hidden"
                onClick={toggleMobileMenu}
                aria-label="Open navigation menu"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="3" y1="12" x2="21" y2="12"></line>
                  <line x1="3" y1="6" x2="21" y2="6"></line>
                  <line x1="3" y1="18" x2="21" y2="18"></line>
                </svg>
              </button>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="premium-kicker">Current surface</p>
                <p
                  data-testid="shell-current-surface"
                  className="truncate text-base font-semibold tracking-[-0.03em] text-foreground md:text-sm"
                >
                  <span className="md:hidden">{mobileTitle}</span>
                  <span className="hidden md:inline">{crumbParts.join(" / ")}</span>
                </p>
              </div>
              <div className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border/70 bg-background/65 px-3 py-1.5 text-[11px] font-semibold text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] md:hidden">
                <span className="h-2 w-2 rounded-full bg-primary shadow-[0_0_16px_var(--primary-glow)]" />
                {shellWorkspaceLabel}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 md:justify-end">
              <div className="hidden items-center gap-2 rounded-full border border-border/70 bg-background/65 px-3 py-1.5 text-[11px] font-semibold text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] md:inline-flex">
                <span className="h-2 w-2 rounded-full bg-primary shadow-[0_0_16px_var(--primary-glow)]" />
                {shellWorkspaceLabel}
              </div>
              {isFirebaseAuthMode ? (
                currentUser ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/65 px-3 py-1.5 text-[11px] font-semibold text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-colors hover:text-foreground"
                    onClick={() =>
                      startSignOutTransition(() => {
                        void signOutCurrentUser();
                      })
                    }
                    disabled={isPendingSignOut}
                  >
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-primary/18 bg-primary/10 text-[10px] text-primary">
                      {getInitials(currentUser.displayName || currentUser.email || "U")}
                    </span>
                    <span className="max-w-[11rem] truncate">
                      {currentUser.displayName || currentUser.email || "Signed in"}
                    </span>
                    <span className="hidden text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80 sm:inline">
                      {isPendingSignOut ? "Signing out" : "Sign out"}
                    </span>
                  </button>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-full border border-primary/18 bg-primary/12 px-3 py-1.5 text-[11px] font-semibold text-primary shadow-[0_0_0_1px_var(--glow-soft)] transition-colors hover:text-foreground"
                  >
                    Sign in
                  </Link>
                )
              ) : null}
            </div>
          </header>

          <main className="flex-1 overflow-x-clip overflow-y-auto px-3 pb-5 pt-5 sm:px-4 md:px-6 md:pb-6 md:pt-8">
            <div
              className={`${contentWidthClass} mx-auto h-full w-full min-w-0 space-y-3 sm:space-y-4`}
            >
              {runtimeLoadError ? (
                <div className="tone-error-surface rounded-[1rem] px-3.5 py-3 text-sm md:rounded-[1.2rem] md:px-4">
                  <p className="font-semibold">Workspace failed to load cleanly</p>
                  <p className="tone-error-copy mt-1">{runtimeLoadError}</p>
                </div>
              ) : null}
              {authError ? (
                <div className="tone-error-surface rounded-[1rem] px-3.5 py-3 text-sm md:rounded-[1.2rem] md:px-4">
                  <p className="font-semibold">Authentication needs attention</p>
                  <p className="tone-error-copy mt-1">{authError}</p>
                </div>
              ) : null}
              {runtimeCapabilities.runtimeMode === "firebase-readonly-staging" ? (
                <div className="tone-warning-surface rounded-[1rem] px-3.5 py-3 text-xs leading-5 sm:text-sm md:rounded-[1.2rem] md:px-4">
                  <p className="font-semibold">
                    Public staging preview · Firestore-backed · read-only
                  </p>
                  <p className="tone-warning-copy mt-1">
                    {runtimeCapabilities.readOnlyReason ??
                      "Shared staging data is view-only in this environment."}
                  </p>
                </div>
              ) : null}
              {runtimeCapabilities.runtimeMode === "firebase-auth" &&
              runtimeCapabilities.accessState === "public-demo" ? (
                <div className="tone-primary-surface rounded-[1rem] px-3.5 py-3 text-xs leading-5 sm:text-sm md:rounded-[1.2rem] md:px-4">
                  <p className="font-semibold">Public demo preview · Sign in for your workspace</p>
                  <p className="tone-primary-copy mt-1">
                    {runtimeCapabilities.readOnlyReason ??
                      "Anonymous visitors see the shared demo until they sign in."}
                  </p>
                </div>
              ) : null}
              {runtimeCapabilities.runtimeMode === "firebase-auth" &&
              runtimeCapabilities.accessState === "no-workspace-access" ? (
                <div className="tone-warning-surface rounded-[1rem] px-3.5 py-3 text-xs leading-5 sm:text-sm md:rounded-[1.2rem] md:px-4">
                  <p className="font-semibold">Signed in · Public demo only</p>
                  <p className="tone-warning-copy mt-1">
                    {runtimeCapabilities.readOnlyReason ??
                      "This account is signed in but does not have a private workspace membership yet."}
                  </p>
                </div>
              ) : null}
              {runtimeCapabilities.runtimeMode === "firebase-auth" &&
              runtimeCapabilities.accessState === "workspace-readonly" ? (
                <div className="tone-warning-surface rounded-[1rem] px-3.5 py-3 text-xs leading-5 sm:text-sm md:rounded-[1.2rem] md:px-4">
                  <p className="font-semibold">Workspace access · Read-only</p>
                  <p className="tone-warning-copy mt-1">
                    {runtimeCapabilities.readOnlyReason ??
                      "This workspace membership can view data but cannot mutate it."}
                  </p>
                </div>
              ) : null}
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function NavigationPanel({
  homeHref,
  navigationItems,
  navPadding,
  organizationSettings,
  runtimeCapabilities,
  isFirebaseAuthMode,
  currentRoleLabel,
  closeMenu,
  onSignOut,
}: {
  homeHref: string;
  navigationItems: Array<{ href: string; label: string }>;
  navPadding: string;
  organizationSettings: ReturnType<typeof usePayrollStore.getState>["organizationSettings"];
  runtimeCapabilities: ReturnType<typeof usePayrollStore.getState>["runtimeCapabilities"];
  isFirebaseAuthMode: boolean;
  currentRoleLabel: string | null;
  closeMenu?: () => void;
  onSignOut?: () => void;
}) {
  const footerDisplayName =
    runtimeCapabilities.currentUser?.displayName ||
    runtimeCapabilities.currentUser?.email ||
    organizationSettings.adminDisplayName;
  const footerRoleLabel =
    currentRoleLabel ||
    (isFirebaseAuthMode && runtimeCapabilities.authStatus === "anonymous"
      ? "Public preview"
      : organizationSettings.adminRoleLabel);

  return (
    <>
      <div className="flex h-[4.5rem] items-center justify-between border-b border-border/70 px-4 md:h-20 md:px-6">
        <Link href={homeHref} className="min-w-0 space-y-1" onClick={closeMenu}>
          <span className="premium-kicker block">Workspace</span>
          <span className="block truncate text-xl font-semibold tracking-[-0.04em] text-primary">
            {renderLogoText(organizationSettings)}
          </span>
        </Link>
        {closeMenu ? (
          <button
            className="-mr-2 rounded-full p-2 text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground"
            onClick={closeMenu}
            aria-label="Close navigation menu"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        ) : null}
      </div>
      <nav className={`flex-1 space-y-2 overflow-y-auto px-3 ${navPadding}`}>
        {navigationItems.map((item) => (
          <NavItem
            key={item.href}
            href={item.href}
            label={item.label}
            onNavigate={closeMenu}
          />
        ))}
      </nav>
      <div className="border-t border-border/70 p-4">
        <div className="surface-card rounded-[1.2rem] px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/16 bg-primary/10 text-xs font-medium text-primary shadow-[0_0_0_1px_var(--glow-soft)]">
              {getInitials(footerDisplayName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold tracking-[-0.02em]">
                {footerDisplayName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {footerRoleLabel}
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-3">
            <span className="premium-kicker">Environment</span>
            <span className="text-[11px] font-semibold text-muted-foreground">
              {runtimeCapabilities.runtimeMode === "firebase-auth"
                ? runtimeCapabilities.currentWorkspaceLabel ??
                  (runtimeCapabilities.currentWorkspaceId === PUBLIC_DEMO_WORKSPACE_ID
                    ? "Public demo"
                    : runtimeCapabilities.currentWorkspaceId ?? organizationSettings.environmentLabel)
                : organizationSettings.environmentLabel}
            </span>
          </div>
          {isFirebaseAuthMode ? (
            <div className="mt-3 border-t border-border/60 pt-3">
              {runtimeCapabilities.currentUser ? (
                <button
                  type="button"
                  className="w-full rounded-full border border-border/70 bg-background/55 px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                  onClick={onSignOut}
                >
                  Sign out
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className="inline-flex w-full items-center justify-center rounded-full border border-primary/18 bg-primary/12 px-3 py-2 text-xs font-semibold text-primary transition-colors hover:text-foreground"
                >
                  Sign in
                </Link>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}

function NavItem({
  href,
  label,
  onNavigate,
}: {
  href: string;
  label: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = pathname === href || (href !== "/" && pathname.startsWith(href));

  return (
    <Link
      href={href}
      data-active={active}
      onClick={onNavigate}
      className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
        active
          ? "surface-card interactive-tile rounded-[1rem] border border-primary/18 text-foreground shadow-[0_18px_34px_var(--glow-soft)]"
          : "interactive-tile rounded-[1rem] border border-transparent text-muted-foreground hover:border-border/70 hover:bg-background/55 hover:text-foreground"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full transition-all ${
          active ? "bg-primary shadow-[0_0_14px_var(--primary-glow)]" : "bg-transparent"
        }`}
      />
      {label}
    </Link>
  );
}

function renderLogoText(
  settings: ReturnType<typeof usePayrollStore.getState>["organizationSettings"]
) {
  if (settings.logoMode === "monogram") {
    return settings.logoSource || getInitials(settings.companyName);
  }

  if (settings.logoMode === "remote-logo") {
    return settings.companyName;
  }

  return settings.companyName;
}

function getInitials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function resolveBreadcrumb(
  pathname: string,
  settings: ReturnType<typeof usePayrollStore.getState>["organizationSettings"]
) {
  if (pathname === "/") {
    return ["Dashboard"];
  }

  if (pathname.startsWith("/employees/")) {
    return [settings.employeePlural, "Profile"];
  }

  if (pathname.startsWith("/employees")) {
    return [settings.employeePlural];
  }

  if (pathname.startsWith("/payroll-runs/")) {
    return [settings.payrollPlural, "Run Detail"];
  }

  if (pathname.startsWith("/payroll-runs")) {
    return [settings.payrollPlural];
  }

  if (pathname.startsWith("/statutory-profiles")) {
    return ["Statutory Profiles"];
  }

  if (pathname.startsWith("/settings")) {
    return ["Settings"];
  }

  if (pathname.startsWith("/login")) {
    return ["Sign In"];
  }

  return ["Workspace"];
}

function formatWorkspaceRole(
  role: ReturnType<typeof usePayrollStore.getState>["runtimeCapabilities"]["currentWorkspaceRole"]
) {
  if (!role) {
    return null;
  }

  return role
    .split("-")
    .map((segment) => segment[0].toUpperCase() + segment.slice(1))
    .join(" ");
}
