"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type React from "react";
import { useEffect, useMemo, useState } from "react";
import {
  DateField,
} from "./DateField";
import { Button } from "./Button";
import {
  EMPLOYMENT_TYPE_OPTIONS,
  formatEmploymentType,
  formatGovernmentIdType,
  formatJobLevel,
  getEmployeeDisplayName,
  GOVERNMENT_ID_TYPE_OPTIONS,
  JOB_LEVEL_OPTIONS,
  type Employee,
  type EmployeeUpdates,
} from "@demo-payroll/store";

export type EmployeeSection =
  | "identity-contact"
  | "organization-reporting"
  | "employment-schedule"
  | "official-id-address";

interface EmployeeSectionDrawerProps {
  employee: Employee | null;
  employees: Record<string, Employee>;
  section: EmployeeSection;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, updates: EmployeeUpdates) => Promise<void> | void;
  readOnly?: boolean;
  readOnlyReason?: string | null;
}

type IdentityContactForm = {
  employeeNumber: string;
  preferredName: string;
  legalFirstName: string;
  legalLastName: string;
  workEmail: string;
  personalEmail: string;
  phone: string;
  dateOfBirth: string;
};

type OrganizationReportingForm = {
  division: string;
  department: string;
  role: string;
  jobLevel: Employee["jobLevel"];
  managerEmployeeId: string;
  workLocation: string;
  status: Employee["status"];
};

type EmploymentScheduleForm = {
  employmentType: NonNullable<Employee["employmentType"]> | "";
  standardHoursPerWeek: string;
  startDate: string;
  endDate: string;
};

type OfficialIdAddressForm = {
  governmentIdType: NonNullable<Employee["governmentId"]["type"]> | "";
  governmentIdValue: string;
  line1: string;
  line2: string;
  city: string;
  stateOrRegion: string;
  postalCode: string;
  countryOrRegion: string;
};

const SECTION_META: Record<EmployeeSection, { title: string; description: string }> = {
  "identity-contact": {
    title: "Identity & Contact",
    description: "Maintain everyday employee identity, preferred naming, and contact channels.",
  },
  "organization-reporting": {
    title: "Organization & Reporting",
    description: "Define where the person sits in the organization and who they report to.",
  },
  "employment-schedule": {
    title: "Employment & Schedule",
    description: "Track employment shape, working schedule, and active dates.",
  },
  "official-id-address": {
    title: "Official ID & Address",
    description: "Store one primary official identifier and the employee's structured address.",
  },
};

