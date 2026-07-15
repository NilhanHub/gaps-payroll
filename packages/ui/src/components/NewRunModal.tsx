"use client";

import { type FormEvent, useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./Button";
import { DateField } from "./DateField";
import { usePayrollStore } from "@demo-payroll/store";

interface NewRunModalProps {
  onGenerate: (periodStart: string, periodEnd: string) => Promise<void> | void;
  trigger: React.ReactNode;
  disabled?: boolean;
}

export function NewRunModal({ onGenerate, trigger, disabled = false }: NewRunModalProps) {
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);

  useEffect(() => {
    if (!open) {
      setIsSaving(false);
      return;
    }

    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), organizationSettings.periodAnchorDay, 12));
    if (organizationSettings.newRunCadence === "biweekly") {
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 13);
      setPeriodStart(start.toISOString().slice(0, 10));
      setPeriodEnd(end.toISOString().slice(0, 10));
      return;
    }

    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0, 12));
    setPeriodStart(start.toISOString().slice(0, 10));
    setPeriodEnd(end.toISOString().slice(0, 10));
  }, [open, organizationSettings.newRunCadence, organizationSettings.periodAnchorDay]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!periodStart || !periodEnd || disabled || isSaving) return;
    setIsSaving(true);
    try {
      await onGenerate(periodStart, periodEnd);
      setOpen(false);
      setPeriodStart("");
      setPeriodEnd("");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={disabled || isSaving ? undefined : setOpen}>
      <Dialog.Trigger asChild>
        {trigger}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content className="modal-content">
          <div className="modal-header">
            <Dialog.Title className="modal-title">
              Create New {organizationSettings.payrollSingular}
            </Dialog.Title>
            <Dialog.Description className="modal-description">
              Define the pay period and defaults for this new payroll generation gateway.
            </Dialog.Description>
          </div>
          <form onSubmit={handleSubmit} className="modal-form">
            <div className="modal-grid">
              <DateField
                id="periodStart"
                label="Period Start"
                value={periodStart}
                onChange={setPeriodStart}
                max={periodEnd || undefined}
                required
              />
              <DateField
                id="periodEnd"
                label="Period End"
                value={periodEnd}
                onChange={setPeriodEnd}
                min={periodStart || undefined}
                required
              />
            </div>
            <div className="modal-footer">
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" disabled={isSaving}>Cancel</Button>
              </Dialog.Close>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving..." : "Generate Run"}
              </Button>
            </div>
          </form>
          <Dialog.Close asChild>
            <button 
              type="button"
              className="modal-close"
              aria-label="Close"
            >
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                 <title>Close Dialog</title>
                 <line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>
               </svg>
               <span className="sr-only">Close</span>
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
