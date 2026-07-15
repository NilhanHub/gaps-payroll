"use client";

import type { PayrollRun } from "@demo-payroll/store";
import { Button } from "./Button";

interface ApprovalBarProps {
  run: PayrollRun;
  onCompute?: () => void;
  onSubmit: () => void;
  onApprove: () => void;
  onComplete?: () => void;
  canCompute?: boolean;
  canSubmit?: boolean;
  canApprove?: boolean;
  canComplete?: boolean;
  helperText?: string;
  sticky?: boolean;
}

export function ApprovalBar({
  run,
  onCompute,
  onSubmit,
  onApprove,
  onComplete,
  canCompute = true,
  canSubmit = true,
  canApprove = true,
  canComplete = true,
  helperText,
  sticky = false,
}: ApprovalBarProps) {
  const isDraft = run.status === "draft";
  const isReview = run.status === "review";
  const isApproved = run.status === "approved";
  const isCompleted = run.status === "completed";
  const isLocked = !isDraft;

  return (
    <div className={`
      surface-elevated relative overflow-hidden rounded-[1.4rem] border p-4 transition-all duration-300 sm:rounded-[1.65rem] sm:p-6
      ${sticky ? "lg:sticky lg:top-4" : ""}
      ${isDraft ? "border-border/70" : ""}
      ${isReview ? "border-amber-500/18" : ""}
      ${isApproved ? "border-emerald-500/18" : ""}
      ${isCompleted ? "border-[color:color-mix(in_srgb,var(--accent-primary)_20%,transparent)]" : ""}
    `}>
      <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3">
            <span className={`status-chip ${isDraft ? "status-chip--draft" : isReview ? "status-chip--warning" : isApproved ? "status-chip--approved" : "status-chip--completed"}`}>
              <span className="status-chip__dot" />
              {run.status}
            </span>
            <h3 className="flex items-center gap-2 text-lg font-semibold tracking-[-0.03em]">
              {isLocked && (
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={isApproved ? "text-emerald-500" : isCompleted ? "text-[color:var(--accent-primary)]" : "text-amber-500"}>
                  <title>Locked</title>
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
              )}
              {isDraft ? "Payroll Run Initialization" : isReview ? "Review in Progress" : isApproved ? "Run Approved" : "Run Completed"}
            </h3>
          </div>
          <p className="max-w-xl text-sm leading-6 text-muted-foreground">
            {isDraft 
              ? "This run is currently in draft mode. You can compute results and make adjustments before submitting for final review."
              : isReview
                ? "This run has been submitted for review. Data is currently locked to prevent further modification during the approval process."
                : isApproved
                  ? "This payroll run has been finalized and approved. It is now locked and ready for disbursement."
                  : "This is a historical payroll run. All data is preserved and locked."
            }
          </p>
        </div>

        <div
          className="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center md:w-auto md:justify-end"
          data-testid="approval-bar-actions"
        >
          {isDraft && (
            <>
              {onCompute && (
                <Button variant="secondary" onClick={onCompute} className="h-11 w-full px-5 sm:w-auto sm:min-w-[10.75rem]" disabled={!canCompute}>
                  Compute Results
                </Button>
              )}
              <Button variant="primary" onClick={onSubmit} className="h-11 w-full px-5 sm:w-auto sm:min-w-[12rem]" disabled={!canSubmit}>
                Submit for Review
              </Button>
            </>
          )}
          {isReview && (
            <Button variant="primary" onClick={onApprove} className="h-11 w-full px-5 bg-emerald-600 font-bold text-white hover:bg-emerald-700 sm:w-auto sm:min-w-[11rem] border-none" disabled={!canApprove}>
              Approve & Lock
            </Button>
          )}
          {isApproved && onComplete && (
            <Button variant="primary" onClick={onComplete} className="approval-bar__complete-button h-11 w-full px-5 font-bold text-white sm:w-auto sm:min-w-[11rem] border-none" disabled={!canComplete}>
              Mark Completed
            </Button>
          )}
          {(isApproved || isCompleted) && (
            <div className="status-chip status-chip--approved">
              <span className="status-chip__dot" />
              {isApproved ? "Approved" : "Finalized"}
            </div>
          )}
        </div>
      </div>
      {helperText ? (
        <p className="relative z-10 mt-4 rounded-[1rem] border border-border/70 bg-background/38 px-4 py-3 text-xs leading-5 text-muted-foreground">{helperText}</p>
      ) : null}

      {/* Background patterns for a premium feel */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent opacity-70" />
      <div className="approval-bar__ambient-glow absolute right-0 top-0 -mr-12 -mt-12 h-48 w-48 rounded-full blur-3xl pointer-events-none" />
      {isReview && <div className="absolute right-0 top-0 -mr-12 -mt-12 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />}
      {isApproved && <div className="absolute right-0 top-0 -mr-12 -mt-12 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />}
    </div>
  );
}
