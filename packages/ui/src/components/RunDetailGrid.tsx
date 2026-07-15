"use client";

import {
  formatMoney,
  getEmployeeDisplayName,
  usePayrollStore,
  type PayrollEntry,
  type Employee,
} from "@demo-payroll/store";

interface RunDetailGridProps {
  entries: PayrollEntry[];
  employees: Record<string, Employee>;
  isLocked?: boolean;
}

export function RunDetailGrid({ entries, employees, isLocked }: RunDetailGridProps) {
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);
  const personalSettings = usePayrollStore((state) => state.personalSettings);
  const rowPadding = organizationSettings.tableDensity === "compact" ? "py-2.5" : "py-4";
  const headClass = personalSettings.stickyTableHeaders
    ? "table-head-row sticky top-0 z-10 backdrop-blur-xl"
    : "table-head-row";

  return (
    <div className="surface-card table-shell rounded-[1.5rem] overflow-hidden">
      <div className="md:hidden" data-testid="run-detail-mobile-list">
        {entries.length > 0 ? (
          <div className="space-y-3 p-3">
            {entries.map((entry) => {
              const employee = employees[entry.employeeId];
              return (
                <article
                  key={entry.id}
                  className="rounded-[1.2rem] border border-border/70 bg-background/40 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold tracking-[-0.02em] text-foreground">
                        {employee ? getEmployeeDisplayName(employee) : "Unknown Employee"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {employee ? `${employee.employeeNumber} · ${employee.role}` : "No role or employee number"}
                      </p>
                    </div>
                    <StatusBadge status={entry.status} />
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <MetricStack label="Gross Pay" value={formatMoney(entry.grossPay, organizationSettings)} />
                    <MetricStack
                      label="Employee Withholdings"
                      value={`-${formatMoney(entry.totalDeductions, organizationSettings)}`}
                      tone="text-red-400"
                    />
                    <MetricStack
                      label="Employer Cost"
                      value={
                        entry.totalEmployerStatutoryContributions > 0
                          ? formatMoney(entry.totalEmployerStatutoryContributions, organizationSettings)
                          : "—"
                      }
                      tone="text-emerald-400"
                    />
                    <MetricStack
                      label="Net Pay"
                      value={formatMoney(entry.netPay, organizationSettings)}
                      tone="text-emerald-400"
                    />
                  </div>

                  {entry.deductionBreakdown.length > 0 ? (
                    <div className="mt-4 space-y-2">
                      {entry.deductionBreakdown.map((lineItem) => (
                        <div
                          key={lineItem.id}
                          className="rounded-[1rem] border border-border/60 bg-background/35 px-3 py-3 text-xs text-muted-foreground"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-foreground">{lineItem.name}</span>
                            <span className={lineItem.payer === "employee" ? "text-red-400" : "text-emerald-400"}>
                              {lineItem.payer === "employee" ? "-" : "+"}
                              {formatMoney(lineItem.amount, organizationSettings)}
                            </span>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                              lineItem.classification === "voluntary"
                                ? "border-sky-500/20 bg-sky-500/10 text-sky-400"
                                : "tone-primary-surface"
                            }`}>
                              {lineItem.classification === "voluntary" ? "Voluntary" : "Statutory"}
                            </span>
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                              lineItem.payer === "employee"
                                ? "border-red-500/20 bg-red-500/10 text-red-300"
                                : "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                            }`}>
                              {lineItem.payer === "employee" ? "Employee Share" : "Employer Share"}
                            </span>
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                              lineItem.sourceType === "recurring"
                                ? "border-sky-500/20 bg-sky-500/10 text-sky-400"
                                : lineItem.sourceType === "one-time"
                                  ? "border-amber-500/20 bg-amber-500/10 text-amber-400"
                                  : "tone-primary-surface"
                            }`}>
                              {lineItem.sourceType === "recurring"
                                ? "Recurring"
                                : lineItem.sourceType === "one-time"
                                  ? "One-time"
                                  : "Statutory Profile"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="px-4 py-12 text-center text-muted-foreground">
            No entries generated yet. Click &quot;Compute Run&quot; to start.
          </div>
        )}
      </div>
      <div className="hidden overflow-x-auto md:block" data-testid="run-detail-table">
        <table className="data-table w-full text-left text-sm border-collapse">
          <thead>
            <tr className={headClass}>
              <th className="table-heading px-4 py-3">Employee</th>
              <th className="table-heading px-4 py-3">Gross Pay</th>
              <th className="table-heading px-4 py-3">Employee Withholdings</th>
              <th className="table-heading px-4 py-3">Employer Cost</th>
              <th className="table-heading px-4 py-3 text-right">Net Pay</th>
              <th className="table-heading px-4 py-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {entries.length > 0 ? (
              entries.map((entry) => {
                const employee = employees[entry.employeeId];
                return (
                  <tr key={entry.id} className="interactive-row">
                    <td className={`px-4 ${rowPadding}`}>
                      <div className="flex flex-col">
                        <span className="flex items-center gap-2 font-medium text-foreground">
                          <a
                            href={`/employees/${entry.employeeId}`}
                            className="transition-colors hover:text-primary hover:underline underline-offset-4 decoration-primary/30"
                          >
                            {employee ? getEmployeeDisplayName(employee) : "Unknown Employee"}
                          </a>
                          {isLocked && organizationSettings.showLockBadges && (
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-500/70" aria-hidden="true">
                              <title>Record Locked</title>
                              <rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                            </svg>
                          )}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {employee ? `${employee.employeeNumber} · ${employee.role}` : "No role or employee number"}
                        </span>
                      </div>
                    </td>
                    <td className={`numeric-cell px-4 ${rowPadding} font-medium`}>
                      {formatMoney(entry.grossPay, organizationSettings)}
                    </td>
                    <td className={`numeric-cell px-4 ${rowPadding} text-red-500 font-medium`}>
                      <div className="flex flex-col gap-2">
                        <span>-{formatMoney(entry.totalDeductions, organizationSettings)}</span>
                        {entry.deductionBreakdown.length > 0 && (
                          <div className="space-y-1 text-xs font-normal">
                            {entry.deductionBreakdown.map((lineItem) => (
                              <div key={lineItem.id} className="flex flex-wrap items-center gap-2 text-muted-foreground">
                                <span>{lineItem.name}</span>
                                <span className={lineItem.payer === "employee" ? "text-red-400" : "text-emerald-400"}>
                                  {lineItem.payer === "employee" ? "-" : "+"}
                                  {formatMoney(lineItem.amount, organizationSettings)}
                                </span>
                                <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                  lineItem.classification === "voluntary"
                                    ? "border-sky-500/20 bg-sky-500/10 text-sky-400"
                                    : "tone-primary-surface"
                                }`}>
                                  {lineItem.classification === "voluntary" ? "Voluntary" : "Statutory"}
                                </span>
                                <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                  lineItem.payer === "employee"
                                    ? "border-red-500/20 bg-red-500/10 text-red-300"
                                    : "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                                }`}>
                                  {lineItem.payer === "employee" ? "Employee Share" : "Employer Share"}
                                </span>
                                <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                  lineItem.sourceType === "recurring"
                                    ? "border-sky-500/20 bg-sky-500/10 text-sky-400"
                                    : lineItem.sourceType === "one-time"
                                      ? "border-amber-500/20 bg-amber-500/10 text-amber-400"
                                      : "tone-primary-surface"
                                }`}>
                                  {lineItem.sourceType === "recurring"
                                    ? "Recurring"
                                    : lineItem.sourceType === "one-time"
                                      ? "One-time"
                                      : "Statutory Profile"}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className={`numeric-cell px-4 ${rowPadding} font-medium text-emerald-400`}>
                      {entry.totalEmployerStatutoryContributions > 0
                        ? formatMoney(entry.totalEmployerStatutoryContributions, organizationSettings)
                        : "—"}
                    </td>
                    <td className={`numeric-cell px-4 ${rowPadding} text-right`}>
                      <span className="inline-flex items-center justify-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 font-semibold text-emerald-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                        {formatMoney(entry.netPay, organizationSettings)}
                      </span>
                    </td>
                    <td className={`px-4 ${rowPadding} text-right`}>
                      <StatusBadge status={entry.status} />
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                  No entries generated yet. Click &quot;Compute Run&quot; to start.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MetricStack({
  label,
  value,
  tone = "text-foreground",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="rounded-[0.95rem] border border-border/60 bg-background/30 px-3 py-3">
      <p className="premium-kicker">{label}</p>
      <p className={`mt-2 text-sm font-semibold tracking-[-0.02em] ${tone}`}>{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: PayrollEntry['status'] }) {
  const tone: Record<PayrollEntry['status'], string> = {
    draft: "status-chip--draft",
    review: "status-chip--review",
    approved: "status-chip--approved",
    completed: "status-chip--completed",
  };

  return (
    <span className={`status-chip ${tone[status]}`}>
      <span className="status-chip__dot" />
      {status}
    </span>
  );
}
