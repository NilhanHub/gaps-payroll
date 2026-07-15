import { calculateConfiguredDeductionAmount, calculatePayroll } from "@demo-payroll/core";
import {
  calculateEmployeeStatutorySnapshot,
  getEmployeeStatutoryAssignmentContext,
  type AuditEvent,
  type CompProfile,
  type Deduction,
  type Employee,
  type EmployeeStatutoryAssignment,
  type PayrollEntry,
  type PayrollEntryDeductionSnapshot,
  type PayrollRun,
  type PayrollStore,
  type PersistedAppDataPayload,
  type PersistedAppDataSnapshot,
  type PersistedSettingsPayload,
  serializePersistedAppData,
  serializePersistedSettings,
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_PERSONAL_SETTINGS,
  type StatutoryProfileTemplate,
} from "@demo-payroll/store";

const JAN_RUN_ID = "run-jan-2026";
const FEB_RUN_ID = "run-feb-2026";
const DEFAULT_PRECISION = 2;
export const DEMO_STAGING_WORKSPACE_ID = "public-demo";

const DEMO_EMPLOYEES: Employee[] = [
  {
    id: "1",
    employeeNumber: "ENG-001",
    legalFirstName: "Alice",
    legalLastName: "Johnson",
    preferredName: "AJ",
    workEmail: "alice.johnson@demo-payroll.com",
    personalEmail: "alice.j@examplemail.com",
    phone: "+1 212 555 0101",
    status: "active",
    department: "Engineering",
    division: "Technology",
    role: "Senior Engineer",
    jobLevel: "senior",
    managerEmployeeId: "5",
    workLocation: "New York Hub",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2024-03-18",
    endDate: null,
    dateOfBirth: "1992-08-16",
    governmentId: { type: "passport", value: "P-AJ-4821" },
    address: {
      line1: "18 Hudson Avenue",
      line2: "Apt 4B",
      city: "New York",
      stateOrRegion: "NY",
      postalCode: "10013",
      countryOrRegion: "United States",
    },
  },
  {
    id: "2",
    employeeNumber: "PRD-007",
    legalFirstName: "Bob",
    legalLastName: "Smith",
    preferredName: null,
    workEmail: "bob.smith@demo-payroll.com",
    personalEmail: "bob.smith@examplemail.com",
    phone: "+44 20 5550 0202",
    status: "active",
    department: "Product",
    division: "Product",
    role: "Product Manager",
    jobLevel: "manager",
    managerEmployeeId: "5",
    workLocation: "London Studio",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2024-07-01",
    endDate: null,
    dateOfBirth: "1988-11-05",
    governmentId: { type: "national-id", value: "UK-BS-2048" },
    address: {
      line1: "42 Southbank Quay",
      line2: null,
      city: "London",
      stateOrRegion: "Greater London",
      postalCode: "SE1 9SG",
      countryOrRegion: "United Kingdom",
    },
  },
  {
    id: "3",
    employeeNumber: "DSN-004",
    legalFirstName: "Charlie",
    legalLastName: "Brown",
    preferredName: "Charlie",
    workEmail: "charlie.brown@demo-payroll.com",
    personalEmail: "charlie.b@examplemail.com",
    phone: "+33 1 55 70 0303",
    status: "inactive",
    department: "Design",
    division: "Experience",
    role: "UI Designer",
    jobLevel: "individual",
    managerEmployeeId: "2",
    workLocation: "Paris Studio",
    employmentType: "contract",
    standardHoursPerWeek: 32,
    startDate: "2025-01-15",
    endDate: "2025-12-20",
    dateOfBirth: "1994-01-12",
    governmentId: { type: "residence-id", value: "FR-CB-1138" },
    address: {
      line1: "77 Rue du Faubourg",
      line2: null,
      city: "Paris",
      stateOrRegion: "Ile-de-France",
      postalCode: "75010",
      countryOrRegion: "France",
    },
  },
  {
    id: "4",
    employeeNumber: "ENG-014",
    legalFirstName: "Diana",
    legalLastName: "Prince",
    preferredName: "Di",
    workEmail: "diana.prince@demo-payroll.com",
    personalEmail: "diana.p@examplemail.com",
    phone: "+1 415 555 0404",
    status: "active",
    department: "Engineering",
    division: "Technology",
    role: "Frontend Developer",
    jobLevel: "individual",
    managerEmployeeId: "1",
    workLocation: "San Francisco Studio",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2026-03-10",
    endDate: null,
    dateOfBirth: "1997-06-01",
    governmentId: { type: "passport", value: "P-DP-9931" },
    address: {
      line1: "240 Mission Terrace",
      line2: null,
      city: "San Francisco",
      stateOrRegion: "CA",
      postalCode: "94110",
      countryOrRegion: "United States",
    },
  },
  {
    id: "5",
    employeeNumber: "OPS-002",
    legalFirstName: "Ethan",
    legalLastName: "Hunt",
    preferredName: null,
    workEmail: "ethan.hunt@demo-payroll.com",
    personalEmail: "ethan.h@examplemail.com",
    phone: "+1 646 555 0505",
    status: "active",
    department: "Operations",
    division: "Operations",
    role: "Operations Director",
    jobLevel: "director",
    managerEmployeeId: null,
    workLocation: "New York Hub",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2023-11-13",
    endDate: null,
    dateOfBirth: "1985-04-19",
    governmentId: { type: "other", value: "OPS-HQ-0505" },
    address: {
      line1: "1 Liberty Plaza",
      line2: "Floor 19",
      city: "New York",
      stateOrRegion: "NY",
      postalCode: "10006",
      countryOrRegion: "United States",
    },
  },
  {
    id: "6",
    employeeNumber: "PPL-003",
    legalFirstName: "Farah",
    legalLastName: "Khan",
    preferredName: null,
    workEmail: "farah.khan@demo-payroll.com",
    personalEmail: "farah.k@examplemail.com",
    phone: "+65 6123 6006",
    status: "active",
    department: "People Operations",
    division: "People",
    role: "People Operations Manager",
    jobLevel: "manager",
    managerEmployeeId: "5",
    workLocation: "Singapore Hub",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2024-05-06",
    endDate: null,
    dateOfBirth: "1990-02-22",
    governmentId: { type: "passport", value: "SG-FK-6006" },
    address: {
      line1: "12 Robinson Road",
      line2: "Level 14",
      city: "Singapore",
      stateOrRegion: "Central",
      postalCode: "048545",
      countryOrRegion: "Singapore",
    },
  },
  {
    id: "7",
    employeeNumber: "FIN-009",
    legalFirstName: "Gabriel",
    legalLastName: "Costa",
    preferredName: "Gabe",
    workEmail: "gabriel.costa@demo-payroll.com",
    personalEmail: "gabriel.c@examplemail.com",
    phone: "+55 11 4002 7007",
    status: "active",
    department: "Finance",
    division: "Finance",
    role: "Revenue Analyst",
    jobLevel: "individual",
    managerEmployeeId: "5",
    workLocation: "Sao Paulo Hub",
    employmentType: "part-time",
    standardHoursPerWeek: 30,
    startDate: "2024-09-02",
    endDate: null,
    dateOfBirth: "1993-10-14",
    governmentId: { type: "national-id", value: "BR-GC-7007" },
    address: {
      line1: "88 Avenida Paulista",
      line2: "Suite 210",
      city: "Sao Paulo",
      stateOrRegion: "SP",
      postalCode: "01310-200",
      countryOrRegion: "Brazil",
    },
  },
  {
    id: "8",
    employeeNumber: "CS-011",
    legalFirstName: "Hana",
    legalLastName: "Park",
    preferredName: null,
    workEmail: "hana.park@demo-payroll.com",
    personalEmail: "hana.p@examplemail.com",
    phone: "+82 2 555 0808",
    status: "active",
    department: "Client Success",
    division: "Customer",
    role: "Client Success Lead",
    jobLevel: "lead",
    managerEmployeeId: "5",
    workLocation: "Seoul Hub",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2025-02-17",
    endDate: null,
    dateOfBirth: "1991-07-09",
    governmentId: { type: "national-id", value: "KR-HP-8080" },
    address: {
      line1: "55 Teheran-ro",
      line2: "Floor 8",
      city: "Seoul",
      stateOrRegion: "Gangnam-gu",
      postalCode: "06142",
      countryOrRegion: "South Korea",
    },
  },
  {
    id: "9",
    employeeNumber: "REV-006",
    legalFirstName: "Javier",
    legalLastName: "Ortega",
    preferredName: "Javi",
    workEmail: "javier.ortega@demo-payroll.com",
    personalEmail: "javier.o@examplemail.com",
    phone: "+34 91 555 0909",
    status: "active",
    department: "Sales",
    division: "Revenue",
    role: "Sales Manager",
    jobLevel: "manager",
    managerEmployeeId: "5",
    workLocation: "Madrid Hub",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2024-04-22",
    endDate: null,
    dateOfBirth: "1989-03-27",
    governmentId: { type: "passport", value: "ES-JO-9090" },
    address: {
      line1: "9 Gran Via",
      line2: "Office 5A",
      city: "Madrid",
      stateOrRegion: "Community of Madrid",
      postalCode: "28013",
      countryOrRegion: "Spain",
    },
  },
  {
    id: "10",
    employeeNumber: "SEC-008",
    legalFirstName: "Leila",
    legalLastName: "Hassan",
    preferredName: null,
    workEmail: "leila.hassan@demo-payroll.com",
    personalEmail: "leila.h@examplemail.com",
    phone: "+49 30 5550 1010",
    status: "active",
    department: "Security",
    division: "Technology",
    role: "Security Analyst",
    jobLevel: "individual",
    managerEmployeeId: "1",
    workLocation: "Berlin Studio",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2025-01-06",
    endDate: null,
    dateOfBirth: "1995-12-03",
    governmentId: { type: "residence-id", value: "DE-LH-1010" },
    address: {
      line1: "27 Friedrichstrasse",
      line2: null,
      city: "Berlin",
      stateOrRegion: "Berlin",
      postalCode: "10117",
      countryOrRegion: "Germany",
    },
  },
  {
    id: "11",
    employeeNumber: "PAY-005",
    legalFirstName: "Mason",
    legalLastName: "Reed",
    preferredName: null,
    workEmail: "mason.reed@demo-payroll.com",
    personalEmail: "mason.r@examplemail.com",
    phone: "+1 917 555 1111",
    status: "active",
    department: "Payroll",
    division: "Operations",
    role: "Payroll Specialist",
    jobLevel: "associate",
    managerEmployeeId: "5",
    workLocation: "New York Hub",
    employmentType: "full-time",
    standardHoursPerWeek: 40,
    startDate: "2026-02-10",
    endDate: null,
    dateOfBirth: "1996-09-28",
    governmentId: { type: "passport", value: "US-MR-1111" },
    address: {
      line1: "205 Chambers Street",
      line2: "Unit 12",
      city: "New York",
      stateOrRegion: "NY",
      postalCode: "10007",
      countryOrRegion: "United States",
    },
  },
];

