/**
 * Normalized entity types for the Payroll SaaS Store.
 */

import type {
  StatutoryBasis,
  StatutoryBracket,
  StatutoryCalculationType,
  StatutoryRuleCategory,
} from "@demo-payroll/core";

export type {
  StatutoryBasis,
  StatutoryBracket,
  StatutoryCalculationType,
  StatutoryRuleCategory,
} from "@demo-payroll/core";

export interface Employee {
  id: string;
  employeeNumber: string;
  legalFirstName: string;
  legalLastName: string;
  preferredName?: string | null;
  workEmail: string;
  personalEmail?: string | null;
  phone?: string | null;
  status: 'active' | 'inactive';
  department: string;
  division?: string | null;
  role: string;
  jobLevel: JobLevel;
  managerEmployeeId?: string | null;
  workLocation?: string | null;
  employmentType?: EmploymentType | null;
  standardHoursPerWeek?: number | null;
  startDate: string;
  endDate?: string | null;
  dateOfBirth?: string | null;
  governmentId: GovernmentId;
  address: Address;
}

export type EmployeeUpdates = Omit<Partial<Employee>, 'governmentId' | 'address'> & {
  governmentId?: Partial<GovernmentId>;
  address?: Partial<Address>;
};

export interface GovernmentId {
  type: GovernmentIdType | null;
  value: string | null;
}

export interface Address {
  line1: string | null;
  line2: string | null;
  city: string | null;
  stateOrRegion: string | null;
  postalCode: string | null;
  countryOrRegion: string | null;
}

export interface CompProfile {
  employeeId: string;
  baseSalary: number;
  payFrequency: 'monthly' | 'biweekly';
  currency: string;
}

export interface Deduction {
  id: string;
  employeeId: string;
  name: string;
  amount: number;
  type: 'fixed' | 'percentage';
  frequency: 'recurring' | 'one-time';
  status?: 'pending' | 'applied';
  appliedPayrollRunId?: string;
  appliedAt?: string;
}

export interface Adjustment {
  id: string;
  employeeId: string;
  name: string;
  amount: number;
  type: 'bonus' | 'reimbursement';
  status: 'pending' | 'applied';
}

export interface PayrollRun {
  id: string;
  periodStart: string;
  periodEnd: string;
  status: 'draft' | 'review' | 'approved' | 'completed';
  createdAt: string;
  updatedAt: string;
}

export type StatutoryProfileTemplateStatus = "draft" | "active" | "archived";
export type StatutoryAssignmentStatus = "active" | "scheduled" | "expired";
export type StatutoryRequiredEmployeeField =
  | "dateOfBirth"
  | "governmentId"
  | "address.countryOrRegion"
  | "workLocation"
  | "employmentType";

export interface StatutoryRule {
  id: string;
  label: string;
  category: StatutoryRuleCategory;
  calculationType: StatutoryCalculationType;
  basis: StatutoryBasis;
  employeeShare: number;
  employerShare: number;
  thresholdAmount?: number | null;
  capAmount?: number | null;
  roundingPrecision?: number | null;
  withholdingOrder?: number | null;
  appliesToEmploymentTypes?: EmploymentType[] | null;
  minimumAge?: number | null;
  maximumAge?: number | null;
  brackets?: StatutoryBracket[] | null;
}

export interface StatutoryProfileTemplate {
  id: string;
  name: string;
  jurisdictionLabel: string;
  code: string;
  status: StatutoryProfileTemplateStatus;
  effectiveFrom: string;
  effectiveTo?: string | null;
  requiredEmployeeFields: StatutoryRequiredEmployeeField[];
  rules: StatutoryRule[];
  notes?: string | null;
}

export interface EmployeeStatutoryAssignment {
  id: string;
  employeeId: string;
  statutoryProfileTemplateId: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  status: StatutoryAssignmentStatus;
}

export interface PayrollEntryDeductionSnapshot {
  id: string;
  name: string;
  amount: number;
  classification: "voluntary" | "statutory";
  payer: "employee" | "employer";
  sourceType: 'recurring' | 'one-time' | 'statutory-profile';
  sourceDeductionId?: string;
  sourceStatutoryTemplateId?: string;
  sourceStatutoryRuleId?: string;
  category?: StatutoryRuleCategory;
}

export interface PayrollEntry {
  id: string;
  payrollRunId: string;
  employeeId: string;
  grossPay: number;
  netPay: number;
  totalDeductions: number;
  totalVoluntaryDeductions: number;
  totalEmployeeStatutoryDeductions: number;
  totalEmployerStatutoryContributions: number;
  deductionBreakdown: PayrollEntryDeductionSnapshot[];
  status: 'draft' | 'review' | 'approved' | 'completed';
}

