"use client";

import { detectAlerts } from "@demo-payroll/core";
import {
  formatDate,
  formatMoney,
  formatNextPayday,
  getEmployeeDisplayName,
  getEmployeeStatutoryAssignmentContext,
  usePayrollStore,
} from "@demo-payroll/store";
import { useEffect, useMemo, useState } from "react";
import { seedDemoData } from "@/lib/demo-seed";
import Link from "next/link";

export default function DashboardPage() {
  const store = usePayrollStore();
  const {
    employees,
    payrollRuns,
    payrollEntries,
    compProfiles,
    statutoryProfileTemplates,
    employeeStatutoryAssignments,
    organizationSettings,
    personalSettings,
    appDataHydrated,
  } = store;
  const [todayMs] = useState(() => Date.now());

  useEffect(() => {
    if (appDataHydrated) {
      seedDemoData(store);
    }
  }, [appDataHydrated, store]);

  const stats = useMemo(() => {
    const employeeList = Object.values(employees);
    const activeEmployees = employeeList.filter(e => e.status === 'active').length;
    const totalRuns = Object.values(payrollRuns).length;
    const pendingRuns = Object.values(payrollRuns).filter(r => r.status === 'review' || r.status === 'draft').length;
    
    // Calculate total net pay from completed/approved runs
    const totalNetPay = Object.values(payrollEntries)
      .reduce((acc, entry) => acc + entry.netPay, 0);

    return {
      activeEmployees,
      totalRuns,
      pendingRuns,
      totalNetPay
    };
  }, [employees, payrollRuns, payrollEntries]);

  const recentRuns = useMemo(() => {
    return Object.values(payrollRuns)
      .sort((a, b) => new Date(b.periodEnd).getTime() - new Date(a.periodEnd).getTime())
      .slice(0, 3);
  }, [payrollRuns]);

  const dashboardAlerts = useMemo(() => {
    const pendingRunCount = Object.values(payrollRuns).filter(
      (run) => run.status === "draft" || run.status === "review"
    ).length;
    const alertEmployees = Object.fromEntries(
      Object.values(employees).map((employee) => [
        employee.id,
        {
          id: employee.id,
          name: getEmployeeDisplayName(employee),
          status: employee.status,
        },
      ])
    );
    const alerts = detectAlerts({
      employees: alertEmployees,
      compProfiles,
      payrollEntries: {},
      statutoryProfiles: Object.fromEntries(
        Object.values(employees).map((employee) => {
          const context = getEmployeeStatutoryAssignmentContext(
            employee,
            statutoryProfileTemplates,
            employeeStatutoryAssignments,
            new Date().toISOString().slice(0, 10),
            new Date().toISOString().slice(0, 10)
          );
          return [
            employee.id,
            {
              assignedProfileName: context.template?.name ?? null,
              missingRequiredFields: context.missingRequiredFields.map(String),
            },
          ];
        })
      ),
      policy: {
        enableMissingCompAlerts: organizationSettings.enableMissingCompAlerts,
        enableUnusualVarianceAlerts: false,
        enableMissingStatutoryAlerts: organizationSettings.enableMissingStatutoryAlerts,
        enableIncompleteStatutoryAlerts: organizationSettings.enableIncompleteStatutoryAlerts,
        statutoryAlertSeverity: organizationSettings.statutoryAlertSeverity,
      },
    });

    return {
      missingComp: alerts.filter((alert) => alert.type === "missing-comp").length,
      missingStatutory: alerts.filter((alert) => alert.type === "missing-statutory-profile").length,
      incompleteStatutory: alerts.filter((alert) => alert.type === "incomplete-statutory-profile").length,
      pendingRuns: pendingRunCount,
    };
  }, [
    compProfiles,
    employeeStatutoryAssignments,
    employees,
    organizationSettings.enableIncompleteStatutoryAlerts,
    organizationSettings.enableMissingCompAlerts,
    organizationSettings.enableMissingStatutoryAlerts,
    organizationSettings.statutoryAlertSeverity,
    payrollRuns,
    statutoryProfileTemplates,
  ]);

  const nextPayDay = useMemo(() => {
    return formatNextPayday(Object.values(payrollRuns), organizationSettings, new Date(todayMs));
  }, [
    organizationSettings,
    payrollRuns,
    todayMs,
  ]);

  if (!appDataHydrated) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-semibold">Loading Dashboard...</h2>
          <p className="text-muted-foreground text-sm">Restoring payroll data for this workspace.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-700 space-y-10">
      <div className="surface-shell rounded-[1.4rem] px-4 py-5 sm:rounded-[2rem] sm:px-7 sm:py-8">
        <p className="premium-kicker">Operations cockpit</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.06em] sm:text-4xl">Dashboard</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">{organizationSettings.dashboardWelcomeCopy}</p>
      </div>

      {organizationSettings.showDashboardAlerts &&
      (dashboardAlerts.missingComp > 0 ||
        dashboardAlerts.pendingRuns > 0 ||
        dashboardAlerts.missingStatutory > 0 ||
        dashboardAlerts.incompleteStatutory > 0) ? (
        <div className="grid gap-3 md:grid-cols-2">
          {dashboardAlerts.pendingRuns > 0 ? (
            <div className="surface-card tone-warning-surface rounded-[1.4rem] px-5 py-4">
              <p className="premium-kicker text-[var(--tone-warning-fg)]">Pending attention</p>
              <p className="tone-warning-copy mt-2 text-sm leading-6">
                {dashboardAlerts.pendingRuns} payroll {dashboardAlerts.pendingRuns === 1 ? "run is" : "runs are"} still in draft or review.
              </p>
            </div>
          ) : null}
          {dashboardAlerts.missingComp > 0 ? (
            <div className="surface-card tone-error-surface rounded-[1.4rem] px-5 py-4">
              <p className="premium-kicker text-[var(--tone-error-fg)]">Comp gaps</p>
              <p className="tone-error-copy mt-2 text-sm leading-6">
                {dashboardAlerts.missingComp} active {organizationSettings.employeePlural.toLowerCase()} need compensation profiles.
              </p>
            </div>
          ) : null}
          {dashboardAlerts.missingStatutory > 0 ? (
            <div className="surface-card tone-error-surface rounded-[1.4rem] px-5 py-4">
              <p className="premium-kicker text-[var(--tone-error-fg)]">Missing statutory profiles</p>
              <p className="tone-error-copy mt-2 text-sm leading-6">
                {dashboardAlerts.missingStatutory} active {organizationSettings.employeePlural.toLowerCase()} need statutory profile assignments.
              </p>
            </div>
          ) : null}
          {dashboardAlerts.incompleteStatutory > 0 ? (
            <div className="surface-card tone-warning-surface rounded-[1.4rem] px-5 py-4">
              <p className="premium-kicker text-[var(--tone-warning-fg)]">Incomplete statutory setup</p>
              <p className="tone-warning-copy mt-2 text-sm leading-6">
                {dashboardAlerts.incompleteStatutory} assigned statutory profiles are missing required employee data.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}

      {personalSettings.showDashboardStats ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard 
            label={`Active ${organizationSettings.employeePlural}`} 
            value={stats.activeEmployees.toString()} 
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>}
            trend="Organization wide"
          />
          <StatCard 
            label="Total Net Pay" 
            value={formatMoney(stats.totalNetPay, organizationSettings)}
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>}
            trend="All recorded entries"
            highlight
          />
          <StatCard 
            label={organizationSettings.payrollPlural} 
            value={stats.totalRuns.toString()} 
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/></svg>}
            trend={`${stats.pendingRuns} pending review`}
          />
          <StatCard 
            label="Next Pay Day" 
            value={nextPayDay}
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>}
            trend="Scheduled"
          />
        </div>
      ) : null}

      <div className={`grid grid-cols-1 gap-8 ${personalSettings.showShortcuts && personalSettings.showRecentRuns ? "lg:grid-cols-2" : ""}`}>
        {personalSettings.showRecentRuns ? (
          <div className="surface-card flex flex-col rounded-[1.35rem] p-4 sm:rounded-[1.6rem] sm:p-6">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="premium-kicker">Live queue</p>
                <h2 className="mt-2 text-xl font-semibold tracking-[-0.04em]">Recent {organizationSettings.payrollPlural}</h2>
              </div>
              <Link href="/payroll-runs" className="text-xs font-semibold text-primary transition-colors hover:text-foreground">View All</Link>
            </div>
            <div className="space-y-4 flex-1">
              {recentRuns.length > 0 ? (
                recentRuns.map((run) => (
                  <Link 
                    key={run.id} 
                    href={`/payroll-runs/${run.id}`}
                    className="interactive-row group flex flex-col gap-3 rounded-[1.2rem] border border-border/70 bg-background/45 px-4 py-4 transition-all sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex flex-col">
                      <span className="font-semibold tracking-[-0.02em]">{formatDate(run.periodEnd, organizationSettings)} pay period</span>
                      <span className="premium-kicker mt-2">{run.status}</span>
                    </div>
                    <svg className="text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                  </Link>
                ))
              ) : (
                <div className="surface-shell flex flex-1 items-center justify-center rounded-[1.25rem] border border-dashed py-12">
                  <p className="text-sm text-muted-foreground">No payroll runs found.</p>
                </div>
              )}
            </div>
          </div>
        ) : null}

        {personalSettings.showShortcuts ? (
          <div className="grid grid-cols-1 gap-4">
            <ShortcutCard 
              title={`Manage ${organizationSettings.employeePlural}`} 
              description={`View directory, update profiles, and adjust ${organizationSettings.employeePlural.toLowerCase()} compensation.`}
              href="/employees"
              icon={<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>}
            />
            <ShortcutCard 
              title={`New ${organizationSettings.payrollSingular}`} 
              description="Initiate a new pay cycle and generate employee entries." 
              href="/payroll-runs"
              icon={<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>}
              primary
            />
            <ShortcutCard 
              title="Statutory Profiles" 
              description="Design reusable statutory rule templates and assign them to employees without country-specific hardcoding." 
              href="/statutory-profiles"
              icon={<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16v16H4z"/><path d="M9 4v16"/><path d="M15 9H9"/><path d="M15 15H9"/><path d="M20 9h-5"/><path d="M20 15h-5"/></svg>}
            />
            <ShortcutCard 
              title="System Settings" 
              description="Control branding, regional rules, payroll defaults, workflow behavior, and your workspace preferences." 
              href="/settings"
              icon={<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.1a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, trend, highlight = false }: { label: string; value: string; icon: React.ReactNode; trend: string; highlight?: boolean }) {
  return (
    <div className={`interactive-tile ${highlight ? "surface-elevated" : "surface-card"} rounded-[1.3rem] p-4 sm:rounded-[1.45rem] sm:p-5 ${highlight ? "ring-1 ring-primary/15" : ""}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="premium-kicker">{label}</span>
        <div className={`rounded-[1rem] border px-2.5 py-2 ${highlight ? "border-primary/20 bg-primary/12 text-primary shadow-[0_0_0_1px_var(--glow-soft)]" : "border-border/70 bg-background/50 text-muted-foreground"}`}>
          {icon}
        </div>
      </div>
      <div className="flex flex-col">
        <span className="metric-value text-[1.7rem] font-semibold tracking-[-0.06em] sm:text-[2rem]">{value}</span>
        <span className="mt-2 text-[11px] leading-5 text-muted-foreground">{trend}</span>
      </div>
    </div>
  );
}

function ShortcutCard({ title, description, href, icon, primary = false }: { title: string; description: string; href: string; icon: React.ReactNode; primary?: boolean }) {
  return (
    <Link 
      href={href}
      className={`interactive-tile group relative flex flex-col items-start gap-4 overflow-hidden rounded-[1.35rem] border p-4 transition-all sm:flex-row sm:items-center sm:gap-6 sm:rounded-[1.55rem] sm:p-6 ${
        primary 
          ? "surface-elevated border-primary/20 text-foreground" 
          : "surface-card border-border/80"
      }`}
    >
      <div className={`rounded-[1rem] border p-3 transition-colors ${primary ? "border-primary/18 bg-primary/12 text-primary" : "border-border/70 bg-background/55 text-primary group-hover:border-primary/20 group-hover:bg-primary/10"}`}>
        {icon}
      </div>
      <div className="flex flex-1 flex-col min-w-0">
        <p className="premium-kicker">Shortcut</p>
        <h3 className="mt-2 text-lg font-semibold tracking-[-0.03em]">{title}</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      <svg className="self-end text-muted-foreground transition-transform duration-300 group-hover:translate-x-1 sm:self-auto" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
    </Link>
  );
}
