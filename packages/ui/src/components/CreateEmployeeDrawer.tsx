"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type React from "react";
import { useEffect, useState } from "react";
import {
  JOB_LEVEL_OPTIONS,
  formatJobLevel,
  type CreateEmployeeInput,
  type Employee,
} from "@demo-payroll/store";
import { Button } from "./Button";
import { DateField } from "./DateField";

interface CreateEmployeeDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (employee: CreateEmployeeInput) => Promise<void> | void;
  readOnly?: boolean;
  readOnlyReason?: string | null;
}

const INITIAL_FORM: CreateEmployeeInput = {
  employeeNumber: "",
  legalFirstName: "",
  legalLastName: "",
  workEmail: "",
  department: "",
  role: "",
  jobLevel: "individual",
  startDate: "",
};

export function CreateEmployeeDrawer({
  open,
  onOpenChange,
  onCreate,
  readOnly = false,
  readOnlyReason = null,
}: CreateEmployeeDrawerProps) {
  const [form, setForm] = useState<CreateEmployeeInput>(INITIAL_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const visibleReadOnlyReason = readOnly ? readOnlyReason : null;

  useEffect(() => {
    if (!open) {
      setForm(INITIAL_FORM);
      setIsSaving(false);
    }
  }, [open]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (readOnly || isSaving) {
      return;
    }

    setIsSaving(true);
    try {
      await onCreate({
        employeeNumber: form.employeeNumber.trim(),
        legalFirstName: form.legalFirstName.trim(),
        legalLastName: form.legalLastName.trim(),
        workEmail: form.workEmail.trim(),
        department: form.department.trim(),
        role: form.role.trim(),
        jobLevel: form.jobLevel,
        startDate: form.startDate,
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
            <Dialog.Title className="sheet-title">Add Employee</Dialog.Title>
            <Dialog.Description className="sheet-description">
              Create the first employee record for this workspace. You can finish richer profile
              setup after the record is created.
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
                <label className="form-label" htmlFor="create-employee-number">
                  Employee Number
                </label>
                <input
                  id="create-employee-number"
                  className="form-input"
                  value={form.employeeNumber}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, employeeNumber: event.target.value }))
                  }
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="create-legal-first-name">
                    Legal First Name
                  </label>
                  <input
                    id="create-legal-first-name"
                    className="form-input"
                    value={form.legalFirstName}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, legalFirstName: event.target.value }))
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="create-legal-last-name">
                    Legal Last Name
                  </label>
                  <input
                    id="create-legal-last-name"
                    className="form-input"
                    value={form.legalLastName}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, legalLastName: event.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="create-work-email">
                  Work Email
                </label>
                <input
                  id="create-work-email"
                  type="email"
                  className="form-input"
                  value={form.workEmail}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, workEmail: event.target.value }))
                  }
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="create-department">
                    Department
                  </label>
                  <input
                    id="create-department"
                    className="form-input"
                    value={form.department}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, department: event.target.value }))
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="create-role">
                    Role
                  </label>
                  <input
                    id="create-role"
                    className="form-input"
                    value={form.role}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, role: event.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="create-job-level">
                    Job Level
                  </label>
                  <select
                    id="create-job-level"
                    className="form-select"
                    value={form.jobLevel}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        jobLevel: event.target.value as Employee["jobLevel"],
                      }))
                    }
                  >
                    {JOB_LEVEL_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {formatJobLevel(option)}
                      </option>
                    ))}
                  </select>
                </div>
                <DateField
                  id="create-start-date"
                  label="Start Date"
                  value={form.startDate}
                  onChange={(next) => setForm((current) => ({ ...current, startDate: next }))}
                  required
                />
              </div>
            </fieldset>

            <div className="sheet-footer">
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" disabled={isSaving}>
                  Cancel
                </Button>
              </Dialog.Close>
              <Button type="submit" disabled={readOnly || isSaving}>
                {isSaving ? "Creating..." : "Create Employee"}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