export interface PayrollAlert {
  id: string;
  type:
    | 'negative-net'
    | 'unusual-variance'
    | 'missing-comp'
    | 'missing-statutory-profile'
    | 'incomplete-statutory-profile';
  severity: 'critical' | 'warning';
  entityId: string; // Employee or PayrollEntry
  entityType: 'employee' | 'payroll-entry';
  message: string;
  acknowledged: boolean;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  userId: string;
  action: string;
  entityId: string;
  entityType: string;
  changeSummary: string;
}

export type ThemeMode = 'light' | 'dark';
export type AccentPalette = 'indigo' | 'emerald' | 'amber' | 'rose' | 'ocean';
export type SurfaceContrast = 'soft' | 'balanced' | 'strong';
export type CardChrome = 'solid' | 'glass' | 'outline';
export type RadiusScale = 'soft' | 'rounded' | 'sharp';
export type ContentWidth = 'normal' | 'wide';
export type TableDensity = 'comfortable' | 'compact';
export type MotionLevel = 'full' | 'reduced';
export type BackgroundOrnaments = 'on' | 'off';
export type ButtonEmphasis = 'soft' | 'bold';
export type CurrencyDisplay = 'symbol' | 'code';
export type DateFormatStyle = 'month-day-year' | 'day-month-year' | 'year-month-day';
export type PayPeriodLabelStyle = 'verbose' | 'compact';
export type NumberGrouping = 'grouped' | 'plain';
export type NegativeNumberFormat = 'minus' | 'parentheses';
export type MonthStyle = 'short' | 'long';
export type DashboardPaydayFormat = 'absolute' | 'relative';
export type NewRunCadence = 'monthly' | 'biweekly';
export type DraftRecomputePolicy = 'replace' | 'manual';
export type EmployeeInclusionRule = 'include-overlap' | 'active-only';
export type AuditTimeStyle = 'absolute' | 'relative';
export type AuditSummaryStyle = 'verbose' | 'concise';
export type SeverityLevel = 'warning' | 'critical';
export type LandingPage = 'dashboard' | 'employees' | 'payroll-runs' | 'statutory-profiles' | 'settings';
export type SidePanelOrder = 'alerts-first' | 'audit-first';
export type LogoMode = 'wordmark' | 'monogram' | 'remote-logo';
export type JobLevel =
  | 'intern'
  | 'associate'
  | 'individual'
  | 'senior'
  | 'lead'
  | 'manager'
  | 'senior-manager'
  | 'director'
  | 'senior-director'
  | 'executive';
export type EmploymentType = 'full-time' | 'part-time' | 'contract' | 'temporary' | 'intern';
export type GovernmentIdType = 'passport' | 'national-id' | 'residence-id' | 'tax-id' | 'other';
export type SettingsScope = 'organization' | 'personal' | 'all';
export type WorkspaceRole = "owner" | "admin" | "payroll-manager" | "viewer";
export type PayrollRuntimeAuthStatus = "anonymous" | "authenticated";
export type PayrollRuntimeAccessState =
  | "local-demo"
  | "public-demo"
  | "no-workspace-access"
  | "workspace-readonly"
  | "workspace-editable";
export type OrganizationSettingsTab =
  | 'organization'
  | 'brand-appearance'
  | 'regional-money'
  | 'payroll-defaults'
  | 'workflow-approvals'
  | 'alerts-audit';
export type PersonalSettingsTab = 'workspace';
export type SettingsTab = OrganizationSettingsTab | PersonalSettingsTab;