const DEMO_COMP_PROFILES: CompProfile[] = [
  { employeeId: "1", baseSalary: 120000, payFrequency: "monthly", currency: "USD" },
  { employeeId: "2", baseSalary: 100000, payFrequency: "monthly", currency: "USD" },
  { employeeId: "4", baseSalary: 95000, payFrequency: "monthly", currency: "USD" },
  { employeeId: "5", baseSalary: 168000, payFrequency: "monthly", currency: "USD" },
  { employeeId: "6", baseSalary: 110000, payFrequency: "monthly", currency: "USD" },
  { employeeId: "7", baseSalary: 72000, payFrequency: "monthly", currency: "USD" },
  { employeeId: "8", baseSalary: 98000, payFrequency: "monthly", currency: "USD" },
  { employeeId: "9", baseSalary: 135000, payFrequency: "biweekly", currency: "USD" },
  { employeeId: "10", baseSalary: 92000, payFrequency: "monthly", currency: "USD" },
  { employeeId: "11", baseSalary: 82000, payFrequency: "monthly", currency: "USD" },
];

const DEMO_DEDUCTIONS: Deduction[] = [
  { id: "ded-alice-health", employeeId: "1", name: "Health Insurance", amount: 250, type: "fixed", frequency: "recurring" },
  { id: "ded-bob-transit", employeeId: "2", name: "Transit Pass", amount: 250, type: "fixed", frequency: "recurring" },
  { id: "ded-diana-equipment", employeeId: "4", name: "Equipment Insurance", amount: 75, type: "fixed", frequency: "recurring" },
  { id: "ded-ethan-wellness", employeeId: "5", name: "Executive Wellness", amount: 180, type: "fixed", frequency: "recurring" },
  { id: "ded-farah-learning", employeeId: "6", name: "Learning Fund", amount: 1, type: "percentage", frequency: "recurring" },
  { id: "ded-gabriel-meal", employeeId: "7", name: "Meal Program", amount: 120, type: "fixed", frequency: "recurring" },
  { id: "ded-hana-home", employeeId: "8", name: "Home Internet", amount: 60, type: "fixed", frequency: "recurring" },
  { id: "ded-javier-dues", employeeId: "9", name: "Sales Association Dues", amount: 1.25, type: "percentage", frequency: "recurring" },
  { id: "ded-leila-cert", employeeId: "10", name: "Certification Fund", amount: 140, type: "fixed", frequency: "recurring" },
  { id: "ded-mason-meal", employeeId: "11", name: "Meal Plan", amount: 95, type: "fixed", frequency: "recurring" },
  {
    id: "ded-alice-equipment-jan",
    employeeId: "1",
    name: "Equipment Recovery",
    amount: 1250,
    type: "fixed",
    frequency: "one-time",
    status: "applied",
    appliedPayrollRunId: JAN_RUN_ID,
    appliedAt: "2026-01-31T12:00:00.000Z",
  },
  {
    id: "ded-bob-advance-jan",
    employeeId: "2",
    name: "Signing Advance Recovery",
    amount: 1000,
    type: "fixed",
    frequency: "one-time",
    status: "applied",
    appliedPayrollRunId: JAN_RUN_ID,
    appliedAt: "2026-01-31T12:00:00.000Z",
  },
  {
    id: "ded-ethan-relocation-jan",
    employeeId: "5",
    name: "Relocation Advance Recovery",
    amount: 1400,
    type: "fixed",
    frequency: "one-time",
    status: "applied",
    appliedPayrollRunId: JAN_RUN_ID,
    appliedAt: "2026-01-31T12:00:00.000Z",
  },
  {
    id: "ded-alice-tax-feb",
    employeeId: "1",
    name: "Tax Filing Catch-up",
    amount: 1250,
    type: "fixed",
    frequency: "one-time",
    status: "applied",
    appliedPayrollRunId: FEB_RUN_ID,
    appliedAt: "2026-02-28T12:00:00.000Z",
  },
  {
    id: "ded-bob-travel-feb",
    employeeId: "2",
    name: "Travel Advance Recovery",
    amount: 1000,
    type: "fixed",
    frequency: "one-time",
    status: "applied",
    appliedPayrollRunId: FEB_RUN_ID,
    appliedAt: "2026-02-28T12:00:00.000Z",
  },
  {
    id: "ded-javier-conference-feb",
    employeeId: "9",
    name: "Conference Advance Recovery",
    amount: 800,
    type: "fixed",
    frequency: "one-time",
    status: "applied",
    appliedPayrollRunId: FEB_RUN_ID,
    appliedAt: "2026-02-28T12:00:00.000Z",
  },
  {
    id: "ded-mason-onboarding-feb",
    employeeId: "11",
    name: "Onboarding Loan Recovery",
    amount: 450,
    type: "fixed",
    frequency: "one-time",
    status: "applied",
    appliedPayrollRunId: FEB_RUN_ID,
    appliedAt: "2026-02-28T12:00:00.000Z",
  },
];

