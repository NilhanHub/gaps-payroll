"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  buildStatutorySearchText,
  countAssignmentsForTemplate,
  formatEmploymentTypeOption,
  formatStatutoryBasis,
  formatStatutoryCalculationType,
  formatStatutoryCategory,
  formatStatutoryRequiredField,
  hasTemplateHistoricalUsage,
  STATUTORY_BASIS_OPTIONS,
  STATUTORY_CALCULATION_TYPE_OPTIONS,
  STATUTORY_REQUIRED_FIELD_OPTIONS,
  STATUTORY_RULE_CATEGORY_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  usePayrollStore,
  type StatutoryBracket,
  type StatutoryProfileTemplate,
  type StatutoryRule,
} from "@demo-payroll/store";
import { Button, DateField } from "@demo-payroll/ui";
import { seedDemoData } from "@/lib/demo-seed";
import { resolveReadOnlyWorkspaceMessage } from "@/lib/workspace-surface";

function createDefaultRule(order: number): StatutoryRule {
  return {
    id: crypto.randomUUID(),
    label: `Rule ${order}`,
    category: "income-tax",
    calculationType: "percentage",
    basis: "gross-pay",
    employeeShare: 10,
    employerShare: 10,
    thresholdAmount: null,
    capAmount: null,
    roundingPrecision: 2,
    withholdingOrder: order,
    appliesToEmploymentTypes: null,
    minimumAge: null,
    maximumAge: null,
    brackets: null,
  };
}

function createDefaultTemplate(): Omit<StatutoryProfileTemplate, "id"> {
  return {
    name: "New Statutory Profile",
    jurisdictionLabel: "General Jurisdiction",
    code: "NEW-STATUTORY",
    status: "draft",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: null,
    requiredEmployeeFields: ["employmentType", "workLocation"],
    rules: [createDefaultRule(1)],
    notes: "",
  };
}

function cloneTemplate(template: StatutoryProfileTemplate): StatutoryProfileTemplate {
  return JSON.parse(JSON.stringify(template)) as StatutoryProfileTemplate;
}

function StatutoryProfilesPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const store = usePayrollStore();
  const {
    statutoryProfileTemplates,
    employeeStatutoryAssignments,
    payrollEntries,
    appDataHydrated,
    createStatutoryProfileTemplate,
    updateStatutoryProfileTemplate,
    archiveStatutoryProfileTemplate,
    duplicateStatutoryProfileTemplate,
    deleteStatutoryProfileTemplate,
    flushPendingPersistence,
    runtimeCapabilities,
  } = store;
  const isReadOnly = !runtimeCapabilities.canMutateData;
  const readOnlyReason = resolveReadOnlyWorkspaceMessage(runtimeCapabilities);

  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState<StatutoryProfileTemplate | null>(null);
  const [isPersistingProfile, setIsPersistingProfile] = useState(false);

  useEffect(() => {
    if (appDataHydrated) {
      seedDemoData(store);
    }
  }, [appDataHydrated, store]);

  const templates = useMemo(
    () =>
      Object.values(statutoryProfileTemplates).sort((left, right) =>
        left.name.localeCompare(right.name)
      ),
    [statutoryProfileTemplates]
  );

  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return templates;
    }

    return templates.filter((template) =>
      buildStatutorySearchText(
        template,
        countAssignmentsForTemplate(template.id, employeeStatutoryAssignments)
      ).includes(query)
    );
  }, [employeeStatutoryAssignments, searchQuery, templates]);

  const selectedProfileId =
    searchParams.get("profile") ??
    filteredTemplates[0]?.id ??
    templates[0]?.id ??
    null;
  const selectedTemplate = selectedProfileId ? statutoryProfileTemplates[selectedProfileId] ?? null : null;
  const activeDraft =
    draft && selectedTemplate && draft.id === selectedTemplate.id
      ? draft
      : selectedTemplate
        ? cloneTemplate(selectedTemplate)
        : null;

  const updateDraft = (
    updater: (current: StatutoryProfileTemplate | null) => StatutoryProfileTemplate | null
  ) => {
    setDraft((current) => {
      const base =
        current && selectedTemplate && current.id === selectedTemplate.id
          ? current
          : selectedTemplate
            ? cloneTemplate(selectedTemplate)
            : null;
      return updater(base);
    });
  };

  const syncSelectedProfile = (profileId: string | null) => {
    const nextParams = new URLSearchParams(searchParams.toString());
    if (profileId) {
      nextParams.set("profile", profileId);
    } else {
      nextParams.delete("profile");
    }

    const query = nextParams.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  const handleCreate = async () => {
    if (isPersistingProfile) {
      return;
    }

    setIsPersistingProfile(true);
    const id = createStatutoryProfileTemplate(createDefaultTemplate(), "statutory-workspace");
    try {
      await flushPendingPersistence();
      if (id) {
        syncSelectedProfile(id);
      }
    } finally {
      setIsPersistingProfile(false);
    }
  };

  const handleDuplicate = async () => {
    if (!selectedTemplate || isPersistingProfile) {
      return;
    }

    setIsPersistingProfile(true);
    const duplicateId = duplicateStatutoryProfileTemplate(
      selectedTemplate.id,
      "statutory-workspace"
    );
    try {
      await flushPendingPersistence();
      if (duplicateId) {
        syncSelectedProfile(duplicateId);
      }
    } finally {
      setIsPersistingProfile(false);
    }
  };

  const canDelete =
    !!selectedTemplate &&
    selectedTemplate.status === "draft" &&
    countAssignmentsForTemplate(selectedTemplate.id, employeeStatutoryAssignments) === 0 &&
    !hasTemplateHistoricalUsage(selectedTemplate.id, payrollEntries);

  const handleDeleteOrArchive = async () => {
    if (!selectedTemplate || isPersistingProfile) {
      return;
    }

    setIsPersistingProfile(true);
    try {
      if (canDelete) {
        deleteStatutoryProfileTemplate(selectedTemplate.id, "statutory-workspace");
        await flushPendingPersistence();
        const remainingTemplate = templates.find((template) => template.id !== selectedTemplate.id);
        syncSelectedProfile(remainingTemplate?.id ?? null);
        return;
      }

      archiveStatutoryProfileTemplate(selectedTemplate.id, "statutory-workspace");
      await flushPendingPersistence();
    } finally {
      setIsPersistingProfile(false);
    }
  };

  const handleSave = async () => {
    if (!activeDraft || !selectedTemplate || isPersistingProfile) {
      return;
    }

    setIsPersistingProfile(true);
    try {
      updateStatutoryProfileTemplate(selectedTemplate.id, activeDraft, "statutory-workspace");
      await flushPendingPersistence();
    } finally {
      setIsPersistingProfile(false);
    }
  };

  if (!appDataHydrated) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="space-y-1 text-center">
          <h2 className="text-xl font-semibold">Loading Statutory Profiles...</h2>
          <p className="text-sm text-muted-foreground">
            Restoring statutory templates and employee assignments for this workspace.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7 animate-in fade-in duration-500">
      <div className="surface-shell flex flex-col gap-4 rounded-[1.4rem] px-4 py-5 md:flex-row md:items-center md:justify-between md:rounded-[1.8rem] md:px-6 md:py-6">
        <div>
          <p className="premium-kicker">Payroll compliance design</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.05em]">Statutory Profiles</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Build reusable statutory templates once, assign them to employees, and let payroll runs snapshot the exact statutory outcome without hardcoding any country pack.
          </p>
        </div>
        <div className="flex w-full flex-col items-stretch gap-3 md:w-auto md:flex-row md:items-center">
          <span className="rounded-[1rem] border border-dashed border-border/70 bg-background/45 px-4 py-3 text-xs leading-5 text-muted-foreground">
            {templates.filter((template) => template.status === "active").length} active profiles ·{" "}
            {Object.keys(employeeStatutoryAssignments).length} employee assignments
          </span>
          {isReadOnly ? (
            <span className="tone-warning-surface rounded-[1rem] px-4 py-3 text-xs leading-5">
              {readOnlyReason}
            </span>
          ) : null}
          <Button onClick={handleCreate} disabled={isReadOnly || isPersistingProfile} className="w-full md:w-auto">
            {isPersistingProfile ? "Saving..." : "New Statutory Profile"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]" data-testid="statutory-mobile-stack">
        <aside className="surface-shell rounded-[1.6rem] p-4">
          <div className="space-y-4">
            <div className="relative">
              <svg
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="text"
                className="form-input w-full rounded-[1rem] py-3 pl-10 pr-4 text-sm"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by profile, rule, or jurisdiction..."
              />
            </div>

            <div className="space-y-3">
              {filteredTemplates.map((template) => {
                const assignmentCount = countAssignmentsForTemplate(
                  template.id,
                  employeeStatutoryAssignments
                );
                const active = template.id === selectedProfileId;

                return (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => syncSelectedProfile(template.id)}
                    className={`w-full rounded-[1.2rem] border p-4 text-left transition-all ${
                      active
                        ? "surface-card border-primary/20 bg-primary/10 text-foreground shadow-[0_18px_32px_var(--glow-soft)]"
                        : "interactive-tile border-border/60 bg-background/35 text-foreground hover:border-primary/14 hover:bg-background/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold tracking-[-0.02em]">{template.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {template.jurisdictionLabel} · {template.code}
                        </p>
                      </div>
                      <span className={`status-chip ${
                        template.status === "active"
                          ? "status-chip--approved"
                          : template.status === "archived"
                            ? "status-chip--draft"
                            : "status-chip--review"
                      }`}>
                        <span className="status-chip__dot" />
                        {template.status}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="deduction-chip">{template.rules.length} rules</span>
                      <span className="deduction-chip">{assignmentCount} assignments</span>
                    </div>
                  </button>
                );
              })}

              {filteredTemplates.length === 0 ? (
                <div className="surface-card rounded-[1.2rem] border border-dashed border-border/70 px-4 py-8 text-center text-sm text-muted-foreground">
                  No statutory profiles match this search yet.
                </div>
              ) : null}
            </div>
          </div>
        </aside>

        <section className="space-y-6">
          {activeDraft ? (
            <>
              <fieldset disabled={isReadOnly} className="space-y-6 disabled:opacity-70">
              <div className="surface-card rounded-[1.4rem] p-4 sm:rounded-[1.7rem] sm:p-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold tracking-[-0.04em]">{activeDraft.name}</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {activeDraft.jurisdictionLabel} · {activeDraft.code} · {activeDraft.rules.length} statutory rule
                      {activeDraft.rules.length === 1 ? "" : "s"} ·{" "}
                      {countAssignmentsForTemplate(activeDraft.id, employeeStatutoryAssignments)} active assignments
                    </p>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <Button variant="ghost" onClick={handleDuplicate} disabled={isReadOnly || isPersistingProfile} className="w-full sm:w-auto">
                      Duplicate
                    </Button>
                    <Button variant="ghost" onClick={handleDeleteOrArchive} disabled={isReadOnly || isPersistingProfile} className="w-full sm:w-auto">
                      {canDelete ? "Delete Draft" : "Archive Profile"}
                    </Button>
                    <Button onClick={handleSave} disabled={isReadOnly || isPersistingProfile} className="w-full sm:w-auto">
                      {isPersistingProfile ? "Saving..." : "Save Profile"}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-6">
                  <ProfileSetupCard draft={activeDraft} setDraft={updateDraft} />
                  <RuleBuilderCard draft={activeDraft} setDraft={updateDraft} />
                </div>
                <div className="space-y-6">
                  <ProfileSnapshotCard draft={activeDraft} assignmentCount={countAssignmentsForTemplate(activeDraft.id, employeeStatutoryAssignments)} />
                  <AssignmentImpactCard
                    draft={activeDraft}
                    assignmentCount={countAssignmentsForTemplate(activeDraft.id, employeeStatutoryAssignments)}
                    hasHistoricalUsage={hasTemplateHistoricalUsage(activeDraft.id, payrollEntries)}
                    canDelete={canDelete}
                  />
                </div>
              </div>
              </fieldset>
            </>
          ) : (
            <div className="surface-card rounded-[1.7rem] border border-dashed border-border/70 px-6 py-16 text-center">
              <h2 className="text-xl font-semibold">No statutory profile selected</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Create your first statutory profile template to start assigning country-agnostic statutory logic to employees.
              </p>
              <div className="mt-6">
                <Button onClick={handleCreate} disabled={isReadOnly || isPersistingProfile}>
                  {isPersistingProfile ? "Saving..." : "Create Statutory Profile"}
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function StatutoryProfilesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[50vh] items-center justify-center">
          <div className="space-y-1 text-center">
            <h2 className="text-xl font-semibold">Loading Statutory Profiles...</h2>
            <p className="text-sm text-muted-foreground">
              Restoring statutory templates and employee assignments for this workspace.
            </p>
          </div>
        </div>
      }
    >
      <StatutoryProfilesPageContent />
    </Suspense>
  );
}

function TextField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="form-group">
      <span className="form-label">{label}</span>
      <input className="form-input" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="form-group">
      <span className="form-label">{label}</span>
      <select className="form-select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function StatLine({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="premium-kicker">{label}</p>
      <p className="mt-2 text-sm font-medium tracking-[-0.02em]">{value}</p>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  step = "0.01",
}: {
  label: string;
  value: number | string;
  onChange: (value: number | "") => void;
  step?: string;
}) {
  return (
    <label className="form-group">
      <span className="form-label">{label}</span>
      <input
        type="number"
        className="form-input"
        value={value}
        step={step}
        onChange={(event) =>
          onChange(event.target.value === "" ? "" : Number(event.target.value))
        }
      />
    </label>
  );
}

function ProfileSetupCard({
  draft,
  setDraft,
}: {
  draft: StatutoryProfileTemplate;
  setDraft: (
    updater: (current: StatutoryProfileTemplate | null) => StatutoryProfileTemplate | null
  ) => void;
}) {
  return (
    <div className="surface-card rounded-[1.5rem] p-6">
      <div className="mb-5">
        <h3 className="text-lg font-semibold tracking-[-0.02em]">Profile Setup</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Define the reusable template metadata, effective window, and readiness requirements.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TextField
          label="Profile Name"
          value={draft.name}
          onChange={(value) => setDraft((current) => (current ? { ...current, name: value } : current))}
        />
        <TextField
          label="Code"
          value={draft.code}
          onChange={(value) =>
            setDraft((current) => (current ? { ...current, code: value.toUpperCase() } : current))
          }
        />
        <TextField
          label="Jurisdiction Label"
          value={draft.jurisdictionLabel}
          onChange={(value) =>
            setDraft((current) => (current ? { ...current, jurisdictionLabel: value } : current))
          }
        />
        <SelectField
          label="Status"
          value={draft.status}
          options={[
            { value: "draft", label: "Draft" },
            { value: "active", label: "Active" },
            { value: "archived", label: "Archived" },
          ]}
          onChange={(value) =>
            setDraft((current) =>
              current ? { ...current, status: value as StatutoryProfileTemplate["status"] } : current
            )
          }
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <DateField
          id="template-effective-from"
          label="Effective From"
          value={draft.effectiveFrom}
          onChange={(value) => setDraft((current) => (current ? { ...current, effectiveFrom: value } : current))}
          required
        />
        <DateField
          id="template-effective-to"
          label="Effective To"
          value={draft.effectiveTo ?? ""}
          onChange={(value) =>
            setDraft((current) => (current ? { ...current, effectiveTo: value || null } : current))
          }
          min={draft.effectiveFrom || undefined}
        />
      </div>

      <div className="mt-5">
        <p className="text-sm font-semibold">Required Employee Fields</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          These are checked when the template is assigned. Missing fields raise readiness alerts instead of blocking payroll.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {STATUTORY_REQUIRED_FIELD_OPTIONS.map((field) => {
            const checked = draft.requiredEmployeeFields.includes(field.value);
            return (
              <label
                key={field.value}
                className={`flex items-center gap-3 rounded-[1rem] border px-3 py-3 text-sm ${
                  checked ? "border-primary/20 bg-primary/10" : "border-border/70 bg-background/35"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setDraft((current) =>
                      current
                        ? {
                            ...current,
                            requiredEmployeeFields: checked
                              ? current.requiredEmployeeFields.filter((value) => value !== field.value)
                              : [...current.requiredEmployeeFields, field.value],
                          }
                        : current
                    )
                  }
                />
                <span>{field.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <label className="text-sm font-semibold" htmlFor="template-notes">
          Notes
        </label>
        <textarea
          id="template-notes"
          rows={4}
          className="form-input mt-3 min-h-[7rem] w-full rounded-[1rem] px-4 py-3 text-sm"
          value={draft.notes ?? ""}
          onChange={(event) =>
            setDraft((current) => (current ? { ...current, notes: event.target.value } : current))
          }
        />
      </div>
    </div>
  );
}

function ProfileSnapshotCard({
  draft,
  assignmentCount,
}: {
  draft: StatutoryProfileTemplate;
  assignmentCount: number;
}) {
  return (
    <div className="surface-card rounded-[1.5rem] p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold tracking-[-0.02em]">Profile Snapshot</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          A compact operational summary of the profile you are editing.
        </p>
      </div>
      <div className="space-y-4">
        <StatLine label="Status" value={draft.status} />
        <StatLine label="Effective Window" value={`${draft.effectiveFrom} -> ${draft.effectiveTo ?? "Open"}`} />
        <StatLine
          label="Required Fields"
          value={draft.requiredEmployeeFields.map(formatStatutoryRequiredField).join(", ") || "None"}
        />
        <StatLine
          label="Rule Mix"
          value={draft.rules.map((rule) => formatStatutoryCalculationType(rule.calculationType)).join(", ")}
        />
        <StatLine label="Assignments" value={String(assignmentCount)} />
      </div>
    </div>
  );
}

function AssignmentImpactCard({
  draft,
  assignmentCount,
  hasHistoricalUsage,
  canDelete,
}: {
  draft: StatutoryProfileTemplate;
  assignmentCount: number;
  hasHistoricalUsage: boolean;
  canDelete: boolean;
}) {
  return (
    <div className="surface-card rounded-[1.5rem] p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold tracking-[-0.02em]">Assignment Impact</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Archive instead of delete once a profile is assigned or used in payroll history.
        </p>
      </div>
      <div className="space-y-4">
        <StatLine label="Active Assignments" value={String(assignmentCount)} />
        <StatLine label="Historical Usage" value={hasHistoricalUsage ? "Used in payroll history" : "Not used in payroll history"} />
        <StatLine label="Delete Eligible" value={canDelete ? "Yes" : "No"} />
        <StatLine label="Profile Code" value={draft.code} />
      </div>
    </div>
  );
}

function RuleBuilderCard({
  draft,
  setDraft,
}: {
  draft: StatutoryProfileTemplate;
  setDraft: (
    updater: (current: StatutoryProfileTemplate | null) => StatutoryProfileTemplate | null
  ) => void;
}) {
  return (
    <div className="surface-card rounded-[1.3rem] p-4 sm:rounded-[1.5rem] sm:p-6">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold tracking-[-0.02em]">Rule Builder</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Use fixed, percentage, or bracketed rules with optional thresholds, caps, employment filters, and employer-share costing.
          </p>
        </div>
        <Button
          variant="secondary"
          className="w-full sm:w-auto"
          onClick={() =>
            setDraft((current) =>
              current
                ? { ...current, rules: [...current.rules, createDefaultRule(current.rules.length + 1)] }
                : current
            )
          }
        >
          Add Rule
        </Button>
      </div>

      <div className="space-y-5">
        {draft.rules.map((rule, index) => (
          <RuleEditorCard
            key={rule.id}
            rule={rule}
            index={index}
            onChange={(nextRule) =>
              setDraft((current) =>
                current
                  ? {
                      ...current,
                      rules: current.rules.map((candidate) =>
                        candidate.id === rule.id ? nextRule : candidate
                      ),
                    }
                  : current
              )
            }
            onRemove={() =>
              setDraft((current) =>
                current
                  ? { ...current, rules: current.rules.filter((candidate) => candidate.id !== rule.id) }
                  : current
              )
            }
          />
        ))}
      </div>
    </div>
  );
}

function RuleEditorCard({
  rule,
  index,
  onChange,
  onRemove,
}: {
  rule: StatutoryRule;
  index: number;
  onChange: (rule: StatutoryRule) => void;
  onRemove: () => void;
}) {
  return (
    <div className="rounded-[1.25rem] border border-border/70 bg-background/35 p-5">
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="premium-kicker">Rule {index + 1}</p>
          <h4 className="mt-1 text-base font-semibold tracking-[-0.02em]">{rule.label}</h4>
        </div>
        <Button variant="ghost" onClick={onRemove} className="w-full sm:w-auto">
          Remove
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TextField label="Rule Label" value={rule.label} onChange={(value) => onChange({ ...rule, label: value })} />
        <SelectField
          label="Category"
          value={rule.category}
          options={STATUTORY_RULE_CATEGORY_OPTIONS.map((value) => ({
            value,
            label: formatStatutoryCategory(value),
          }))}
          onChange={(value) => onChange({ ...rule, category: value as StatutoryRule["category"] })}
        />
        <SelectField
          label="Calculation Type"
          value={rule.calculationType}
          options={STATUTORY_CALCULATION_TYPE_OPTIONS.map((value) => ({
            value,
            label: formatStatutoryCalculationType(value),
          }))}
          onChange={(value) =>
            onChange({
              ...rule,
              calculationType: value as StatutoryRule["calculationType"],
              brackets:
                value === "bracketed"
                  ? rule.brackets ?? [{ upTo: 1000, employeeRate: 10, employerRate: 10 }]
                  : null,
            })
          }
        />
        <SelectField
          label="Basis"
          value={rule.basis}
          options={STATUTORY_BASIS_OPTIONS.map((value) => ({
            value,
            label: formatStatutoryBasis(value),
          }))}
          onChange={(value) => onChange({ ...rule, basis: value as StatutoryRule["basis"] })}
        />
        <NumberField label="Employee Share" value={rule.employeeShare} onChange={(value) => onChange({ ...rule, employeeShare: value === "" ? 0 : value })} />
        <NumberField label="Employer Share" value={rule.employerShare} onChange={(value) => onChange({ ...rule, employerShare: value === "" ? 0 : value })} />
        <NumberField label="Threshold Amount" value={rule.thresholdAmount ?? ""} onChange={(value) => onChange({ ...rule, thresholdAmount: value === "" ? null : value })} />
        <NumberField label="Cap Amount" value={rule.capAmount ?? ""} onChange={(value) => onChange({ ...rule, capAmount: value === "" ? null : value })} />
        <NumberField label="Rounding Precision" value={rule.roundingPrecision ?? 2} step="1" onChange={(value) => onChange({ ...rule, roundingPrecision: value === "" ? 2 : value })} />
        <NumberField label="Withholding Order" value={rule.withholdingOrder ?? 0} step="1" onChange={(value) => onChange({ ...rule, withholdingOrder: value === "" ? 0 : value })} />
        <NumberField label="Minimum Age" value={rule.minimumAge ?? ""} step="1" onChange={(value) => onChange({ ...rule, minimumAge: value === "" ? null : value })} />
        <NumberField label="Maximum Age" value={rule.maximumAge ?? ""} step="1" onChange={(value) => onChange({ ...rule, maximumAge: value === "" ? null : value })} />
      </div>

      <div className="mt-5">
        <p className="text-sm font-semibold">Applies To Employment Types</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {EMPLOYMENT_TYPE_OPTIONS.map((employmentType) => {
            const checked = rule.appliesToEmploymentTypes?.includes(employmentType) ?? false;
            return (
              <label
                key={employmentType}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  checked
                    ? "border-primary/20 bg-primary/10 text-foreground"
                    : "border-border/70 bg-background/35 text-muted-foreground"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() =>
                    onChange({
                      ...rule,
                      appliesToEmploymentTypes: checked
                        ? (rule.appliesToEmploymentTypes ?? []).filter((value) => value !== employmentType)
                        : [...(rule.appliesToEmploymentTypes ?? []), employmentType],
                    })
                  }
                />
                {formatEmploymentTypeOption(employmentType)}
              </label>
            );
          })}
        </div>
      </div>

      {rule.calculationType === "bracketed" ? (
        <div className="mt-5">
          <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold">Bracket Rows</p>
            <Button
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() =>
                onChange({
                  ...rule,
                  brackets: [...(rule.brackets ?? []), { upTo: null, employeeRate: 0, employerRate: 0 }],
                })
              }
            >
              Add Bracket
            </Button>
          </div>
          <div className="space-y-3">
            {(rule.brackets ?? []).map((bracket, bracketIndex) => (
              <BracketRow
                key={`${rule.id}-${bracketIndex}`}
                bracket={bracket}
                onChange={(nextBracket) =>
                  onChange({
                    ...rule,
                    brackets: (rule.brackets ?? []).map((candidate, candidateIndex) =>
                      candidateIndex === bracketIndex ? nextBracket : candidate
                    ),
                  })
                }
                onRemove={() =>
                  onChange({
                    ...rule,
                    brackets: (rule.brackets ?? []).filter((_, candidateIndex) => candidateIndex !== bracketIndex),
                  })
                }
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function BracketRow({
  bracket,
  onChange,
  onRemove,
}: {
  bracket: StatutoryBracket;
  onChange: (bracket: StatutoryBracket) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 rounded-[1rem] border border-border/70 bg-background/25 p-4 md:grid-cols-[1fr_1fr_1fr_auto]">
      <NumberField label="Up To" value={bracket.upTo ?? ""} onChange={(value) => onChange({ ...bracket, upTo: value === "" ? null : value })} />
      <NumberField label="Employee Rate" value={bracket.employeeRate} onChange={(value) => onChange({ ...bracket, employeeRate: value === "" ? 0 : value })} />
      <NumberField label="Employer Rate" value={bracket.employerRate} onChange={(value) => onChange({ ...bracket, employerRate: value === "" ? 0 : value })} />
      <div className="flex items-end">
        <Button variant="ghost" onClick={onRemove} className="w-full md:w-auto">
          Remove
        </Button>
      </div>
    </div>
  );
}
