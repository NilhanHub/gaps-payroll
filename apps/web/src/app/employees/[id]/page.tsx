"use client";

import {
  formatDate,
  formatMoney,
  formatEmploymentType,
  formatGovernmentIdType,
  formatJobLevel,
  getEmployeeDisplayName,
  getEmployeeManagerName,
  getEmployeeStatutoryAssignmentContext,
  getLatestStatutoryTotalsForEmployee,
  formatStatutoryRequiredField,
  maskGovernmentIdValue,
  usePayrollStore,
  type Employee,
} from "@demo-payroll/store";
import {
  Button,
  CompDrawer,
  DeductionsEditor,
  EmployeeSectionDrawer,
  EmployeeStatutoryAssignmentDrawer,
  type EmployeeSection,
} from "@demo-payroll/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useMemo, useState } from "react";
import { seedDemoData } from "@/lib/demo-seed";
import { resolveReadOnlyWorkspaceMessage } from "@/lib/workspace-surface";

export default function EmployeeProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const store = usePayrollStore();
  const {
    employees,
    compProfiles,
    deductions,
    payrollEntries,
    payrollRuns,
    statutoryProfileTemplates,
    employeeStatutoryAssignments,
    updateEmployee,
    updateCompProfile,
    createDeduction,
    upsertEmployeeStatutoryAssignment,
    clearEmployeeStatutoryAssignment,
    deleteDeduction,
    flushPendingPersistence,
    organizationSettings,
    appDataHydrated,
    runtimeCapabilities,
  } = store;
  const isReadOnly = !runtimeCapabilities.canMutateData;
  const readOnlyReason = resolveReadOnlyWorkspaceMessage(runtimeCapabilities);
  const [activeSection, setActiveSection] = useState<EmployeeSection | null>(null);
  const [isCompDrawerOpen, setIsCompDrawerOpen] = useState(false);
  const [isStatutoryDrawerOpen, setIsStatutoryDrawerOpen] = useState(false);
  const persistWorkspaceMutation = async (mutation: () => void) => {
    mutation();
    await flushPendingPersistence();
  };

  const employee = employees[id];

  useEffect(() => {
    if (appDataHydrated) {
      seedDemoData(store);
    }
  }, [appDataHydrated, store]);

  const employeeComp = compProfiles[id] || {
    employeeId: id,
    baseSalary: 75000,
    payFrequency: organizationSettings.defaultPayFrequency,
    currency: organizationSettings.defaultCompCurrency,
  };

  const employeeDeductions = Object.values(deductions).filter((deduction) => deduction.employeeId === id);

  const employeeHistory = Object.values(payrollEntries)
    .filter((entry) => entry.employeeId === id)
    .map((entry) => ({
      entry,
      run: payrollRuns[entry.payrollRunId],
    }))
    .filter((item) => item.run)
    .sort((left, right) => new Date(right.run.periodEnd).getTime() - new Date(left.run.periodEnd).getTime());

  const displayName = employee ? getEmployeeDisplayName(employee) : "";
  const managerName = employee ? getEmployeeManagerName(employee, employees) : null;
  const directReports = useMemo(
    () =>
      Object.values(employees)
        .filter((candidate) => candidate.managerEmployeeId === id)
        .sort((left, right) => getEmployeeDisplayName(left).localeCompare(getEmployeeDisplayName(right))),
    [employees, id]
  );
  const statutoryContext = employee
    ? getEmployeeStatutoryAssignmentContext(
        employee,
        statutoryProfileTemplates,
        employeeStatutoryAssignments,
        new Date().toISOString().slice(0, 10),
        new Date().toISOString().slice(0, 10)
      )
    : null;
  const latestStatutoryTotals = employee
    ? getLatestStatutoryTotalsForEmployee(employee.id, payrollEntries)
    : null;

  if (!appDataHydrated) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] space-y-4">
        <h1 className="text-xl font-semibold">Loading Employee Profile...</h1>
        <p className="text-muted-foreground">Restoring the employee record and payroll history for this workspace.</p>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] space-y-4">
        <h1 className="text-xl font-semibold">Employee Not Found</h1>
        <p className="text-muted-foreground">The employee record for ID &quot;{id}&quot; was not found in the local store.</p>
        <button
          onClick={() => router.push("/employees")}
          className="text-primary hover:underline"
        >
          Return to directory
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="surface-shell flex flex-col gap-4 rounded-[1.4rem] px-4 py-5 sm:flex-row sm:items-start sm:rounded-[1.8rem] sm:px-6 sm:py-6">
        <Button
          variant="ghost"
          onClick={() => router.push("/employees")}
          className="h-auto w-fit -ml-2 p-2 text-muted-foreground"
          aria-label="Back to Directory"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
        </Button>
        <div className="min-w-0 flex-1">
          <p className="premium-kicker">Employee profile</p>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-[-0.05em] sm:text-3xl">{displayName}</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {[employee.role, employee.department, formatJobLevel(employee.jobLevel)].filter(Boolean).join(" • ")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="status-chip status-chip--approved">
                  <span className="status-chip__dot" />
                  {employee.employeeNumber}
                </span>
                <span className={`status-chip ${employee.status === "active" ? "status-chip--success" : "status-chip--draft"}`}>
                  <span className="status-chip__dot" />
                  {employee.status}
                </span>
                {employee.workLocation ? (
                  <span className="status-chip status-chip--review">
                    <span className="status-chip__dot" />
                    {employee.workLocation}
                  </span>
                ) : null}
              </div>
            </div>
            <div className="grid w-full grid-cols-1 gap-3 sm:w-auto sm:grid-cols-2" data-testid="employee-profile-metric-grid">
              <MetricTile label="Manager" value={managerName ?? "Not assigned"} />
              <MetricTile label="Direct Reports" value={String(directReports.length)} />
              <MetricTile label="Employment" value={formatEmploymentType(employee.employmentType)} />
              <MetricTile label="Hours / Week" value={employee.standardHoursPerWeek ? String(employee.standardHoursPerWeek) : "Not set"} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <div className="space-y-6 xl:col-span-3">
          <SectionCard
            title="Identity & Contact"
            description="Daily identity, employee number, and primary contact channels."
            actionLabel="Edit Identity & Contact"
            onEdit={() => setActiveSection("identity-contact")}
            readOnly={isReadOnly}
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <InfoItem label="Employee Number" value={employee.employeeNumber} />
              <InfoItem label="Work Email" value={employee.workEmail} />
              <InfoItem label="Legal Name" value={`${employee.legalFirstName} ${employee.legalLastName}`.trim()} />
              <InfoItem label="Preferred Name" value={employee.preferredName ?? "Not set"} />
              <InfoItem label="Personal Email" value={employee.personalEmail ?? "Not set"} />
              <InfoItem label="Phone" value={employee.phone ?? "Not set"} />
              <InfoItem label="Date of Birth" value={employee.dateOfBirth ? formatDate(employee.dateOfBirth, organizationSettings) : "Not set"} />
            </div>
          </SectionCard>

          <SectionCard
            title="Organization & Reporting"
            description="Org placement, reporting line, and location."
            actionLabel="Edit Organization & Reporting"
            onEdit={() => setActiveSection("organization-reporting")}
            readOnly={isReadOnly}
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <InfoItem label="Division" value={employee.division ?? "Not set"} />
              <InfoItem label="Department" value={employee.department} />
              <InfoItem label="Role" value={employee.role} />
              <InfoItem label="Job Level" value={formatJobLevel(employee.jobLevel)} />
              <InfoItem label="Manager" value={managerName ?? "Not assigned"} />
              <InfoItem label="Work Location" value={employee.workLocation ?? "Not set"} />
              <InfoItem label="Status" value={employee.status} capitalize />
            </div>
          </SectionCard>

          <SectionCard
            title="Employment & Schedule"
            description="Employment shape, working schedule, and lifecycle dates."
            actionLabel="Edit Employment & Schedule"
            onEdit={() => setActiveSection("employment-schedule")}
            readOnly={isReadOnly}
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <InfoItem label="Employment Type" value={formatEmploymentType(employee.employmentType)} />
              <InfoItem
                label="Standard Hours"
                value={employee.standardHoursPerWeek ? `${employee.standardHoursPerWeek} hours / week` : "Not set"}
              />
              <InfoItem label="Start Date" value={formatDate(employee.startDate, organizationSettings)} />
              <InfoItem label="End Date" value={employee.endDate ? formatDate(employee.endDate, organizationSettings) : "Not set"} />
            </div>
          </SectionCard>

          <SectionCard
            title="Statutory Profile"
            description="Assigned statutory template, readiness status, and latest statutory totals from payroll history."
            actionLabel="Edit Statutory Profile"
            onEdit={() => setIsStatutoryDrawerOpen(true)}
            readOnly={isReadOnly}
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <InfoItem label="Assigned Profile" value={statutoryContext?.template?.name ?? "Not assigned"} />
              <InfoItem label="Jurisdiction" value={statutoryContext?.template?.jurisdictionLabel ?? "Not set"} />
              <InfoItem
                label="Effective Window"
                value={
                  statutoryContext?.assignment
                    ? `${formatDate(statutoryContext.assignment.effectiveFrom, organizationSettings)} to ${
                        statutoryContext.assignment.effectiveTo
                          ? formatDate(statutoryContext.assignment.effectiveTo, organizationSettings)
                          : "Open"
                      }`
                    : "Not assigned"
                }
              />
              <InfoItem
                label="Readiness"
                value={
                  statutoryContext?.readiness === "ready"
                    ? "Ready for statutory calculation"
                    : statutoryContext?.readiness === "incomplete"
                      ? "Missing required employee inputs"
                      : "Missing statutory profile assignment"
                }
              />
              <InfoItem
                label="Missing Required Fields"
                value={
                  statutoryContext && statutoryContext.missingRequiredFields.length > 0
                    ? statutoryContext.missingRequiredFields.map(formatStatutoryRequiredField).join("\n")
                    : "None"
                }
                fullWidth
              />
              <InfoItem
                label="Latest Statutory Totals"
                value={
                  latestStatutoryTotals
                    ? `Employee deductions ${formatMoney(
                        latestStatutoryTotals.employeeDeductions,
                        organizationSettings
                      )}\nEmployer cost ${formatMoney(
                        latestStatutoryTotals.employerContributions,
                        organizationSettings
                      )}`
                    : "No statutory payroll snapshot yet"
                }
                fullWidth
              />
            </div>
          </SectionCard>

          <SectionCard
            title="Official ID & Address"
            description="One primary official identifier and a structured address profile."
            actionLabel="Edit Official ID & Address"
            onEdit={() => setActiveSection("official-id-address")}
            readOnly={isReadOnly}
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <InfoItem label="Official ID Type" value={formatGovernmentIdType(employee.governmentId.type)} />
              <InfoItem label="Official ID Value" value={maskGovernmentIdValue(employee.governmentId.value)} />
              <InfoItem
                label="Address"
                value={formatAddress(employee.address)}
                fullWidth
              />
            </div>
          </SectionCard>

          <div className="surface-card rounded-[1.5rem] p-6">
            <div className="compensation-surface">
              <div className="compensation-header">
                <div className="compensation-heading">
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
                  <div className="compensation-header-copy">
                    <h2 className="text-lg font-semibold">Compensation &amp; Pay</h2>
                    <p className="compensation-subtitle">
                      Active pay settings plus voluntary and employer-managed deductions. Statutory rules are managed separately.
                    </p>
                    {isReadOnly ? (
                      <p className="tone-warning-copy mt-2 text-xs leading-5">{readOnlyReason}</p>
                    ) : null}
                  </div>
                </div>
                <button onClick={() => setIsCompDrawerOpen(true)} className="compensation-edit" disabled={isReadOnly}>
                  Edit
                </button>
              </div>

              <div className="compensation-metrics">
                <div className="compensation-metric">
                  <span className="compensation-metric-label">Base Salary</span>
                  <span className="compensation-metric-value">
                    {formatMoney(employeeComp.baseSalary, {
                      ...organizationSettings,
                      defaultCurrency: employeeComp.currency,
                    })}
                  </span>
                  <span className="compensation-metric-note">Annualized compensation</span>
                </div>
                <div className="compensation-metric">
                  <span className="compensation-metric-label">Pay Frequency</span>
                  <span className="compensation-metric-value">{formatPayFrequency(employeeComp.payFrequency)}</span>
                  <span className="compensation-metric-note">Determines gross pay per payroll run</span>
                </div>
              </div>

              <DeductionsEditor
                employeeId={id}
                deductions={employeeDeductions}
                onAdd={(deduction) =>
                  persistWorkspaceMutation(() => createDeduction(id, deduction, "SYSTEM_USER"))
                }
                onDelete={(deductionId) =>
                  persistWorkspaceMutation(() => deleteDeduction(deductionId, "SYSTEM_USER"))
                }
                readOnly={isReadOnly}
                readOnlyReason={readOnlyReason}
              />
            </div>
          </div>

          <SectionCard
            title="Payroll History"
            description="Payroll runs and paid net amounts linked back to the source run."
          >
            {employeeHistory.length > 0 ? (
              <div className="space-y-3">
                {employeeHistory.map((item) => (
                  <Link
                    key={item.entry.id}
                    href={`/payroll-runs/${item.run.id}`}
                    className="interactive-row flex items-center justify-between rounded-[1.15rem] border border-border/70 bg-background/40 p-3 group"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium tracking-[-0.02em]">Pay Period ending {formatDate(item.run.periodEnd, organizationSettings)}</span>
                      <span className="premium-kicker mt-2">{item.run.status}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="metric-value text-sm font-semibold text-emerald-500">
                          {formatMoney(item.entry.netPay, organizationSettings)}
                        </p>
                        <p className="premium-kicker mt-1">Net Pay</p>
                      </div>
                      <svg className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center border border-dashed border-border rounded-lg">
                <p className="text-sm text-muted-foreground">No payroll history available for this employee.</p>
              </div>
            )}
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard
            title="Reporting Snapshot"
            description="Manager line, location, and current team structure."
          >
            <div className="space-y-4">
              <InfoItem label="Manager" value={managerName ?? "Not assigned"} />
              <InfoItem label="Direct Reports" value={String(directReports.length)} />
              <InfoItem label="Work Location" value={employee.workLocation ?? "Not set"} />
              <InfoItem label="Division" value={employee.division ?? "Not set"} />
            </div>
          </SectionCard>

          <SectionCard
            title="Direct Reports"
            description="People who currently roll up to this employee."
          >
            {directReports.length > 0 ? (
              <div className="space-y-3">
                {directReports.map((report) => (
                  <Link
                    key={report.id}
                    href={`/employees/${report.id}`}
                    className="interactive-row flex items-center justify-between rounded-[1rem] border border-border/70 bg-background/40 px-3 py-3"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold tracking-[-0.02em]">{getEmployeeDisplayName(report)}</span>
                      <span className="text-xs text-muted-foreground">{report.employeeNumber} · {report.role}</span>
                    </div>
                    <span className="premium-kicker">{formatJobLevel(report.jobLevel)}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm leading-6 text-muted-foreground">
                No direct reports are currently assigned to this employee.
              </p>
            )}
          </SectionCard>
        </div>
      </div>

      {activeSection ? (
        <EmployeeSectionDrawer
          employee={employee}
          employees={employees}
          section={activeSection}
          open={activeSection !== null}
          onOpenChange={(open) => {
            if (!open) {
              setActiveSection(null);
            }
          }}
          onSave={(employeeId, updates) =>
            persistWorkspaceMutation(() => updateEmployee(employeeId, updates, "SYSTEM_USER"))
          }
          readOnly={isReadOnly}
          readOnlyReason={readOnlyReason}
        />
      ) : null}

      <CompDrawer
        compProfile={employeeComp}
        open={isCompDrawerOpen}
        onOpenChange={setIsCompDrawerOpen}
        onSave={(employeeId, updates) =>
          persistWorkspaceMutation(() => updateCompProfile(employeeId, updates, "SYSTEM_USER"))
        }
        readOnly={isReadOnly}
        readOnlyReason={readOnlyReason}
      />

      <EmployeeStatutoryAssignmentDrawer
        employee={employee}
        templates={statutoryProfileTemplates}
        currentAssignment={statutoryContext?.assignment ?? null}
        open={isStatutoryDrawerOpen}
        onOpenChange={setIsStatutoryDrawerOpen}
        onSave={(employeeId, assignment) =>
          persistWorkspaceMutation(() => {
            upsertEmployeeStatutoryAssignment(employeeId, assignment, "SYSTEM_USER");
          })
        }
        onClear={(employeeId) =>
          persistWorkspaceMutation(() => clearEmployeeStatutoryAssignment(employeeId, "SYSTEM_USER"))
        }
        readOnly={isReadOnly}
        readOnlyReason={readOnlyReason}
      />
    </div>
  );
}

function SectionCard({
  title,
  description,
  actionLabel,
  onEdit,
  readOnly = false,
  children,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onEdit?: () => void;
  readOnly?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="surface-card rounded-[1.3rem] p-4 sm:rounded-[1.5rem] sm:p-6">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.02em]">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        {actionLabel && onEdit ? (
          <button onClick={onEdit} className="compensation-edit w-full sm:w-auto" disabled={readOnly}>
            {actionLabel}
          </button>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function InfoItem({
  label,
  value,
  capitalize = false,
  fullWidth = false,
}: {
  label: string;
  value: string;
  capitalize?: boolean;
  fullWidth?: boolean;
}) {
  return (
    <div className={`flex flex-col ${fullWidth ? "sm:col-span-2" : ""}`}>
      <span className="premium-kicker mb-2">{label}</span>
      <span className={`text-sm font-medium tracking-[-0.01em] whitespace-pre-line ${capitalize ? "capitalize" : ""}`}>{value}</span>
    </div>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1rem] border border-border/70 bg-background/45 px-4 py-3">
      <p className="premium-kicker">{label}</p>
      <p className="mt-2 text-sm font-semibold tracking-[-0.02em]">{value}</p>
    </div>
  );
}

function formatAddress(employeeAddress: Employee["address"]) {
  const lines = [
    [employeeAddress.line1, employeeAddress.line2].filter(Boolean).join(", "),
    [employeeAddress.city, employeeAddress.stateOrRegion, employeeAddress.postalCode].filter(Boolean).join(", "),
    employeeAddress.countryOrRegion,
  ].filter(Boolean);

  return lines.length > 0 ? lines.join("\n") : "Not set";
}

function formatPayFrequency(value: string) {
  return value === "biweekly" ? "Biweekly" : "Monthly";
}
