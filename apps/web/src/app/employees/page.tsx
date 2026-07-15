"use client";

import {
  buildEmployeeDirectorySearchText,
  formatJobLevel,
  getEmployeeAvatarInitials,
  getEmployeeDisplayName,
  getEmployeeManagerName,
  getEmployeeStatutoryAssignmentContext,
  formatStatutoryRequiredField,
  usePayrollStore,
} from "@demo-payroll/store";
import { Button, CreateEmployeeDrawer } from "@demo-payroll/ui";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { seedDemoData } from "@/lib/demo-seed";
import { resolveReadOnlyWorkspaceMessage } from "@/lib/workspace-surface";

export default function EmployeesPage() {
  const store = usePayrollStore();
  const {
    employees,
    statutoryProfileTemplates,
    employeeStatutoryAssignments,
    organizationSettings,
    appDataHydrated,
    runtimeCapabilities,
    createEmployee,
  } = store;
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false);
  const router = useRouter();
  const isEditableWorkspace = runtimeCapabilities.canMutateData;
  const currentUserId = runtimeCapabilities.currentUser?.uid ?? "SYSTEM_USER";
  const readOnlyReason = resolveReadOnlyWorkspaceMessage(runtimeCapabilities);

  useEffect(() => {
    if (appDataHydrated) {
      seedDemoData(store);
    }
  }, [appDataHydrated, store]);

  const filteredEmployees = useMemo(() => {
    const query = searchQuery.toLowerCase();

    return Object.values(employees).filter((employee) => {
      const statutoryContext = getEmployeeStatutoryAssignmentContext(
        employee,
        statutoryProfileTemplates,
        employeeStatutoryAssignments,
        new Date().toISOString().slice(0, 10),
        new Date().toISOString().slice(0, 10)
      );
      const searchText = [
        buildEmployeeDirectorySearchText(employee),
        statutoryContext.template?.name ?? "",
        statutoryContext.template?.jurisdictionLabel ?? "",
        statutoryContext.readiness,
        statutoryContext.missingRequiredFields.map(formatStatutoryRequiredField).join(" "),
      ]
        .join(" ")
        .toLowerCase();
      const matchesSearch = !query || searchText.includes(query);
      const matchesStatus = statusFilter === "all" || employee.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [employeeStatutoryAssignments, employees, searchQuery, statutoryProfileTemplates, statusFilter]);

  const totalEmployees = Object.keys(employees).length;

  if (!appDataHydrated) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="text-center space-y-1">
          <h2 className="text-xl font-semibold">Loading Employees...</h2>
          <p className="text-muted-foreground text-sm">Restoring the employee directory for this workspace.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7 animate-in fade-in duration-500">
      <div className="surface-shell flex flex-col gap-4 rounded-[1.4rem] px-4 py-5 md:flex-row md:items-center md:justify-between md:rounded-[1.8rem] md:px-6 md:py-6">
        <div>
          <p className="premium-kicker">People operations</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.05em]">{organizationSettings.employeePlural}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Manage your organization&apos;s workforce, reporting lines, and enterprise-ready profile records.
          </p>
        </div>
        <div className="flex w-full flex-col gap-3 md:w-auto md:max-w-sm md:items-end">
          <p className="w-full rounded-[1rem] border border-dashed border-border/70 bg-background/45 px-4 py-3 text-xs leading-5 text-muted-foreground md:w-auto">
            Search by employee number, name, work email, department, division, role, location, or statutory setup.
          </p>
          {isEditableWorkspace ? (
            <Button
              type="button"
              className="w-full md:w-auto"
              onClick={() => setIsCreateDrawerOpen(true)}
            >
              Add Employee
            </Button>
          ) : null}
        </div>
      </div>

      <div className="surface-card flex flex-col gap-4 rounded-[1.3rem] p-4 md:flex-row md:items-center md:rounded-[1.45rem]">
        <div className="relative flex-1">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            placeholder={`Search ${organizationSettings.employeePlural.toLowerCase()} by name, employee number, email, org context, or statutory setup...`}
            className="form-input w-full rounded-[1rem] py-3 pl-10 pr-4 text-sm"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>
        <div className="surface-shell flex w-full flex-wrap items-center gap-2 rounded-[1rem] p-1.5 md:w-auto">
          <FilterButton active={statusFilter === "all"} onClick={() => setStatusFilter("all")} label="All" />
          <FilterButton active={statusFilter === "active"} onClick={() => setStatusFilter("active")} label="Active" />
          <FilterButton active={statusFilter === "inactive"} onClick={() => setStatusFilter("inactive")} label="Inactive" />
        </div>
      </div>

      <div className="space-y-4">
        <div className="space-y-3 md:hidden" data-testid="employee-mobile-list">
          {filteredEmployees.length > 0 ? (
            filteredEmployees.map((employee) => {
              const managerName = getEmployeeManagerName(employee, employees);
              return (
                <button
                  key={employee.id}
                  type="button"
                  onClick={() => router.push(`/employees/${employee.id}`)}
                  className="interactive-tile w-full rounded-[1.2rem] border border-border/70 bg-background/40 p-4 text-left"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/12 bg-primary/10 text-xs font-semibold uppercase text-primary">
                        {getEmployeeAvatarInitials(employee)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold tracking-[-0.02em] text-foreground">
                          {getEmployeeDisplayName(employee)}
                        </p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {employee.employeeNumber} · {employee.workEmail}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={employee.status} />
                  </div>
                  <div className="mt-4 grid gap-3 text-sm text-muted-foreground">
                    <p>{[employee.division, employee.department].filter(Boolean).join(" / ") || employee.department}</p>
                    <p>{employee.role} · {formatJobLevel(employee.jobLevel)}</p>
                    <p>{managerName ? `Manager: ${managerName}` : employee.workLocation ?? "No manager or location set"}</p>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="rounded-[1.2rem] border border-dashed border-border/70 px-4 py-12 text-center text-muted-foreground">
              <p>No employees found matching your criteria.</p>
              {isEditableWorkspace ? (
                <Button
                  type="button"
                  className="mt-4"
                  onClick={() => setIsCreateDrawerOpen(true)}
                >
                  Add Employee
                </Button>
              ) : totalEmployees === 0 ? (
                <p className="mt-4 text-xs leading-5 text-muted-foreground">{readOnlyReason}</p>
              ) : null}
            </div>
          )}
        </div>

        <div className="surface-card table-shell hidden overflow-hidden rounded-[1.5rem] md:block">
        <div className="overflow-x-auto" data-testid="employee-directory-table">
          <table className="data-table w-full text-left text-sm border-collapse">
            <thead>
              <tr className="table-head-row">
                <th className="table-heading px-4 py-3 w-[34%]">Employee</th>
                <th className="table-heading px-4 py-3">Organization</th>
                <th className="table-heading px-4 py-3">Role & Level</th>
                <th className="table-heading px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredEmployees.length > 0 ? (
                filteredEmployees.map((employee) => {
                  const managerName = getEmployeeManagerName(employee, employees);
                  return (
                    <tr
                      key={employee.id}
                      className="interactive-row group cursor-pointer"
                      onClick={() => router.push(`/employees/${employee.id}`)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/12 bg-primary/10 text-xs font-semibold uppercase text-primary">
                            {getEmployeeAvatarInitials(employee)}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-semibold tracking-[-0.02em] text-foreground transition-colors group-hover:text-primary">
                              {getEmployeeDisplayName(employee)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {employee.employeeNumber} · {employee.workEmail}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col text-muted-foreground">
                          <span>{[employee.division, employee.department].filter(Boolean).join(" / ") || employee.department}</span>
                          <span className="text-xs">
                            {managerName ? `Manager: ${managerName}` : employee.workLocation ?? "No manager or location set"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col text-muted-foreground">
                          <span>{employee.role}</span>
                          <span className="text-xs">{formatJobLevel(employee.jobLevel)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={employee.status} />
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-muted-foreground">
                    <div className="flex flex-col items-center gap-4">
                      <p>No employees found matching your criteria.</p>
                      {isEditableWorkspace ? (
                        <Button type="button" onClick={() => setIsCreateDrawerOpen(true)}>
                          Add Employee
                        </Button>
                      ) : totalEmployees === 0 ? (
                        <p className="max-w-sm text-xs leading-5 text-muted-foreground">
                          {readOnlyReason}
                        </p>
                      ) : null}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-border/70 bg-background/40 px-4 py-3">
          <p className="premium-kicker">
            Showing {filteredEmployees.length} of {totalEmployees} {organizationSettings.employeePlural.toLowerCase()}
          </p>
        </div>
        </div>
      </div>

      <CreateEmployeeDrawer
        open={isCreateDrawerOpen}
        onOpenChange={setIsCreateDrawerOpen}
        onCreate={async (employee) => {
          const nextEmployeeId = await createEmployee(employee, currentUserId);
          if (nextEmployeeId) {
            router.push(`/employees/${nextEmployeeId}`);
          }
        }}
        readOnly={!isEditableWorkspace}
        readOnlyReason={readOnlyReason}
      />
    </div>
  );
}

function FilterButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-[0.8rem] px-3 py-1.5 text-xs font-semibold transition-all ${
        active
          ? "surface-card border border-primary/16 text-foreground shadow-[0_12px_24px_var(--glow-soft)]"
          : "border border-transparent text-muted-foreground hover:border-border/70 hover:bg-background/40 hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );
}

function StatusBadge({ status }: { status: "active" | "inactive" }) {
  return (
    <span className={`status-chip ${status === "active" ? "status-chip--success" : "status-chip--draft"}`}>
      <span className="status-chip__dot" />
      {status}
    </span>
  );
}