const DEMO_RUNS: PayrollRun[] = [
  {
    id: JAN_RUN_ID,
    periodStart: "2026-01-01",
    periodEnd: "2026-01-31",
    status: "completed",
    createdAt: "2026-01-31T12:00:00.000Z",
    updatedAt: "2026-01-31T12:00:00.000Z",
  },
  {
    id: FEB_RUN_ID,
    periodStart: "2026-02-01",
    periodEnd: "2026-02-28",
    status: "completed",
    createdAt: "2026-02-28T12:00:00.000Z",
    updatedAt: "2026-02-28T12:00:00.000Z",
  },
];

const DEMO_STATUTORY_PROFILE_TEMPLATES: StatutoryProfileTemplate[] = [
  {
    id: "stat-global-standard",
    name: "Global Standard",
    jurisdictionLabel: "General Employment Scheme",
    code: "GLOBAL-STD",
    status: "active",
    effectiveFrom: "2025-01-01",
    effectiveTo: null,
    requiredEmployeeFields: [
      "employmentType",
      "workLocation",
      "governmentId",
      "address.countryOrRegion",
      "dateOfBirth",
    ],
    notes: "Balanced statutory package for standard employment arrangements.",
    rules: [
      {
        id: "stat-global-standard-social",
        label: "Core Social Contribution",
        category: "social-security",
        calculationType: "percentage",
        basis: "gross-pay",
        employeeShare: 5,
        employerShare: 5,
        thresholdAmount: null,
        capAmount: null,
        roundingPrecision: 2,
        withholdingOrder: 1,
        appliesToEmploymentTypes: ["full-time", "part-time"],
        minimumAge: null,
        maximumAge: null,
        brackets: null,
      },
      {
        id: "stat-global-standard-pension",
        label: "Public Pension",
        category: "pension",
        calculationType: "percentage",
        basis: "gross-pay",
        employeeShare: 3,
        employerShare: 3,
        thresholdAmount: null,
        capAmount: null,
        roundingPrecision: 2,
        withholdingOrder: 2,
        appliesToEmploymentTypes: ["full-time", "part-time"],
        minimumAge: null,
        maximumAge: null,
        brackets: null,
      },
    ],
  },
  {
    id: "stat-executive-bracketed",
    name: "Executive Bracketed",
    jurisdictionLabel: "Executive Contribution Scheme",
    code: "EXEC-BRK",
    status: "active",
    effectiveFrom: "2025-01-01",
    effectiveTo: null,
    requiredEmployeeFields: ["employmentType", "workLocation", "governmentId", "dateOfBirth"],
    notes: "Bracketed levy plus executive health coverage.",
    rules: [
      {
        id: "stat-executive-bracketed-levy",
        label: "Graduated Income Levy",
        category: "income-tax",
        calculationType: "bracketed",
        basis: "gross-pay",
        employeeShare: 0,
        employerShare: 0,
        thresholdAmount: null,
        capAmount: null,
        roundingPrecision: 2,
        withholdingOrder: 1,
        appliesToEmploymentTypes: ["full-time"],
        minimumAge: null,
        maximumAge: null,
        brackets: [
          { upTo: 4000, employeeRate: 8, employerRate: 0 },
          { upTo: 8000, employeeRate: 12, employerRate: 2 },
          { upTo: null, employeeRate: 15, employerRate: 3 },
        ],
      },
      {
        id: "stat-executive-bracketed-health",
        label: "Executive Health Fund",
        category: "health",
        calculationType: "fixed",
        basis: "gross-pay",
        employeeShare: 175,
        employerShare: 225,
        thresholdAmount: null,
        capAmount: null,
        roundingPrecision: 2,
        withholdingOrder: 2,
        appliesToEmploymentTypes: ["full-time"],
        minimumAge: null,
        maximumAge: null,
        brackets: null,
      },
    ],
  },
  {
    id: "stat-contractor-lite",
    name: "Contractor Lite",
    jurisdictionLabel: "Flexible Contractor Scheme",
    code: "CONTRACT-LITE",
    status: "draft",
    effectiveFrom: "2025-01-01",
    effectiveTo: null,
    requiredEmployeeFields: ["workLocation", "governmentId"],
    notes: "Draft contractor profile kept for workspace setup demos.",
    rules: [
      {
        id: "stat-contractor-lite-levy",
        label: "Contractor Contribution",
        category: "other",
        calculationType: "percentage",
        basis: "gross-pay",
        employeeShare: 4,
        employerShare: 0,
        thresholdAmount: null,
        capAmount: null,
        roundingPrecision: 2,
        withholdingOrder: 1,
        appliesToEmploymentTypes: ["contract"],
        minimumAge: null,
        maximumAge: null,
        brackets: null,
      },
    ],
  },
];

