"use client";

import type { DetectedAlert } from "@demo-payroll/core";

interface AlertsPanelProps {
  alerts: DetectedAlert[];
}

export function AlertsPanel({ alerts }: AlertsPanelProps) {
  if (alerts.length === 0) {
    return (
      <div className="surface-card flex items-center gap-3 rounded-[1.2rem] border-[color:rgba(110,135,73,0.2)] bg-[rgba(110,135,73,0.1)] p-4">
        <div className="rounded-full bg-emerald-500 p-1.5 shadow-[0_0_0_6px_rgba(16,185,129,0.08)]">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <title>Checkmark Icon</title>
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </div>
        <div>
          <h3 className="text-sm font-semibold tracking-[-0.02em] text-[var(--success)]">System Clear</h3>
          <p className="mt-1 text-xs leading-5 text-[color:color-mix(in_srgb,var(--success)_78%,transparent)]">No payroll anomalies or policy violations detected for this run.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {alerts.map((alert) => (
        <div 
          key={`${alert.type}-${alert.entityId}`}
          className={`surface-card flex items-start gap-3 rounded-[1.25rem] p-4 transition-all animate-in fade-in slide-in-from-top-2 duration-300 ${
            alert.severity === 'critical' ? 'tone-error-surface' : 'tone-warning-surface'
          }`}
        >
          <div className={`mt-0.5 rounded-full p-1.5 shrink-0 ${
            alert.severity === 'critical' ? 'bg-red-500' : 'bg-amber-500'
          }`}>
            {alert.severity === 'critical' ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <title>Critical Alert Icon</title>
                <line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                <circle cx="12" cy="12" r="10"/>
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <title>Warning Icon</title>
                <path d="m12 5 7 7-7 7"/><path d="M5 12h14"/>
              </svg>
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className={`text-sm font-semibold tracking-[-0.02em] ${
                alert.severity === 'critical' ? 'text-[var(--tone-error-fg)]' : 'text-[var(--tone-warning-fg)]'
              }`}>
                {alert.type.split('-').map((word: string) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
              </h3>
              <span className={`status-chip ${alert.severity === 'critical' ? 'status-chip--critical' : 'status-chip--warning'}`}>
                <span className="status-chip__dot" />
                {alert.severity}
              </span>
            </div>
            <p className={`text-xs mt-0.5 leading-relaxed ${
              alert.severity === 'critical' ? 'tone-error-copy' : 'tone-warning-copy'
            }`}>
              {alert.message}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
