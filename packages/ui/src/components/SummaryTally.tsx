"use client";

import { formatMoney, usePayrollStore, type PayrollEntry } from "@demo-payroll/store";

interface SummaryTallyProps {
  entries: PayrollEntry[];
  isLoading?: boolean;
}

export function SummaryTally({ entries, isLoading = false }: SummaryTallyProps) {
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);
  const totals = entries.reduce(
    (acc, entry) => {
      acc.gross += entry.grossPay;
      acc.voluntary += entry.totalVoluntaryDeductions;
      acc.statutory += entry.totalEmployeeStatutoryDeductions;
      acc.employer += entry.totalEmployerStatutoryContributions;
      acc.net += entry.netPay;
      return acc;
    },
    { gross: 0, voluntary: 0, statutory: 0, employer: 0, net: 0 }
  );

  if (isLoading) {
    return (
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="surface-card animate-pulse rounded-[1.35rem] p-4 h-28" />
        ))}
      </div>
    );
  }

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <MetricCard
        title="Total Gross"
        note={`${entries.length} ${organizationSettings.employeePlural.toLowerCase()}`}
        value={formatMoney(totals.gross, organizationSettings)}
      />
      <MetricCard
        title="Voluntary Deductions"
        note="Employer-managed recurring and one-time deductions"
        value={`-${formatMoney(totals.voluntary, organizationSettings)}`}
        tone="warning"
      />
      <MetricCard
        title="Statutory Deductions"
        note="Employee-side statutory withholdings"
        value={`-${formatMoney(totals.statutory, organizationSettings)}`}
        tone="warning"
      />
      <MetricCard
        title="Estimated Net"
        note={`Employer statutory cost ${formatMoney(totals.employer, organizationSettings)}`}
        value={formatMoney(totals.net, organizationSettings)}
        tone="success"
        highlight
      />
    </div>
  );
}

function MetricCard({
  title,
  note,
  value,
  tone = "default",
  highlight = false,
}: {
  title: string;
  note: string;
  value: string;
  tone?: "default" | "warning" | "success";
  highlight?: boolean;
}) {
  const toneClass =
    tone === "warning"
      ? "text-amber-400"
      : tone === "success"
        ? "text-emerald-400"
        : "text-foreground";

  return (
    <div className={`${highlight ? "surface-elevated" : "surface-card"} rounded-[1.25rem] p-4 sm:rounded-[1.4rem] sm:p-5`}>
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="premium-kicker">{title}</span>
          {highlight ? <span className="status-chip status-chip--approved"><span className="status-chip__dot" />Ready</span> : null}
        </div>
        <p className={`metric-value text-[1.65rem] font-semibold tracking-[-0.06em] sm:text-[2rem] ${toneClass}`}>{value}</p>
        <p className="text-[11px] leading-5 text-muted-foreground">{note}</p>
      </div>
    </div>
  );
}