const DEMO_EMPLOYEE_STATUTORY_ASSIGNMENTS: EmployeeStatutoryAssignment[] = [
  { id: "assign-1", employeeId: "1", statutoryProfileTemplateId: "stat-global-standard", effectiveFrom: "2025-01-01", effectiveTo: null, status: "active" },
  { id: "assign-2", employeeId: "2", statutoryProfileTemplateId: "stat-executive-bracketed", effectiveFrom: "2025-01-01", effectiveTo: null, status: "active" },
  { id: "assign-3", employeeId: "3", statutoryProfileTemplateId: "stat-contractor-lite", effectiveFrom: "2025-01-01", effectiveTo: "2025-12-20", status: "expired" },
  { id: "assign-4", employeeId: "4", statutoryProfileTemplateId: "stat-global-standard", effectiveFrom: "2026-03-10", effectiveTo: null, status: "active" },
  { id: "assign-5", employeeId: "5", statutoryProfileTemplateId: "stat-executive-bracketed", effectiveFrom: "2024-01-01", effectiveTo: null, status: "active" },
  { id: "assign-6", employeeId: "6", statutoryProfileTemplateId: "stat-executive-bracketed", effectiveFrom: "2024-05-06", effectiveTo: null, status: "active" },
  { id: "assign-7", employeeId: "7", statutoryProfileTemplateId: "stat-global-standard", effectiveFrom: "2024-09-02", effectiveTo: null, status: "active" },
  { id: "assign-8", employeeId: "8", statutoryProfileTemplateId: "stat-global-standard", effectiveFrom: "2025-02-17", effectiveTo: null, status: "active" },
  { id: "assign-9", employeeId: "9", statutoryProfileTemplateId: "stat-executive-bracketed", effectiveFrom: "2024-04-22", effectiveTo: null, status: "active" },
  { id: "assign-10", employeeId: "10", statutoryProfileTemplateId: "stat-global-standard", effectiveFrom: "2025-01-06", effectiveTo: null, status: "active" },
  { id: "assign-11", employeeId: "11", statutoryProfileTemplateId: "stat-global-standard", effectiveFrom: "2026-02-10", effectiveTo: null, status: "active" },
];