export interface OrganizationSettings {
  companyName: string;
  workspaceLabel: string;
  environmentLabel: string;
  adminDisplayName: string;
  adminRoleLabel: string;
  employeePlural: string;
  payrollSingular: string;
  payrollPlural: string;
  dashboardWelcomeCopy: string;
  logoMode: LogoMode;
  logoSource: string;
  themeMode: ThemeMode;
  accentPalette: AccentPalette;
  surfaceContrast: SurfaceContrast;
  cardChrome: CardChrome;
  radiusScale: RadiusScale;
  contentWidth: ContentWidth;
  tableDensity: TableDensity;
  motionLevel: MotionLevel;
  backgroundOrnaments: BackgroundOrnaments;
  buttonEmphasis: ButtonEmphasis;
  locale: string;
  timezone: string;
  defaultCurrency: string;
  currencyDisplay: CurrencyDisplay;
  dateFormat: DateFormatStyle;
  payPeriodLabelStyle: PayPeriodLabelStyle;
  numberGrouping: NumberGrouping;
  moneyDecimals: number;
  negativeNumberFormat: NegativeNumberFormat;
  monthStyle: MonthStyle;
  dashboardPaydayFormat: DashboardPaydayFormat;
  defaultPayFrequency: CompProfile['payFrequency'];
  defaultCompCurrency: string;
  salaryInputStep: number;
  newRunCadence: NewRunCadence;
  periodAnchorDay: number;
  autoOpenNewRunAfterCreate: boolean;
  autoComputeAfterCreate: boolean;
  draftRecomputePolicy: DraftRecomputePolicy;
  autoApplyPendingOneTimeDeductions: boolean;
  employeeInclusionRule: EmployeeInclusionRule;
  grossRoundingPrecision: number;
  deductionRoundingPrecision: number;
  confirmCompute: boolean;
  confirmSubmit: boolean;
  confirmApprove: boolean;
  confirmComplete: boolean;
  requireEntriesBeforeSubmit: boolean;
  autoCompleteOnApprove: boolean;
  showAlertsPanel: boolean;
  showAuditPanel: boolean;
  sidePanelOrder: SidePanelOrder;
  stickyApprovalBar: boolean;
  showLockBadges: boolean;
  auditActorLabel: string;
  enableMissingCompAlerts: boolean;
  enableUnusualVarianceAlerts: boolean;
  enableMissingStatutoryAlerts: boolean;
  enableIncompleteStatutoryAlerts: boolean;
  varianceThreshold: number;
  missingCompSeverity: SeverityLevel;
  unusualVarianceSeverity: SeverityLevel;
  statutoryAlertSeverity: SeverityLevel;
  showDashboardAlerts: boolean;
  showRunDetailAlerts: boolean;
  criticalAlertsFirst: boolean;
  auditTimeStyle: AuditTimeStyle;
  auditSummaryStyle: AuditSummaryStyle;
  logSettingsChanges: boolean;
  showAuditActorChip: boolean;
}

export interface PersonalSettings {
  landingPage: LandingPage;
  rememberLastSettingsTab: boolean;
  compactSidebar: boolean;
  showDashboardStats: boolean;
  showRecentRuns: boolean;
  showShortcuts: boolean;
  defaultAlertsCollapsed: boolean;
  defaultAuditCollapsed: boolean;
  stickyTableHeaders: boolean;
  breadcrumbDepth: 1 | 2 | 3;
  pageTransitions: boolean;
  rowHoverEmphasis: 'subtle' | 'high';
}

export interface SettingsAuditEvent {
  scope: Exclude<SettingsScope, 'all'>;
  changedKeys: string[];
  userId: string;
}

export interface PayrollRuntimeUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
}

export type PayrollRuntimeMode =
  | "local-demo"
  | "firebase-readonly-staging"
  | "firebase-auth";
export type PayrollRuntimePersistenceStatus = "idle" | "persisting" | "error";
export type PayrollWorkspaceSource =
  | "browser-local-storage"
  | "firestore-staging"
  | "firestore-public-demo"
  | "firestore-private-workspace";

export interface PayrollRuntimeCapabilities {
  runtimeMode: PayrollRuntimeMode;
  workspaceSource: PayrollWorkspaceSource;
  canMutateData: boolean;
  canAcknowledgeAlerts: boolean;
  readOnlyReason: string | null;
  authStatus: PayrollRuntimeAuthStatus;
  accessState: PayrollRuntimeAccessState;
  currentUser: PayrollRuntimeUser | null;
  currentWorkspaceId: string | null;
  currentWorkspaceLabel: string | null;
  currentWorkspaceRole: WorkspaceRole | null;
}

export type CreateEmployeeInput = {
  employeeNumber: string;
  legalFirstName: string;
  legalLastName: string;
  workEmail: string;
  department: string;
  role: string;
  jobLevel: JobLevel;
  startDate: string;
};

export interface PersistedSettingsSnapshot {
  organizationSettings: OrganizationSettings;
  personalSettings: PersonalSettings;
}

export interface PersistedSettingsPayload extends PersistedSettingsSnapshot {
  version: number;
}

export interface PersistedAppDataSnapshot {
  demoDataBootstrapped: boolean;
  employees: Record<string, Employee>;
  compProfiles: Record<string, CompProfile>;
  deductions: Record<string, Deduction>;
  payrollRuns: Record<string, PayrollRun>;
  payrollEntries: Record<string, PayrollEntry>;
  statutoryProfileTemplates: Record<string, StatutoryProfileTemplate>;
  employeeStatutoryAssignments: Record<string, EmployeeStatutoryAssignment>;
  auditLogs: AuditEvent[];
}

export interface PersistedAppDataPayload extends PersistedAppDataSnapshot {
  version: number;
}

