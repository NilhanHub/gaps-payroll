"use client";

import { formatDate, formatPeriod, usePayrollStore, type PayrollRun } from "@demo-payroll/store";

interface RunListProps {
  runs: PayrollRun[];
  onRowClick: (id: string) => void;
}

export function RunList({ runs, onRowClick }: RunListProps) {
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);
  const personalSettings = usePayrollStore((state) => state.personalSettings);
  const sortedRuns = [...runs].sort((a, b) => 
    new Date(b.periodStart).getTime() - new Date(a.periodStart).getTime()
  );
  const rowPadding = organizationSettings.tableDensity === "compact" ? "py-2.5" : "py-3";
  const headClass = personalSettings.stickyTableHeaders
    ? "table-head-row sticky top-0 z-10 backdrop-blur-xl"
    : "table-head-row";

  return (
    <div className="surface-card table-shell rounded-[1.45rem] overflow-hidden">
      <div className="md:hidden" data-testid="run-mobile-list">
        {sortedRuns.length > 0 ? (
          <div className="space-y-3 p-3">
            {sortedRuns.map((run) => (
              <button
                key={run.id}
                type="button"
                onClick={() => onRowClick(run.id)}
                className="interactive-tile w-full rounded-[1.2rem] border border-border/70 bg-background/40 p-4 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold tracking-[-0.02em] text-foreground">
                      {formatPeriod(run.periodStart, run.periodEnd, organizationSettings)}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Created {formatDate(run.createdAt.slice(0, 10), organizationSettings)}
                    </p>
                    <p className="premium-kicker mt-2">ID: {run.id.slice(0, 8)}</p>
                  </div>
                  <StatusBadge status={run.status} />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="px-4 py-12 text-center text-muted-foreground">No payroll runs found.</div>
        )}
      </div>
      <div className="hidden overflow-x-auto md:block" data-testid="run-list-table">
        <table className="data-table w-full text-left text-sm border-collapse">
          <thead>
            <tr className={headClass}>
              <th className="table-heading px-4 py-3">Pay Period</th>
              <th className="table-heading px-4 py-3">Status</th>
              <th className="table-heading px-4 py-3">Created At</th>
              <th className="table-heading px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sortedRuns.length > 0 ? (
              sortedRuns.map((run) => (
                <tr
                  key={run.id} 
                  className="interactive-row group cursor-pointer"
                  onClick={() => onRowClick(run.id)}
                >
                  <td className={`px-4 ${rowPadding}`}>
                    <div className="flex flex-col">
                      <span className="font-semibold tracking-[-0.02em] text-foreground transition-colors group-hover:text-primary">
                        {formatPeriod(run.periodStart, run.periodEnd, organizationSettings)}
                      </span>
                      <span className="premium-kicker mt-2">ID: {run.id.slice(0, 8)}</span>
                    </div>
                  </td>
                  <td className={`px-4 ${rowPadding}`}>
                    <StatusBadge status={run.status} />
                  </td>
                  <td className={`px-4 ${rowPadding} numeric-cell`}>
                    <span className="text-muted-foreground">
                      {formatDate(run.createdAt.slice(0, 10), organizationSettings)}
                    </span>
                  </td>
                  <td className={`px-4 ${rowPadding} text-right`}>
                    <button 
                      type="button"
                      className="rounded-full p-2 text-muted-foreground transition-all group-hover:bg-background/60 group-hover:text-primary"
                      aria-label="View Details"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
                      </svg>
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-muted-foreground">
                  No payroll runs found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: PayrollRun['status'] }) {
  const tone: Record<PayrollRun['status'], string> = {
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