const DEMO_AUDIT_LOGS: AuditEvent[] = [
  { id: "audit-jan-created", timestamp: "2026-01-01T09:00:00.000Z", userId: "system-seed", action: "CREATE_PAYROLL_RUN", entityId: JAN_RUN_ID, entityType: "payroll-run", changeSummary: "Created payroll run for period 2026-01-01 to 2026-01-31" },
  { id: "audit-jan-generated", timestamp: "2026-01-31T09:30:00.000Z", userId: "system-seed", action: "GENERATE_PAYROLL_ENTRIES", entityId: JAN_RUN_ID, entityType: "payroll-run", changeSummary: `Generated payroll entries for run ${JAN_RUN_ID}` },
  { id: "audit-jan-review", timestamp: "2026-01-31T10:00:00.000Z", userId: "system-seed", action: "UPDATE_RUN_STATUS", entityId: JAN_RUN_ID, entityType: "payroll-run", changeSummary: `Updated payroll run ${JAN_RUN_ID} status from draft to review` },
  { id: "audit-jan-approved", timestamp: "2026-01-31T10:30:00.000Z", userId: "system-seed", action: "UPDATE_RUN_STATUS", entityId: JAN_RUN_ID, entityType: "payroll-run", changeSummary: `Updated payroll run ${JAN_RUN_ID} status from review to approved` },
  { id: "audit-jan-completed", timestamp: "2026-01-31T11:00:00.000Z", userId: "system-seed", action: "UPDATE_RUN_STATUS", entityId: JAN_RUN_ID, entityType: "payroll-run", changeSummary: `Updated payroll run ${JAN_RUN_ID} status from approved to completed` },
  { id: "audit-feb-created", timestamp: "2026-02-01T09:00:00.000Z", userId: "system-seed", action: "CREATE_PAYROLL_RUN", entityId: FEB_RUN_ID, entityType: "payroll-run", changeSummary: "Created payroll run for period 2026-02-01 to 2026-02-28" },
  { id: "audit-feb-generated", timestamp: "2026-02-28T09:30:00.000Z", userId: "system-seed", action: "GENERATE_PAYROLL_ENTRIES", entityId: FEB_RUN_ID, entityType: "payroll-run", changeSummary: `Generated payroll entries for run ${FEB_RUN_ID}` },
  { id: "audit-feb-review", timestamp: "2026-02-28T10:00:00.000Z", userId: "system-seed", action: "UPDATE_RUN_STATUS", entityId: FEB_RUN_ID, entityType: "payroll-run", changeSummary: `Updated payroll run ${FEB_RUN_ID} status from draft to review` },
  { id: "audit-feb-approved", timestamp: "2026-02-28T10:30:00.000Z", userId: "system-seed", action: "UPDATE_RUN_STATUS", entityId: FEB_RUN_ID, entityType: "payroll-run", changeSummary: `Updated payroll run ${FEB_RUN_ID} status from review to approved` },
  { id: "audit-feb-completed", timestamp: "2026-02-28T11:00:00.000Z", userId: "system-seed", action: "UPDATE_RUN_STATUS", entityId: FEB_RUN_ID, entityType: "payroll-run", changeSummary: `Updated payroll run ${FEB_RUN_ID} status from approved to completed` },
];

