import { formatDate, formatTimestamp, usePayrollStore, type AuditEvent } from "@demo-payroll/store";

interface AuditFeedProps {
  logs: AuditEvent[];
  title?: string;
}

export function AuditFeed({ logs, title = "Activity History" }: AuditFeedProps) {
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);
  // Sort logs by timestamp descending (newest first)
  const sortedLogs = [...logs].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  // Group logs by date
  const groupedLogs: Record<string, AuditEvent[]> = {};
  for (const log of sortedLogs) {
    const date = formatDate(log.timestamp.slice(0, 10), organizationSettings);
    if (!groupedLogs[date]) {
      groupedLogs[date] = [];
    }
    groupedLogs[date].push(log);
  }

  const dateKeys = Object.keys(groupedLogs);

  if (logs.length === 0) {
    return (
      <div className="card audit-card">
        <div className="card-header">
          <h3 className="card-title text-sm">{title}</h3>
        </div>
        <div className="card-content py-8 text-center text-sm text-muted-foreground">
          No history yet. Start taking actions to see activity.
        </div>
      </div>
    );
  }

  return (
    <div className="card audit-card">
      <div className="card-header">
        <h3 className="card-title text-sm">{title}</h3>
      </div>
      <div className="card-content p-0">
        <div className="audit-timeline p-4">
          {dateKeys.map((date) => (
            <div key={date} className="audit-group mb-6 last:mb-0">
              <div className="audit-date-label premium-kicker mb-3">
                {date}
              </div>
              <div className="audit-items space-y-4">
                {groupedLogs[date].map((log) => (
                  <div key={log.id} className="audit-item relative flex gap-3 rounded-[1rem] border border-transparent bg-background/24 px-3 py-3 transition-colors hover:border-border/60 hover:bg-background/40">
                    <div className="audit-marker mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary shadow-[0_0_10px_var(--color-primary)]" />
                    <div className="audit-details">
                      <div className="audit-header flex justify-between gap-4 mb-1">
                        <span className="audit-action text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
                          {log.action.replace(/_/g, " ")}
                        </span>
                        <span className="audit-time text-[10px] text-muted-foreground whitespace-nowrap">
                          {formatTimestamp(log.timestamp, organizationSettings)}
                        </span>
                      </div>
                      <p className="audit-summary text-xs leading-relaxed text-muted-foreground">
                        {organizationSettings.auditSummaryStyle === "concise"
                          ? `${log.changeSummary.slice(0, 52)}${log.changeSummary.length > 52 ? "…" : ""}`
                          : log.changeSummary}
                      </p>
                      {organizationSettings.showAuditActorChip ? (
                        <div className="audit-actor mt-2 inline-flex items-center gap-2 rounded-full border border-primary/14 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary/85">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary-glow)]" />
                          {organizationSettings.auditActorLabel}: {log.userId}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
