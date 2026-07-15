"use client";

import type React from 'react';
import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import type { Deduction } from '@demo-payroll/store';
import { Button } from './Button';

type DeductionDraft = Pick<Deduction, 'name' | 'amount' | 'type' | 'frequency'>;

interface DeductionsEditorProps {
  employeeId: string;
  deductions: Deduction[];
  onAdd: (deduction: DeductionDraft) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  readOnly?: boolean;
  readOnlyReason?: string | null;
}

export const DeductionsEditor: React.FC<DeductionsEditorProps> = ({
  deductions,
  onAdd,
  onDelete,
  readOnly = false,
  readOnlyReason = null,
}) => {
  const visibleReadOnlyReason = readOnly ? readOnlyReason : null;
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState<number>(0);
  const [newType, setNewType] = useState<'fixed' | 'percentage'>('fixed');
  const [newFrequency, setNewFrequency] = useState<'recurring' | 'one-time'>('recurring');

  const recurringDeductions = deductions.filter((deduction) => deduction.frequency === 'recurring');
  const queuedOneTimeDeductions = deductions.filter(
    (deduction) => deduction.frequency === 'one-time' && deduction.status !== 'applied'
  );
  const appliedOneTimeDeductions = deductions
    .filter((deduction) => deduction.frequency === 'one-time' && deduction.status === 'applied')
    .sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || ''));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || readOnly || isSaving) return;
    setIsSaving(true);
    try {
      await onAdd({
        name: newName,
        amount: newAmount,
        type: newType,
        frequency: newFrequency,
      });
      setNewName('');
      setNewAmount(0);
      setNewType('fixed');
      setNewFrequency('recurring');
      setIsAdding(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="deductions-stack">
      <DeductionSection
        title="Voluntary Recurring Deductions"
        subtitle="Employer-managed deductions that always apply until you remove them."
        accent="default"
        action={(
          <div className="deduction-section-actions">
            <CountPill value={recurringDeductions.length} />
            <Button
              variant="ghost"
              onClick={() => setIsAdding(true)}
              className="deduction-action-button"
              disabled={readOnly || isSaving}
            >
              Add New
            </Button>
          </div>
        )}
      >
        {visibleReadOnlyReason ? (
          <div className="tone-warning-surface rounded-[1rem] px-4 py-3 text-xs leading-5">
            {visibleReadOnlyReason}
          </div>
        ) : null}
        {recurringDeductions.length > 0 ? (
          recurringDeductions.map((deduction) => (
            <DeductionItem
              key={deduction.id}
              deduction={deduction}
              amountLabel={formatAmount(deduction)}
              chips={[formatTypeLabel(deduction.type), 'Recurring']}
              statusLabel="Recurring"
              statusTone="default"
              onDelete={
                readOnly
                  ? undefined
                  : async () => {
                      setIsSaving(true);
                      try {
                        await onDelete(deduction.id);
                      } finally {
                        setIsSaving(false);
                      }
                    }
              }
              deleteLabel="Remove recurring deduction"
            />
          ))
        ) : (
          <EmptyStateCard
            title="No voluntary recurring deductions configured"
            subtitle="Add health, transit, retirement, or other employer-managed payroll deductions here."
          />
        )}
      </DeductionSection>

      <DeductionSection
        title="Pending Next Run"
        subtitle="One-time deductions wait here until the next eligible payroll generation."
        accent="amber"
        action={<CountPill value={queuedOneTimeDeductions.length} tone="amber" />}
      >
        {queuedOneTimeDeductions.length > 0 ? (
          queuedOneTimeDeductions.map((deduction) => (
            <DeductionItem
              key={deduction.id}
              deduction={deduction}
              amountLabel={formatAmount(deduction)}
              chips={[formatTypeLabel(deduction.type), 'One-time', 'Next eligible run']}
              statusLabel="Pending"
              statusTone="amber"
              onDelete={
                readOnly
                  ? undefined
                  : async () => {
                      setIsSaving(true);
                      try {
                        await onDelete(deduction.id);
                      } finally {
                        setIsSaving(false);
                      }
                    }
              }
              deleteLabel="Remove pending deduction"
            />
          ))
        ) : (
          <EmptyStateCard
            title="Nothing queued for the next run"
            subtitle="One-time deductions will appear here until payroll applies them."
            tone="amber"
          />
        )}
      </DeductionSection>

      <DeductionSection
        title="One-Time Deduction History"
        subtitle="Archived payroll snapshots for one-time deductions that already applied."
        accent="muted"
        action={<CountPill value={appliedOneTimeDeductions.length} tone="muted" />}
      >
        {appliedOneTimeDeductions.length > 0 ? (
          appliedOneTimeDeductions.map((deduction) => (
            <DeductionItem
              key={deduction.id}
              deduction={deduction}
              amountLabel={formatAmount(deduction)}
              chips={[
                formatTypeLabel(deduction.type),
                'One-time',
                ...(deduction.appliedPayrollRunId ? [formatRunLabel(deduction.appliedPayrollRunId)] : []),
                ...(deduction.appliedAt ? [`Applied ${formatAppliedAt(deduction.appliedAt)}`] : []),
              ]}
              statusLabel="Applied"
              statusTone="success"
            />
          ))
        ) : (
          <EmptyStateCard
            title="No archived one-time deductions yet"
            subtitle="Applied one-time deductions will stay here as read-only payroll history."
            tone="muted"
          />
        )}
      </DeductionSection>

      <Dialog.Root open={isAdding} onOpenChange={setIsAdding}>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-overlay" />
          <Dialog.Content className="sheet-content">
            <div className="sheet-header">
              <Dialog.Title className="sheet-title">Add Deduction</Dialog.Title>
              <Dialog.Description className="sheet-description">
                Create a voluntary payroll deduction for this employee. One-time items queue for the next eligible payroll run and then move into history.
              </Dialog.Description>
            </div>

            <form className="form-container sheet-form" onSubmit={handleCreate}>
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
                <label className="form-label" htmlFor="deductionName">Deduction Name</label>
                <input 
                  id="deductionName"
                  type="text" 
                  placeholder="e.g. Health Insurance"
                  className="form-input"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="deductionAmount">Amount</label>
                  <input 
                    id="deductionAmount"
                    type="number" 
                    className="form-input"
                    value={newAmount}
                    onChange={(e) => setNewAmount(Number(e.target.value))}
                    required
                    min="0"
                    step="0.01"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="deductionType">Type</label>
                  <select 
                    id="deductionType"
                    className="form-select"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as 'fixed' | 'percentage')}
                  >
                    <option value="fixed">Fixed Amount</option>
                    <option value="percentage">Percentage</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="deductionFrequency">Frequency</label>
                  <select
                    id="deductionFrequency"
                    className="form-select"
                    value={newFrequency}
                    onChange={(e) => setNewFrequency(e.target.value as 'recurring' | 'one-time')}
                  >
                    <option value="recurring">Recurring</option>
                    <option value="one-time">One-time</option>
                  </select>
                </div>
              </div>

              </fieldset>

              <div className="sheet-footer">
                <Button 
                  variant="ghost" 
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsAdding(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={readOnly || isSaving}>
                  {isSaving ? "Saving..." : "Add Deduction"}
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
    </div>
  );
};