const DEMO_COMP_PROFILE_MAP = Object.fromEntries(
  DEMO_COMP_PROFILES.map((profile) => [profile.employeeId, profile])
) as Record<string, CompProfile>;
const DEMO_EMPLOYEE_MAP = Object.fromEntries(
  DEMO_EMPLOYEES.map((employee) => [employee.id, employee])
) as Record<string, Employee>;
const DEMO_DEDUCTION_MAP = Object.fromEntries(
  DEMO_DEDUCTIONS.map((deduction) => [deduction.id, deduction])
) as Record<string, Deduction>;
const DEMO_RUN_MAP = Object.fromEntries(
  DEMO_RUNS.map((run) => [run.id, run])
) as Record<string, PayrollRun>;

const DEMO_TEMPLATE_MAP = Object.fromEntries(
  DEMO_STATUTORY_PROFILE_TEMPLATES.map((template) => [template.id, template])
) as Record<string, StatutoryProfileTemplate>;

const DEMO_ASSIGNMENT_MAP = Object.fromEntries(
  DEMO_EMPLOYEE_STATUTORY_ASSIGNMENTS.map((assignment) => [assignment.id, assignment])
) as Record<string, EmployeeStatutoryAssignment>;

function toDayValue(value: string) {
  return new Date(`${value}T12:00:00.000Z`).getTime();
}

function employeeIsEligibleForHistoricalRun(employee: Employee, run: PayrollRun) {
  const runStart = toDayValue(run.periodStart);
  const runEnd = toDayValue(run.periodEnd);
  const employeeStart = toDayValue(employee.startDate);
  const employeeEnd = employee.endDate ? toDayValue(employee.endDate) : null;

  if (employeeStart > runEnd) {
    return false;
  }

  if (employeeEnd !== null && employeeEnd < runStart) {
    return false;
  }

  return employee.status === "active" || (employeeEnd !== null && employeeEnd >= runStart);
}

function grossPayForProfile(profile: CompProfile) {
  const divisor = profile.payFrequency === "biweekly" ? 26 : 12;
  return Number((profile.baseSalary / divisor).toFixed(DEFAULT_PRECISION));
}

function buildVoluntaryDeductionBreakdown(
  employeeId: string,
  runId: string,
  grossPay: number
): PayrollEntryDeductionSnapshot[] {
  return DEMO_DEDUCTIONS.filter((deduction) => {
    if (deduction.employeeId !== employeeId) {
      return false;
    }

    if (deduction.frequency === "recurring") {
      return true;
    }

    return deduction.appliedPayrollRunId === runId;
  }).map((deduction) => ({
    id: `snapshot-${runId}-${deduction.id}`,
    name: deduction.name,
    amount: calculateConfiguredDeductionAmount(
      grossPay,
      { type: deduction.type, value: deduction.amount },
      DEFAULT_PRECISION
    ),
    classification: "voluntary",
    payer: "employee",
    sourceType: deduction.frequency,
    sourceDeductionId: deduction.id,
  }));
}