export function EmployeeSectionDrawer({
  employee,
  employees,
  section,
  open,
  onOpenChange,
  onSave,
  readOnly = false,
  readOnlyReason = null,
}: EmployeeSectionDrawerProps) {
  const [identityForm, setIdentityForm] = useState<IdentityContactForm>({
    employeeNumber: "",
    preferredName: "",
    legalFirstName: "",
    legalLastName: "",
    workEmail: "",
    personalEmail: "",
    phone: "",
    dateOfBirth: "",
  });
  const [organizationForm, setOrganizationForm] = useState<OrganizationReportingForm>({
    division: "",
    department: "",
    role: "",
    jobLevel: "individual",
    managerEmployeeId: "",
    workLocation: "",
    status: "active",
  });
  const [employmentForm, setEmploymentForm] = useState<EmploymentScheduleForm>({
    employmentType: "",
    standardHoursPerWeek: "",
    startDate: "",
    endDate: "",
  });
  const [officialForm, setOfficialForm] = useState<OfficialIdAddressForm>({
    governmentIdType: "",
    governmentIdValue: "",
    line1: "",
    line2: "",
    city: "",
    stateOrRegion: "",
    postalCode: "",
    countryOrRegion: "",
  });
  const [isSaving, setIsSaving] = useState(false);
  const visibleReadOnlyReason = readOnly ? readOnlyReason : null;

  useEffect(() => {
    if (!open) {
      setIsSaving(false);
    }
  }, [open]);

  useEffect(() => {
    if (!employee) {
      return;
    }

    setIdentityForm({
      employeeNumber: employee.employeeNumber,
      preferredName: employee.preferredName ?? "",
      legalFirstName: employee.legalFirstName,
      legalLastName: employee.legalLastName,
      workEmail: employee.workEmail,
      personalEmail: employee.personalEmail ?? "",
      phone: employee.phone ?? "",
      dateOfBirth: employee.dateOfBirth ?? "",
    });
    setOrganizationForm({
      division: employee.division ?? "",
      department: employee.department,
      role: employee.role,
      jobLevel: employee.jobLevel,
      managerEmployeeId: employee.managerEmployeeId ?? "",
      workLocation: employee.workLocation ?? "",
      status: employee.status,
    });
    setEmploymentForm({
      employmentType: employee.employmentType ?? "",
      standardHoursPerWeek:
        employee.standardHoursPerWeek === null || employee.standardHoursPerWeek === undefined
          ? ""
          : String(employee.standardHoursPerWeek),
      startDate: employee.startDate,
      endDate: employee.endDate ?? "",
    });
    setOfficialForm({
      governmentIdType: employee.governmentId.type ?? "",
      governmentIdValue: employee.governmentId.value ?? "",
      line1: employee.address.line1 ?? "",
      line2: employee.address.line2 ?? "",
      city: employee.address.city ?? "",
      stateOrRegion: employee.address.stateOrRegion ?? "",
      postalCode: employee.address.postalCode ?? "",
      countryOrRegion: employee.address.countryOrRegion ?? "",
    });
  }, [employee]);

  const managerOptions = useMemo(
    () =>
      Object.values(employees)
        .filter((candidate) => candidate.id !== employee?.id)
        .sort((left, right) => getEmployeeDisplayName(left).localeCompare(getEmployeeDisplayName(right))),
    [employee?.id, employees]
  );

  if (!employee) {
    return null;
  }

  const meta = SECTION_META[section];

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (readOnly || isSaving) {
      return;
    }

    setIsSaving(true);
    try {
      if (section === "identity-contact") {
        await onSave(employee.id, {
          employeeNumber: identityForm.employeeNumber,
          preferredName: identityForm.preferredName || null,
          legalFirstName: identityForm.legalFirstName,
          legalLastName: identityForm.legalLastName,
          workEmail: identityForm.workEmail,
          personalEmail: identityForm.personalEmail || null,
          phone: identityForm.phone || null,
          dateOfBirth: identityForm.dateOfBirth || null,
        });
      }

      if (section === "organization-reporting") {
        await onSave(employee.id, {
          division: organizationForm.division || null,
          department: organizationForm.department,
          role: organizationForm.role,
          jobLevel: organizationForm.jobLevel,
          managerEmployeeId: organizationForm.managerEmployeeId || null,
          workLocation: organizationForm.workLocation || null,
          status: organizationForm.status,
        });
      }

      if (section === "employment-schedule") {
        await onSave(employee.id, {
          employmentType: employmentForm.employmentType || null,
          standardHoursPerWeek: employmentForm.standardHoursPerWeek
            ? Number(employmentForm.standardHoursPerWeek)
            : null,
          startDate: employmentForm.startDate,
          endDate: employmentForm.endDate || null,
        });
      }

      if (section === "official-id-address") {
        await onSave(employee.id, {
          governmentId: {
            type: officialForm.governmentIdType || null,
            value: officialForm.governmentIdValue || null,
          },
          address: {
            line1: officialForm.line1 || null,
            line2: officialForm.line2 || null,
            city: officialForm.city || null,
            stateOrRegion: officialForm.stateOrRegion || null,
            postalCode: officialForm.postalCode || null,
            countryOrRegion: officialForm.countryOrRegion || null,
          },
        });
      }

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
            <Dialog.Title className="sheet-title">{meta.title}</Dialog.Title>
            <Dialog.Description className="sheet-description">{meta.description}</Dialog.Description>
          </div>

          <form id="employee-section-form" className="form-container sheet-form" onSubmit={handleSubmit}>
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
            {section === "identity-contact" ? (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="employeeNumber">Employee Number</label>
                  <input
                    id="employeeNumber"
                    className="form-input"
                    value={identityForm.employeeNumber}
                    onChange={(event) => setIdentityForm((current) => ({ ...current, employeeNumber: event.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="preferredName">Preferred Name</label>
                  <input
                    id="preferredName"
                    className="form-input"
                    value={identityForm.preferredName}
                    onChange={(event) => setIdentityForm((current) => ({ ...current, preferredName: event.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="legalFirstName">Legal First Name</label>
                    <input
                      id="legalFirstName"
                      className="form-input"
                      value={identityForm.legalFirstName}
                      onChange={(event) => setIdentityForm((current) => ({ ...current, legalFirstName: event.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="legalLastName">Legal Last Name</label>
                    <input
                      id="legalLastName"
                      className="form-input"
                      value={identityForm.legalLastName}
                      onChange={(event) => setIdentityForm((current) => ({ ...current, legalLastName: event.target.value }))}
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="workEmail">Work Email</label>
                  <input
                    id="workEmail"
                    type="email"
                    className="form-input"
                    value={identityForm.workEmail}
                    onChange={(event) => setIdentityForm((current) => ({ ...current, workEmail: event.target.value }))}
                    required
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="personalEmail">Personal Email</label>
                    <input
                      id="personalEmail"
                      type="email"
                      className="form-input"
                      value={identityForm.personalEmail}
                      onChange={(event) => setIdentityForm((current) => ({ ...current, personalEmail: event.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="phone">Phone</label>
                    <input
                      id="phone"
                      className="form-input"
                      value={identityForm.phone}
                      onChange={(event) => setIdentityForm((current) => ({ ...current, phone: event.target.value }))}
                    />
                  </div>
                </div>
                <DateField
                  id="dateOfBirth"
                  label="Date of Birth"
                  value={identityForm.dateOfBirth}
                  onChange={(next) => setIdentityForm((current) => ({ ...current, dateOfBirth: next }))}
                />
              </>
            ) : null}

            {section === "organization-reporting" ? (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="division">Division</label>
                    <input
                      id="division"
                      className="form-input"
                      value={organizationForm.division}
                      onChange={(event) => setOrganizationForm((current) => ({ ...current, division: event.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="department">Department</label>
                    <input
                      id="department"
                      className="form-input"
                      value={organizationForm.department}
                      onChange={(event) => setOrganizationForm((current) => ({ ...current, department: event.target.value }))}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="role">Role</label>
                    <input
                      id="role"
                      className="form-input"
                      value={organizationForm.role}
                      onChange={(event) => setOrganizationForm((current) => ({ ...current, role: event.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="jobLevel">Job Level</label>
                    <select
                      id="jobLevel"
                      className="form-select"
                      value={organizationForm.jobLevel}
                      onChange={(event) => setOrganizationForm((current) => ({
                        ...current,
                        jobLevel: event.target.value as Employee["jobLevel"],
                      }))}
                    >
                      {JOB_LEVEL_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {formatJobLevel(option)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="managerEmployeeId">Manager</label>
                  <select
                    id="managerEmployeeId"
                    className="form-select"
                    value={organizationForm.managerEmployeeId}
                    onChange={(event) => setOrganizationForm((current) => ({ ...current, managerEmployeeId: event.target.value }))}
                  >
                    <option value="">No manager assigned</option>
                    {managerOptions.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>
                        {getEmployeeDisplayName(candidate)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="workLocation">Work Location</label>
                    <input
                      id="workLocation"
                      className="form-input"
                      value={organizationForm.workLocation}
                      onChange={(event) => setOrganizationForm((current) => ({ ...current, workLocation: event.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="status">Status</label>
                    <select
                      id="status"
                      className="form-select"
                      value={organizationForm.status}
                      onChange={(event) => setOrganizationForm((current) => ({
                        ...current,
                        status: event.target.value as Employee["status"],
                      }))}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
              </>
            ) : null}

            {section === "employment-schedule" ? (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="employmentType">Employment Type</label>
                    <select
                      id="employmentType"
                      className="form-select"
                      value={employmentForm.employmentType}
                      onChange={(event) => setEmploymentForm((current) => ({
                        ...current,
                        employmentType: event.target.value as EmploymentScheduleForm["employmentType"],
                      }))}
                    >
                      <option value="">Not set</option>
                      {EMPLOYMENT_TYPE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {formatEmploymentType(option)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="standardHoursPerWeek">Standard Hours Per Week</label>
                    <input
                      id="standardHoursPerWeek"
                      type="number"
                      min="0"
                      max="80"
                      step="0.5"
                      className="form-input"
                      value={employmentForm.standardHoursPerWeek}
                      onChange={(event) => setEmploymentForm((current) => ({
                        ...current,
                        standardHoursPerWeek: event.target.value,
                      }))}
                    />
                  </div>
                </div>
                <DateField
                  id="startDate"
                  label="Start Date"
                  value={employmentForm.startDate}
                  onChange={(next) => setEmploymentForm((current) => ({ ...current, startDate: next }))}
                  required
                />
                <DateField
                  id="endDate"
                  label="End Date"
                  value={employmentForm.endDate}
                  onChange={(next) => setEmploymentForm((current) => ({ ...current, endDate: next }))}
                  min={employmentForm.startDate || undefined}
                />
              </>
            ) : null}

            {section === "official-id-address" ? (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="governmentIdType">Official ID Type</label>
                    <select
                      id="governmentIdType"
                      className="form-select"
                      value={officialForm.governmentIdType}
                      onChange={(event) => setOfficialForm((current) => ({
                        ...current,
                        governmentIdType: event.target.value as OfficialIdAddressForm["governmentIdType"],
                      }))}
                    >
                      <option value="">Not set</option>
                      {GOVERNMENT_ID_TYPE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {formatGovernmentIdType(option)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="governmentIdValue">Official ID Value</label>
                    <input
                      id="governmentIdValue"
                      className="form-input"
                      value={officialForm.governmentIdValue}
                      onChange={(event) => setOfficialForm((current) => ({ ...current, governmentIdValue: event.target.value }))}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="line1">Address Line 1</label>
                  <input
                    id="line1"
                    className="form-input"
                    value={officialForm.line1}
                    onChange={(event) => setOfficialForm((current) => ({ ...current, line1: event.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="line2">Address Line 2</label>
                  <input
                    id="line2"
                    className="form-input"
                    value={officialForm.line2}
                    onChange={(event) => setOfficialForm((current) => ({ ...current, line2: event.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="city">City</label>
                    <input
                      id="city"
                      className="form-input"
                      value={officialForm.city}
                      onChange={(event) => setOfficialForm((current) => ({ ...current, city: event.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="stateOrRegion">State or Region</label>
                    <input
                      id="stateOrRegion"
                      className="form-input"
                      value={officialForm.stateOrRegion}
                      onChange={(event) => setOfficialForm((current) => ({ ...current, stateOrRegion: event.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="postalCode">Postal Code</label>
                    <input
                      id="postalCode"
                      className="form-input"
                      value={officialForm.postalCode}
                      onChange={(event) => setOfficialForm((current) => ({ ...current, postalCode: event.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="countryOrRegion">Country or Region</label>
                    <input
                      id="countryOrRegion"
                      className="form-input"
                      value={officialForm.countryOrRegion}
                      onChange={(event) => setOfficialForm((current) => ({ ...current, countryOrRegion: event.target.value }))}
                    />
                  </div>
                </div>
              </>
            ) : null}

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
}
