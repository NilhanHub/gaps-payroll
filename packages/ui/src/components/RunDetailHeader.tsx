"use client";

import { formatPeriod, usePayrollStore, type PayrollRun } from "@demo-payroll/store";
import { Button } from "./Button";

interface RunDetailHeaderProps {
  run: PayrollRun;
  onBack: () => void;
}

export function RunDetailHeader({ run, onBack }: RunDetailHeaderProps) {
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);

  return (
    <div className="surface-shell mb-2 flex flex-col gap-4 rounded-[1.7rem] px-5 py-5 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={onBack} className="h-auto p-2" aria-label="Back to List">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <title>Back</title>
            <path d="m15 18-6-6 6-6"/>
          </svg>
        </Button>
        <div>
          <p className="premium-kicker">Payroll detail</p>
          <div className="mt-2 flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-[-0.05em]">Run Details</h1>
            <StatusBadge status={run.status} />
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {formatPeriod(run.periodStart, run.periodEnd, organizationSettings)} (ID: {run.id.slice(0, 8)})
          </p>
        </div>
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