function buildHistoricalEntry(employee: Employee, run: PayrollRun): PayrollEntry {
  const profile = DEMO_COMP_PROFILE_MAP[employee.id];
  if (!profile) {
    throw new Error(`Missing seeded compensation profile for employee ${employee.id}`);
  }

  const grossPay = grossPayForProfile(profile);
  const voluntaryDeductionBreakdown = buildVoluntaryDeductionBreakdown(employee.id, run.id, grossPay);
  const totalVoluntaryDeductions = voluntaryDeductionBreakdown.reduce(
    (sum, lineItem) => sum + lineItem.amount,
    0
  );

  const statutoryContext = getEmployeeStatutoryAssignmentContext(
    employee,
    DEMO_TEMPLATE_MAP,
    DEMO_ASSIGNMENT_MAP,
    run.periodStart,
    run.periodEnd
  );

  let totalEmployeeStatutoryDeductions = 0;
  let totalEmployerStatutoryContributions = 0;
  let statutoryBreakdown: PayrollEntryDeductionSnapshot[] = [];

  if (statutoryContext.assignment && statutoryContext.template && statutoryContext.missingRequiredFields.length === 0) {
    const statutorySnapshot = calculateEmployeeStatutorySnapshot({
      employee,
      template: statutoryContext.template,
      grossPay,
      taxableGross: grossPay,
      runDate: run.periodEnd,
      defaultPrecision: DEFAULT_PRECISION,
    });

    totalEmployeeStatutoryDeductions = statutorySnapshot.employeeDeductionsTotal;
    totalEmployerStatutoryContributions = statutorySnapshot.employerContributionsTotal;
    statutoryBreakdown = statutorySnapshot.lineItems.map((lineItem) => ({
      id: `snapshot-${run.id}-${employee.id}-${lineItem.id}`,
      name: lineItem.label,
      amount: lineItem.amount,
      classification: "statutory",
      payer: lineItem.payer,
      sourceType: "statutory-profile",
      sourceStatutoryTemplateId: lineItem.templateId,
      sourceStatutoryRuleId: lineItem.ruleId,
      category: lineItem.category,
    }));
  }

  const deductionBreakdown = [...voluntaryDeductionBreakdown, ...statutoryBreakdown];
  const payrollResult = calculatePayroll(
    grossPay,
    deductionBreakdown
      .filter((lineItem) => lineItem.payer === "employee")
      .map((lineItem) => ({
        id: lineItem.id,
        name: lineItem.name,
        type: "fixed" as const,
        value: lineItem.amount,
      })),
    []
  );

  return {
    id: `entry-${run.id}-${employee.id}`,
    payrollRunId: run.id,
    employeeId: employee.id,
    grossPay: payrollResult.grossPay,
    netPay: payrollResult.netPay,
    totalDeductions: payrollResult.totalDeductions,
    totalVoluntaryDeductions,
    totalEmployeeStatutoryDeductions,
    totalEmployerStatutoryContributions,
    deductionBreakdown,
    status: "completed",
  };
}

function buildHistoricalEntries(): PayrollEntry[] {
  return DEMO_RUNS.flatMap((run) =>
    DEMO_EMPLOYEES.filter((employee) => employeeIsEligibleForHistoricalRun(employee, run))
      .sort((left, right) => left.employeeNumber.localeCompare(right.employeeNumber))
      .map((employee) => buildHistoricalEntry(employee, run))
  );
}

const DEMO_HISTORICAL_ENTRY_MAP = Object.fromEntries(
  buildHistoricalEntries().map((entry) => [entry.id, entry])
) as Record<string, PayrollEntry>;

const DEMO_EMPLOYEE_IDS = new Set(DEMO_EMPLOYEES.map((employee) => employee.id));
const DEMO_RUN_IDS = new Set(DEMO_RUNS.map((run) => run.id));
const DEMO_TEMPLATE_IDS = new Set(DEMO_STATUTORY_PROFILE_TEMPLATES.map((template) => template.id));
const DEMO_ASSIGNMENT_IDS = new Set(
  DEMO_EMPLOYEE_STATUTORY_ASSIGNMENTS.map((assignment) => assignment.id)
);
const DEMO_AUDIT_LOG_IDS = new Set(DEMO_AUDIT_LOGS.map((event) => event.id));

function createCanonicalDemoAppDataSnapshot(): PersistedAppDataSnapshot {
  return JSON.parse(JSON.stringify({
    demoDataBootstrapped: true,
    employees: DEMO_EMPLOYEE_MAP,
    compProfiles: DEMO_COMP_PROFILE_MAP,
    deductions: DEMO_DEDUCTION_MAP,
    payrollRuns: DEMO_RUN_MAP,
    payrollEntries: DEMO_HISTORICAL_ENTRY_MAP,
    statutoryProfileTemplates: DEMO_TEMPLATE_MAP,
    employeeStatutoryAssignments: DEMO_ASSIGNMENT_MAP,
    auditLogs: DEMO_AUDIT_LOGS,
  })) as PersistedAppDataSnapshot;
}

export function buildDemoAppDataPayload(): PersistedAppDataPayload {
  return serializePersistedAppData(createCanonicalDemoAppDataSnapshot());
}

export function buildDemoSettingsPayload(): PersistedSettingsPayload {
  return serializePersistedSettings({
    organizationSettings: DEFAULT_ORGANIZATION_SETTINGS,
    personalSettings: DEFAULT_PERSONAL_SETTINGS,
  });
}

function buildDemoAppDataSnapshot(): PersistedAppDataSnapshot {
  return createCanonicalDemoAppDataSnapshot();
}

function hasOperationalData(snapshot: PersistedAppDataSnapshot) {
  return (
    Object.keys(snapshot.employees).length > 0 ||
    Object.keys(snapshot.compProfiles).length > 0 ||
    Object.keys(snapshot.deductions).length > 0 ||
    Object.keys(snapshot.payrollRuns).length > 0 ||
    Object.keys(snapshot.payrollEntries).length > 0 ||
    Object.keys(snapshot.statutoryProfileTemplates).length > 0 ||
    Object.keys(snapshot.employeeStatutoryAssignments).length > 0 ||
    snapshot.auditLogs.length > 0
  );
}

