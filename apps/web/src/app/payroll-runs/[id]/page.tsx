"use client";

import { usePayrollStore } from "@demo-payroll/store";
import { getEmployeeDisplayName, getEmployeeStatutoryAssignmentContext } from "@demo-payroll/store";
import {
  AlertsPanel,
  ApprovalBar,
  AuditFeed,
  RunDetailGrid,
  RunDetailHeader,
  SummaryTally,
} from "@demo-payroll/ui";
import { detectAlerts } from "@demo-payroll/core";
import { orderAlertsBySeverity } from "@demo-payroll/store";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { seedDemoData } from "@/lib/demo-seed";
import { resolveReadOnlyWorkspaceMessage } from "@/lib/workspace-surface";

export default function RunDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();
  
  const store = usePayrollStore();
  const { 
    payrollRuns, 
    payrollEntries, 
    employees,
    compProfiles,
    statutoryProfileTemplates,
    employeeStatutoryAssignments,
    generatePayrollEntries,
    flushPendingPersistence,
    updateRunStatus,
    organizationSettings,
    personalSettings,
    appDataHydrated,
    runtimeCapabilities,
  } = store;
  const isReadOnly = !runtimeCapabilities.canMutateData;
  const readOnlyReason = resolveReadOnlyWorkspaceMessage(runtimeCapabilities);
  const [isPersistingAction, setIsPersistingAction] = useState(false);

  const run = payrollRuns[id];
  const entries = Object.values(payrollEntries).filter(e => e.payrollRunId === id);

  useEffect(() => {
    if (appDataHydrated) {
      seedDemoData(store);
    }
  }, [appDataHydrated, store]);

  const alerts = useMemo(() => {
    if (!run) return [];
    
    // Map entries to the Record format expected by detectAlerts
    const entriesMap: Record<string, { id: string; employeeId: string; netPay: number }> = {};
    entries.forEach(e => {
      entriesMap[e.id] = { id: e.id, employeeId: e.employeeId, netPay: e.netPay };
    });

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
    const statutoryProfiles = Object.fromEntries(
      Object.values(employees).map((employee) => {
        const context = getEmployeeStatutoryAssignmentContext(
          employee,
          statutoryProfileTemplates,
          employeeStatutoryAssignments,
          run.periodStart,
          run.periodEnd
        );
        return [
          employee.id,
          {
            assignedProfileName: context.template?.name ?? null,
            missingRequiredFields: context.missingRequiredFields.map(String),
          },
        ];
      })
    );

    return detectAlerts({
      employees: alertEmployees,
      compProfiles,
      payrollEntries: entriesMap,
      statutoryProfiles,
      policy: {
        enableMissingCompAlerts: organizationSettings.enableMissingCompAlerts,
        enableUnusualVarianceAlerts: organizationSettings.enableUnusualVarianceAlerts,
        enableMissingStatutoryAlerts: organizationSettings.enableMissingStatutoryAlerts,
        enableIncompleteStatutoryAlerts: organizationSettings.enableIncompleteStatutoryAlerts,
        varianceThreshold: organizationSettings.varianceThreshold,
        missingCompSeverity: organizationSettings.missingCompSeverity,
        unusualVarianceSeverity: organizationSettings.unusualVarianceSeverity,
        statutoryAlertSeverity: organizationSettings.statutoryAlertSeverity,
      },
    });
  }, [
    compProfiles,
    employeeStatutoryAssignments,
    employees,
    entries,
    organizationSettings,
    run,
    statutoryProfileTemplates,
  ]);

  const orderedAlerts = useMemo(() => {
    return orderAlertsBySeverity(alerts, organizationSettings.criticalAlertsFirst);
  }, [alerts, organizationSettings.criticalAlertsFirst]);

  const [alertsCollapsed, setAlertsCollapsed] = useState(() => personalSettings.defaultAlertsCollapsed);
  const [auditCollapsed, setAuditCollapsed] = useState(() => personalSettings.defaultAuditCollapsed);
  const runPersistedLifecycleAction = async (mutation: () => void) => {
    if (isPersistingAction) {
      return;
    }

    setIsPersistingAction(true);
    try {
      mutation();
      await flushPendingPersistence();
    } finally {
      setIsPersistingAction(false);
    }
  };

  // Redirect if not found after store has data
  useEffect(() => {
    const storeHasData = Object.keys(payrollRuns).length > 0;
    if (storeHasData && !run) {
      router.push("/payroll-runs");
    }
  }, [run, payrollRuns, router]);

  if (!appDataHydrated || !run) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-semibold">Loading Run Details...</h2>
          <p className="text-muted-foreground text-sm">Please wait while we prepare the environment.</p>
        </div>
      </div>
    );
  }

  const handleCompute = async () => {
    if (entries.length > 0 && organizationSettings.draftRecomputePolicy === "manual") {
      return;
    }

    if (organizationSettings.confirmCompute && !window.confirm("Compute payroll results for this run?")) {
      return;
    }

    await runPersistedLifecycleAction(() => generatePayrollEntries(run.id, "admin-user"));
  };

  const handleSubmit = async () => {
    if (organizationSettings.requireEntriesBeforeSubmit && entries.length === 0) {
      return;
    }

    if (organizationSettings.confirmSubmit && !window.confirm("Submit this run for review and lock edits?")) {
      return;
    }

    await runPersistedLifecycleAction(() => updateRunStatus(run.id, "review", "admin-user"));
  };

  const handleApprove = async () => {
    if (organizationSettings.confirmApprove && !window.confirm("Approve and lock this payroll run?")) {
      return;
    }

    await runPersistedLifecycleAction(() => {
      updateRunStatus(run.id, "approved", "admin-user");
      if (organizationSettings.autoCompleteOnApprove) {
        updateRunStatus(run.id, "completed", "admin-user");
      }
    });
  };

  const handleComplete = async () => {
    if (organizationSettings.confirmComplete && !window.confirm("Mark this payroll run as completed?")) {
      return;
    }

    await runPersistedLifecycleAction(() => updateRunStatus(run.id, "completed", "admin-user"));
  };

  const isLocked = run.status !== "draft";
  const canCompute =
    !isReadOnly &&
    !isPersistingAction &&
    run.status === "draft" &&
    (entries.length === 0 || organizationSettings.draftRecomputePolicy === "replace");
  const canSubmit =
    !isReadOnly &&
    !isPersistingAction &&
    run.status === "draft" &&
    (!organizationSettings.requireEntriesBeforeSubmit || entries.length > 0);
  const canApprove = !isReadOnly && !isPersistingAction && run.status === "review";
  const canComplete = !isReadOnly && !isPersistingAction && run.status === "approved";
  const sidePanels = [
    organizationSettings.sidePanelOrder === "alerts-first"
      ? { key: "alerts", enabled: organizationSettings.showAlertsPanel && organizationSettings.showRunDetailAlerts }
      : { key: "audit", enabled: organizationSettings.showAuditPanel },
    organizationSettings.sidePanelOrder === "alerts-first"
      ? { key: "audit", enabled: organizationSettings.showAuditPanel }
      : { key: "alerts", enabled: organizationSettings.showAlertsPanel && organizationSettings.showRunDetailAlerts },
  ].filter((panel) => panel.enabled);
  const helperText = isReadOnly
    ? readOnlyReason ?? undefined
    : isPersistingAction
      ? "Saving this payroll update to your workspace before continuing."
    : run.status !== "draft"
      ? undefined
      : entries.length > 0 && organizationSettings.draftRecomputePolicy === "manual"
        ? "Draft recompute policy is manual, so existing entries must be cleared by changing policy before recomputing."
        : !canSubmit && organizationSettings.requireEntriesBeforeSubmit
          ? "Generate entries before submitting this run for review."
          : undefined;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <RunDetailHeader
        run={run}
        onBack={() => router.push("/payroll-runs")}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="lg:col-span-3 space-y-6">
          <SummaryTally
            entries={entries}
          />

          <ApprovalBar
            run={run}
            onCompute={handleCompute}
            onSubmit={handleSubmit}
            onApprove={handleApprove}
            onComplete={handleComplete}
            canCompute={canCompute}
            canSubmit={canSubmit}
            canApprove={canApprove}
            canComplete={canComplete}
            sticky={organizationSettings.stickyApprovalBar}
            helperText={helperText}
          />

          <RunDetailGrid
            entries={entries}
            employees={employees}
            isLocked={isLocked}
          />
        </div>

        <div className="space-y-6">
          {sidePanels.map((panel) =>
            panel.key === "alerts" ? (
              <details
                key="alerts"
                open={!alertsCollapsed}
                onToggle={(event) => setAlertsCollapsed(!(event.currentTarget as HTMLDetailsElement).open)}
                className="details-panel rounded-[1.35rem]"
              >
                <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold tracking-[-0.02em]">
                  Run Alerts
                </summary>
                <div className="px-4 pb-4">
                  <AlertsPanel alerts={orderedAlerts} />
                </div>
              </details>
            ) : (
              <details
                key="audit"
                open={!auditCollapsed}
                onToggle={(event) => setAuditCollapsed(!(event.currentTarget as HTMLDetailsElement).open)}
                className="details-panel rounded-[1.35rem]"
              >
                <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold tracking-[-0.02em]">
                  Audit Trail
                </summary>
                <div className="px-4 pb-4">
                  <AuditFeed
                    logs={store.auditLogs.filter(
                      (log) => log.entityId === id && log.entityType === "payroll-run"
                    )}
                  />
                </div>
              </details>
            )
          )}
        </div>
      </div>
    </div>
  );
}
