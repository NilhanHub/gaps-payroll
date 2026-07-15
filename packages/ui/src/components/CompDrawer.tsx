"use client";

import * as Dialog from '@radix-ui/react-dialog';
import type React from 'react';
import { useEffect, useState } from 'react';
import { Button } from './Button';
import { usePayrollStore } from '@demo-payroll/store';

export interface CompProfile {
  employeeId: string;
  baseSalary: number;
  payFrequency: 'monthly' | 'biweekly';
  currency: string;
}

export interface CompDrawerProps {
  compProfile: CompProfile | null;
  onSave: (employeeId: string, updates: Partial<CompProfile>) => Promise<void> | void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readOnly?: boolean;
  readOnlyReason?: string | null;
}

export const CompDrawer = ({
  compProfile,
  onSave,
  open,
  onOpenChange,
  readOnly = false,
  readOnlyReason = null,
}: CompDrawerProps) => {
  const organizationSettings = usePayrollStore((state) => state.organizationSettings);
  const effectiveCurrency = compProfile?.currency ?? organizationSettings.defaultCompCurrency;
  const visibleReadOnlyReason = readOnly ? readOnlyReason : null;
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    baseSalary: 0,
    payFrequency: 'monthly' as 'monthly' | 'biweekly',
  });

  useEffect(() => {
    if (!open) {
      setIsSaving(false);
    }
  }, [open]);

  useEffect(() => {
    if (compProfile) {
      setFormData({
        baseSalary: compProfile.baseSalary,
        payFrequency: compProfile.payFrequency,
      });
    }
  }, [compProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compProfile || readOnly || isSaving) {
      return;
    }

    setIsSaving(true);
    try {
      await onSave(compProfile.employeeId, formData);
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="sheet-overlay" />
        <Dialog.Content className="sheet-content">
          <div className="sheet-header">
            <Dialog.Title className="sheet-title">Edit Compensation</Dialog.Title>
            <Dialog.Description className="sheet-description">
              Update salary information and pay frequency.
            </Dialog.Description>
          </div>

          <form id="comp-form" className="form-container sheet-form" onSubmit={handleSubmit}>
            <fieldset
              disabled={readOnly || isSaving}
              className="sheet-body space-y-5 disabled:opacity-70"
              data-testid="sheet-scroll-body"
            >
            {visibleReadOnlyReason ? (
              <div className="tone-warning-surface rounded-[1rem] px-4 py-3 text-xs leading-5">
                {visibleReadOnlyReason}
              </div>
            ) : null}
            <div className="form-group">
              <label className="form-label" htmlFor="baseSalary">Base Salary ({effectiveCurrency})</label>
              <input
                id="baseSalary"
                type="number"
                className="form-input"
                value={formData.baseSalary}
                onChange={(e) => setFormData({ ...formData, baseSalary: Number(e.target.value) })}
                required
                min="0"
                step={organizationSettings.salaryInputStep}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="payFrequency">Pay Frequency</label>
              <select
                id="payFrequency"
                className="form-select"
                value={formData.payFrequency}
                onChange={(e) => setFormData({ ...formData, payFrequency: e.target.value as 'monthly' | 'biweekly' })}
              >
                <option value="monthly">Monthly</option>
                <option value="biweekly">Bi-weekly</option>
              </select>
            </div>

            </fieldset>

            <div className="sheet-footer">
              <Dialog.Close asChild>
                <Button variant="ghost" type="button" disabled={isSaving}>Cancel</Button>
              </Dialog.Close>
              <Button type="submit" disabled={readOnly || isSaving}>
                {isSaving ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>

          <Dialog.Close asChild>
            <button type="button" className="sheet-close" aria-label="Close">
              <div className="sheet-close-btn">&times;</div>
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