function hasFullCanonicalCoverage<TValue>(
  existing: Record<string, TValue>,
  canonicalIds: Set<string>
) {
  return [...canonicalIds].every((id) => id in existing);
}

function looksLikeCanonicalDemoWorkspace(snapshot: PersistedAppDataSnapshot) {
  return (
    snapshot.demoDataBootstrapped ||
    hasFullCanonicalCoverage(snapshot.employees, DEMO_EMPLOYEE_IDS) ||
    hasFullCanonicalCoverage(snapshot.payrollRuns, DEMO_RUN_IDS) ||
    [...DEMO_TEMPLATE_IDS].some((id) => id in snapshot.statutoryProfileTemplates) ||
    [...DEMO_ASSIGNMENT_IDS].some((id) => id in snapshot.employeeStatutoryAssignments)
  );
}

function mergeMissingRecords<TValue>(
  current: Record<string, TValue>,
  canonical: Record<string, TValue>
) {
  const merged = { ...current };
  for (const [id, value] of Object.entries(canonical)) {
    if (!(id in merged)) {
      merged[id] = value;
    }
  }
  return merged;
}

function mergeMissingAuditLogs(current: AuditEvent[]) {
  const existingIds = new Set(current.map((event) => event.id));
  const missingCanonicalEvents = DEMO_AUDIT_LOGS.filter((event) => !existingIds.has(event.id));
  return [...current, ...missingCanonicalEvents];
}

function buildHealedDemoSnapshot(current: PersistedAppDataSnapshot) {
  const canonical = buildDemoAppDataSnapshot();
  return {
    demoDataBootstrapped: true,
    employees: mergeMissingRecords(current.employees, canonical.employees),
    compProfiles: mergeMissingRecords(current.compProfiles, canonical.compProfiles),
    deductions: mergeMissingRecords(current.deductions, canonical.deductions),
    payrollRuns: mergeMissingRecords(current.payrollRuns, canonical.payrollRuns),
    payrollEntries: mergeMissingRecords(current.payrollEntries, canonical.payrollEntries),
    statutoryProfileTemplates: mergeMissingRecords(
      current.statutoryProfileTemplates,
      canonical.statutoryProfileTemplates
    ),
    employeeStatutoryAssignments: mergeMissingRecords(
      current.employeeStatutoryAssignments,
      canonical.employeeStatutoryAssignments
    ),
    auditLogs: mergeMissingAuditLogs(current.auditLogs),
  } satisfies PersistedAppDataSnapshot;
}

function snapshotNeedsDemoRepair(snapshot: PersistedAppDataSnapshot) {
  if (!looksLikeCanonicalDemoWorkspace(snapshot)) {
    return false;
  }

  return (
    !snapshot.demoDataBootstrapped ||
    !hasFullCanonicalCoverage(snapshot.employees, DEMO_EMPLOYEE_IDS) ||
    !hasFullCanonicalCoverage(snapshot.compProfiles, new Set(Object.keys(DEMO_COMP_PROFILE_MAP))) ||
    !hasFullCanonicalCoverage(snapshot.deductions, new Set(Object.keys(DEMO_DEDUCTION_MAP))) ||
    !hasFullCanonicalCoverage(snapshot.payrollRuns, DEMO_RUN_IDS) ||
    !hasFullCanonicalCoverage(snapshot.payrollEntries, new Set(Object.keys(DEMO_HISTORICAL_ENTRY_MAP))) ||
    !hasFullCanonicalCoverage(snapshot.statutoryProfileTemplates, DEMO_TEMPLATE_IDS) ||
    !hasFullCanonicalCoverage(snapshot.employeeStatutoryAssignments, DEMO_ASSIGNMENT_IDS) ||
    !DEMO_AUDIT_LOGS.every((event) => DEMO_AUDIT_LOG_IDS.has(event.id) && snapshot.auditLogs.some((current) => current.id === event.id))
  );
}

export function seedDemoData(store: PayrollStore) {
  const {
    appDataHydrated,
    payrollRuns,
    payrollEntries,
    employees,
    compProfiles,
    deductions,
    statutoryProfileTemplates,
    employeeStatutoryAssignments,
    auditLogs,
    demoDataBootstrapped,
    applyPersistedAppSnapshot,
  } = store;

  if (store.runtimeCapabilities.runtimeMode !== "local-demo") {
    return;
  }

  if (!appDataHydrated) {
    return;
  }

  const currentSnapshot = {
    demoDataBootstrapped,
    employees,
    compProfiles,
    deductions,
    payrollRuns,
    payrollEntries,
    statutoryProfileTemplates,
    employeeStatutoryAssignments,
    auditLogs,
  } satisfies PersistedAppDataSnapshot;

  if (!hasOperationalData(currentSnapshot)) {
    applyPersistedAppSnapshot(buildDemoAppDataSnapshot());
    return;
  }

  if (snapshotNeedsDemoRepair(currentSnapshot)) {
    applyPersistedAppSnapshot(buildHealedDemoSnapshot(currentSnapshot));
  }
}