interface DeductionSectionProps {
  title: string;
  subtitle: string;
  accent: 'default' | 'amber' | 'muted';
  action?: React.ReactNode;
  children: React.ReactNode;
}

function DeductionSection({ title, subtitle, accent, action, children }: DeductionSectionProps) {
  return (
    <section className={`deduction-card deduction-card--${accent}`}>
      <header className="deduction-card-header">
        <div className="deduction-card-copy">
          <h3 className="deduction-card-title">{title}</h3>
          <p className="deduction-card-subtitle">{subtitle}</p>
        </div>
        {action ? <div className="deduction-card-toolbar">{action}</div> : null}
      </header>
      <div className="deduction-card-body">{children}</div>
    </section>
  );
}

interface DeductionItemProps {
  deduction: Deduction;
  amountLabel: string;
  chips: string[];
  statusLabel: string;
  statusTone: 'default' | 'amber' | 'success';
  onDelete?: () => Promise<void> | void;
  deleteLabel?: string;
}

function DeductionItem({
  deduction,
  amountLabel,
  chips,
  statusLabel,
  statusTone,
  onDelete,
  deleteLabel,
}: DeductionItemProps) {
  return (
    <div className="deduction-item">
      <div className="deduction-item-main">
        <div className="deduction-item-heading">
          <div className="deduction-item-name">{deduction.name}</div>
          <div className="deduction-item-summary">
            <span className="deduction-item-amount">{amountLabel}</span>
            <StatusPill label={statusLabel} tone={statusTone} />
          </div>
        </div>
        <div className="deduction-item-chips">
          {chips.map((chip) => (
            <MetaChip key={chip} label={chip} />
          ))}
        </div>
      </div>
      {onDelete ? (
        <button
          type="button"
          onClick={onDelete}
          className="deduction-delete-button"
          title={deleteLabel}
          aria-label={deleteLabel}
        >
          <svg role="img" aria-label={deleteLabel} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6m4-6v6"/></svg>
        </button>
      ) : null}
    </div>
  );
}

function EmptyStateCard({
  title,
  subtitle,
  tone = 'default',
}: {
  title: string;
  subtitle: string;
  tone?: 'default' | 'amber' | 'muted';
}) {
  return (
    <div className={`deduction-empty deduction-empty--${tone}`}>
      <div className="deduction-empty-icon" aria-hidden="true">
        <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M5 12h14" /></svg>
      </div>
      <div className="deduction-empty-copy">
        <div className="deduction-empty-title">{title}</div>
        <div className="deduction-empty-subtitle">{subtitle}</div>
      </div>
    </div>
  );
}

function MetaChip({ label }: { label: string }) {
  return <span className="deduction-chip">{label}</span>;
}

function CountPill({ value, tone = 'default' }: { value: number; tone?: 'default' | 'amber' | 'muted' }) {
  return <span className={`deduction-count deduction-count--${tone}`}>{value}</span>;
}

function StatusPill({ label, tone }: { label: string; tone: 'default' | 'amber' | 'success' }) {
  return <span className={`deduction-status deduction-status--${tone}`}>{label}</span>;
}

function formatAmount(deduction: Pick<Deduction, 'amount' | 'type'>) {
  return deduction.type === 'percentage'
    ? `${deduction.amount}% of gross`
    : `$${deduction.amount.toLocaleString()} fixed`;
}

function formatTypeLabel(type: Deduction['type']) {
  return type === 'percentage' ? 'Percentage' : 'Fixed Amount';
}

function formatAppliedAt(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value));
}

function formatRunLabel(value: string) {
  if (!value.startsWith('run-')) {
    return `Run ${value}`;
  }

  const [, month, year] = value.split('-');
  if (!month || !year) {
    return `Run ${value}`;
  }

  return `Run ${month.charAt(0).toUpperCase()}${month.slice(1)} ${year}`;
}
