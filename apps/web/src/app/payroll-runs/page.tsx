"use client";

import { getEmployeeStatutoryAssignmentContext, usePayrollStore } from "@demo-payroll/store";
import { RunList, NewRunModal, Button } from "@demo-payroll/ui";
import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { seedDemoData } from "@/lib/demo-seed";
import { resolveReadOnlyWorkspaceMessage } from "@/lib/workspace-surface";

export default function PayrollRunsPage() {
  const router = useRouter();
  const store = usePayrollStore();
  const { 
    payrollRuns, 
    employees,
    statutoryProfileTemplates,
    employeeStatutoryAssignments,
    createPayrollRun,
    flushPendingPersistence,
    generatePayrollEntries,
    organizationSettings,
    appDataHydrated,
    runtimeCapabilities,
  } = store;
  const isReadOnly = !runtimeCapabilities.canMutateData;
  const readOnlyReason = resolveReadOnlyWorkspaceMessage(runtimeCapabilities);

  const handleRowClick = (id: string) => {
    router.push(`/payroll-runs/${id}`);
  };

  // Simple seeding delegate
  useEffect(() => {
    if (appDataHydrated) {
      seedDemoData(store);
    }
  }, [appDataHydrated, store]);

  const statutoryReadinessCount = useMemo(
    () =>
      Object.values(employees).filter((employee) => {
        if (employee.status !== "active") {
          return false;
        }

        const context = getEmployeeStatutoryAssignmentContext(
          employee,
          statutoryProfileTemplates,
          employeeStatutoryAssignments,
          new Date().toISOString().slice(0, 10),
          new Date().toISOString().slice(0, 10)
        );

        return context.readiness !== "ready";
      }).length,
    [employeeStatutoryAssignments, employees, statutoryProfileTemplates]
  );

  if (!appDataHydrated) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-semibold">Loading Payroll Runs...</h2>
          <p className="text-muted-foreground text-sm">Restoring payroll runs and audit history.</p>
        </div>
      </div>
    );
  }

  const handleGenerateRun = async (start: string, end: string) => {
    const runId = createPayrollRun(start, end, "admin-user");
    if (!runId) {
      return;
    }

    if (organizationSettings.autoComputeAfterCreate) {
      generatePayrollEntries(runId, "admin-user");
    }

    await flushPendingPersistence();

    if (organizationSettings.autoOpenNewRunAfterCreate) {
      router.push(`/payroll-runs/${runId}`);
    }
  };

  return (
    <div className="space-y-7 animate-in fade-in duration-500">
      <div className="surface-shell flex flex-col gap-4 rounded-[1.4rem] px-4 py-5 md:flex-row md:items-center md:justify-between md:rounded-[1.8rem] md:px-6 md:py-6">
        <div>
          <p className="premium-kicker">Payroll command center</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.05em]">{organizationSettings.payrollPlural}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Manage your organization&apos;s pay periods and generation gateways.
          </p>
        </div>
        <div className="flex w-full flex-col items-stretch gap-3 md:w-auto md:flex-row md:items-center">
          {isReadOnly ? (
            <span className="tone-warning-surface rounded-[1rem] px-4 py-3 text-xs leading-5">
              {readOnlyReason}
            </span>
          ) : null}
          {statutoryReadinessCount > 0 ? (
            <span className="tone-warning-surface rounded-[1rem] px-4 py-3 text-xs leading-5">
              {statutoryReadinessCount} active {organizationSettings.employeePlural.toLowerCase()} still need statutory setup.
            </span>
          ) : null}
          <NewRunModal 
            onGenerate={handleGenerateRun}
            disabled={isReadOnly}
            trigger={
              <Button className="w-full md:w-auto md:min-w-[11rem]" disabled={isReadOnly}>
                New Payroll Run
              </Button>
            }
          />
        </div>
      </div>

      <RunList runs={Object.values(payrollRuns)} onRowClick={handleRowClick} />
    </div>
  );
}
