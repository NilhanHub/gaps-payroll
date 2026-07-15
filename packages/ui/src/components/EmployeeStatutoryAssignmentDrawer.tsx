"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useMemo, useState } from "react";
import {
  DateField,
} from "./DateField";
import { Button } from "./Button";
import {
  formatStatutoryRequiredField,
  getEmployeeStatutoryMissingFields,
  type Employee,
  type EmployeeStatutoryAssignment,
  type StatutoryProfileTemplate,
} from "@demo-payroll/store";

interface EmployeeStatutoryAssignmentDrawerProps {
  employee: Employee;
  templates: Record<string, StatutoryProfileTemplate>;
  currentAssignment: EmployeeStatutoryAssignment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    employeeId: string,
    assignment: Omit<EmployeeStatutoryAssignment, "id" | "employeeId">
  ) => Promise<void> | void;
  onClear: (employeeId: string) => Promise<void> | void;
  readOnly?: boolean;
  readOnlyReason?: string | null;
}

const FIELD_SECTION_HINTS = {
  dateOfBirth: "Identity & Contact",
  governmentId: "Official ID & Address",
  "address.countryOrRegion": "Official ID & Address",
  workLocation: "Organization & Reporting",
  employmentType: "Employment & Schedule",
} as const;

export function EmployeeStatutoryAssignmentDrawer({
  employee,
  templates,
  currentAssignment,
  open,
  onOpenChange,
  onSave,
  onClear,
  readOnly = false,
  readOnlyReason = null,
}: EmployeeStatutoryAssignmentDrawerProps) {
  const visibleReadOnlyReason = readOnly ? readOnlyReason : null;
  const activeTemplates = useMemo(
    () =>
      Object.values(templates)
        .filter((template) => template.status !== "archived")
        .sort((left, right) => left.name.localeCompare(right.name)),
    [templates]
  );

  const [templateId, setTemplateId] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState(employee.startDate);
  const [effectiveTo, setEffectiveTo] = useState("");
  const [status, setStatus] = useState<EmployeeStatutoryAssignment["status"]>("active");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      setIsSaving(false);
    }
  }, [open]);

  useEffect(() => {
    setTemplateId(currentAssignment?.statutoryProfileTemplateId ?? "");
    setEffectiveFrom(currentAssignment?.effectiveFrom ?? employee.startDate);
    setEffectiveTo(currentAssignment?.effectiveTo ?? "");
    setStatus(currentAssignment?.status ?? "active");
  }, [currentAssignment, employee.startDate]);

  const selectedTemplate = templateId ? templates[templateId] ?? null : null;
  const missingFields = selectedTemplate
    ? getEmployeeStatutoryMissingFields(employee, selectedTemplate.requiredEmployeeFields)
    : [];

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (readOnly || isSaving) {
      return;
    }

    setIsSaving(true);
    try {
      if (!templateId) {
        await onClear(employee.id);
        onOpenChange(false);
        return;
      }

      await onSave(employee.id, {
        statutoryProfileTemplateId: templateId,
        effectiveFrom,
        effectiveTo: effectiveTo || null,
        status,
      });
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
            <Dialog.Title className="sheet-title">Statutory Profile</Dialog.Title>
            <Dialog.Description className="sheet-description">
              Assign one active statutory template to this employee. Template rules are managed in the statutory profiles workspace.
            </Dialog.Description>
          </div>

          <form className="form-container sheet-form" onSubmit={handleSubmit}>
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
              <label className="form-label" htmlFor="statutoryProfileTemplateId">Assigned Profile</label>
              <select
                id="statutoryProfileTemplateId"
                className="form-select"
                value={templateId}
                onChange={(event) => setTemplateId(event.target.value)}
              >
                <option value="">No statutory profile assigned</option>
                {activeTemplates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name} · {template.jurisdictionLabel}
                  </option>
                ))}
              </select>
            </div>

            {selectedTemplate ? (
              <div className="surface-card rounded-[1.15rem] border border-border/70 bg-background/45 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold tracking-[-0.02em]">{selectedTemplate.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {selectedTemplate.jurisdictionLabel} · {selectedTemplate.rules.length} rules
                    </p>
                  </div>
                  <span className={`status-chip ${
                    missingFields.length > 0 ? "status-chip--warning" : "status-chip--approved"
                  }`}>
                    <span className="status-chip__dot" />
                    {missingFields.length > 0 ? "Needs inputs" : "Ready"}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedTemplate.requiredEmployeeFields.map((field) => (
                    <span key={field} className="deduction-chip">
                      {formatStatutoryRequiredField(field)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <DateField
                id="statutoryEffectiveFrom"
                label="Effective From"
                value={effectiveFrom}
                onChange={setEffectiveFrom}
                required
              />
              <DateField
                id="statutoryEffectiveTo"
                label="Effective To"
                value={effectiveTo}
                onChange={setEffectiveTo}
                min={effectiveFrom || undefined}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="statutoryAssignmentStatus">Assignment Status</label>
              <select
                id="statutoryAssignmentStatus"
                className="form-select"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as EmployeeStatutoryAssignment["status"])
                }
              >
                <option value="active">Active</option>
                <option value="scheduled">Scheduled</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            {missingFields.length > 0 ? (
              <div className="surface-card tone-warning-surface rounded-[1.15rem] p-4">
                <p className="text-sm font-semibold">Missing required employee data</p>
                <div className="tone-warning-copy mt-2 space-y-1 text-xs leading-5">
                  {missingFields.map((field) => (
                    <p key={field}>
                      {formatStatutoryRequiredField(field)}: update the{" "}
                      <span className="font-semibold">
                        {FIELD_SECTION_HINTS[field] ?? "relevant employee section"}
                      </span>{" "}
                      section.
                    </p>
                  ))}
                </div>
              </div>
            ) : null}

            </fieldset>

            <div className="sheet-footer">
              {currentAssignment ? (
                <Button
                  variant="ghost"
                  type="button"
                  disabled={readOnly || isSaving}
                  onClick={async () => {
                    setIsSaving(true);
                    try {
                      await onClear(employee.id);
                      onOpenChange(false);
                    } finally {
                      setIsSaving(false);
                    }
                  }}
                >
                  Clear Assignment
                </Button>
              ) : (
                <Dialog.Close asChild>
                  <Button variant="ghost" type="button">Cancel</Button>
                </Dialog.Close>
              )}
              <Button type="submit" disabled={readOnly || isSaving}>
                {isSaving ? "Saving..." : "Save Assignment"}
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
}