export interface PayrollStoreState {
  employees: Record<string, Employee>;
  compProfiles: Record<string, CompProfile>;
  deductions: Record<string, Deduction>;
  adjustments: Record<string, Adjustment>;
  payrollRuns: Record<string, PayrollRun>;
  payrollEntries: Record<string, PayrollEntry>;
  statutoryProfileTemplates: Record<string, StatutoryProfileTemplate>;
  employeeStatutoryAssignments: Record<string, EmployeeStatutoryAssignment>;
  alerts: Record<string, PayrollAlert>;
  auditLogs: AuditEvent[];
  organizationSettings: OrganizationSettings;
  personalSettings: PersonalSettings;
  appDataHydrated: boolean;
  settingsHydrated: boolean;
  demoDataBootstrapped: boolean;
  runtimeCapabilities: PayrollRuntimeCapabilities;
  runtimeLoadError: string | null;
  runtimePersistenceStatus: PayrollRuntimePersistenceStatus;
  pendingPersistenceCount: number;
  lastPersistedAt: string | null;
  runtimePersistenceError: string | null;
}

export interface PayrollHydrationOptions {
  shouldApply?: () => boolean;
}

export interface PayrollStoreActions {
  // Syncing Actions
  setEmployees: (employees: Employee[]) => void;
  setDeductions: (deductions: Deduction[]) => void;
  setPayrollRuns: (runs: PayrollRun[]) => void;
  setPayrollEntries: (entries: PayrollEntry[]) => void;
  setStatutoryProfileTemplates: (templates: StatutoryProfileTemplate[]) => void;
  setEmployeeStatutoryAssignments: (assignments: EmployeeStatutoryAssignment[]) => void;
  
  // Single Entity Actions
  createEmployee: (employee: CreateEmployeeInput, userId: string) => Promise<string | null>;
  updateEmployee: (id: string, updates: EmployeeUpdates, userId: string) => void;
  updateCompProfile: (employeeId: string, updates: Partial<CompProfile>, userId: string) => void;
  createStatutoryProfileTemplate: (
    template: Omit<StatutoryProfileTemplate, "id">,
    userId: string
  ) => string | null;
  updateStatutoryProfileTemplate: (
    id: string,
    updates: Partial<Omit<StatutoryProfileTemplate, "id" | "rules">> & { rules?: StatutoryRule[] },
    userId: string
  ) => void;
  archiveStatutoryProfileTemplate: (id: string, userId: string) => void;
  duplicateStatutoryProfileTemplate: (id: string, userId: string) => string | null;
  deleteStatutoryProfileTemplate: (id: string, userId: string) => void;
  upsertEmployeeStatutoryAssignment: (
    employeeId: string,
    assignment: Omit<EmployeeStatutoryAssignment, "id" | "employeeId">,
    userId: string
  ) => string | null;
  clearEmployeeStatutoryAssignment: (employeeId: string, userId: string) => void;
  
  // Deduction Actions
  createDeduction: (employeeId: string, deduction: Omit<Deduction, 'id' | 'employeeId'>, userId: string) => void;
  updateDeduction: (id: string, updates: Partial<Deduction>, userId: string) => void;
  deleteDeduction: (id: string, userId: string) => void;
  
  // Business logic triggers (will be thin wrappers that might call core logic)
  createPayrollRun: (periodStart: string, periodEnd: string, userId: string) => string | null;
  generatePayrollEntries: (runId: string, userId: string) => void;
  updateRunStatus: (runId: string, status: PayrollRun['status'], userId: string) => void;
  updatePayrollEntry: (id: string, updates: Partial<PayrollEntry>, userId: string) => void;
  acknowledgeAlert: (id: string, userId: string) => void;
  updateOrganizationSettings: (updates: Partial<OrganizationSettings>, userId?: string) => void;
  updatePersonalSettings: (updates: Partial<PersonalSettings>, userId?: string) => void;
  resetSettingsTab: (scope: Exclude<SettingsScope, 'all'>, tab: SettingsTab, userId?: string) => void;
  resetAllSettings: (scope?: SettingsScope, userId?: string) => void;
  hydrateAppData: (options?: PayrollHydrationOptions) => Promise<void>;
  hydrateSettings: (options?: PayrollHydrationOptions) => Promise<void>;
  persistAppData: () => Promise<void>;
  applyPersistedAppSnapshot: (snapshot: PersistedAppDataSnapshot) => void;
  markDemoDataBootstrapped: () => void;
  flushPendingPersistence: () => Promise<void>;
  
  // Audit logging
  appendAuditLog: (event: Omit<AuditEvent, 'id' | 'timestamp'>) => void;
  seedAuditLogs: (events: AuditEvent[]) => void;
}

export type PayrollStore = PayrollStoreState & PayrollStoreActions;
