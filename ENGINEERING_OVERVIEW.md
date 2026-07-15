# Demo Payroll: Engineering Overview

> An enterprise-oriented payroll workflow that separates pure calculations, persisted business state, reusable UI, and the Next.js application into explicit packages.

## At a glance

| Area | Implementation |
| --- | --- |
| Product | Employee records, compensation, deductions, statutory profiles, payroll runs, approvals, alerts, settings, and audit history |
| Core stack | Bun, Turborepo, TypeScript, Next.js 16, React 19, Firebase Auth, Firestore configuration |
| Architecture | Monorepo with pure payroll logic, persistence adapters, shared UI, and a server-capable web application |
| Runtime modes | Credential-free local demo plus a Firebase-authenticated hosted path |
| Verification | Package tests, TypeScript checks, build verification, and Playwright workflow/regression coverage |

## Why this project is technically interesting

Payroll software combines arithmetic, effective-dated policy, workflow state, persistence, authorization, and auditability. This repository keeps those concerns separate so calculations can be tested without the UI and runtime-specific storage can be replaced without rewriting payroll rules.

- **Pure calculation core.** Gross-to-net, deductions, progressive tax tiers, thresholds, caps, rounding, employee withholding, and employer contributions live in a framework-independent package.
- **Configurable statutory profiles.** Rules support fixed, percentage, and bracketed calculations; gross or taxable-gross bases; employment and age filters; ordering; and separate employee/employer shares.
- **Historical snapshots.** Payroll entries retain the deduction and statutory line items used for a run, preventing later configuration changes from rewriting historical payroll meaning.
- **Audited workflow mutations.** Employee, compensation, run, entry, status, and alert changes emit audit records with actor and change summaries.
- **Persistence is an adapter.** The store exposes a runtime capability contract and can switch between browser-local demo persistence and authenticated workspace-backed persistence.
- **Read-only capability enforcement.** Mutators check runtime capabilities rather than assuming every authenticated viewer can write.
- **Product-level regression coverage.** Browser tests exercise payroll lifecycle, statutory profiles, employee records, settings, mobile behavior, and data durability.

## System shape

```mermaid
flowchart LR
    Web["Next.js application"] --> UI["Shared UI package"]
    Web --> Store["Payroll store"]
    Store --> Core["Pure payroll core"]
    Store --> Adapter["Persistence adapter"]
    Adapter --> Local["Browser-local demo"]
    Adapter --> Hosted["Authenticated workspace API"]
    Hosted --> Firebase["Firebase Auth / Firestore path"]
    Core --> Snapshot["Payroll entry snapshots"]
    Store --> Audit["Audit log + alerts"]
```

## Guided code tour

1. **`packages/payroll-core/src/logic.ts`**
   Gross-to-net calculation with pre-tax deductions, taxable adjustments, progressive tiers, and post-tax deductions.
2. **`packages/payroll-core/src/statutory.ts`**
   Configurable employee and employer statutory calculations with filters, thresholds, caps, brackets, and rounding.
3. **`packages/payroll-core/src/alerts.ts`**
   Payroll anomaly and policy alerts separated from presentation.
4. **`packages/store/src/runtime.ts`**
   Persistence adapter and runtime capability boundary.
5. **`packages/store/src/index.ts` and `packages/store/src/app-data.ts`**
   Workflow state, audited mutators, hydration, persistence, and compatibility upgrades.
6. **`packages/ui/src/components/`**
   Employee, payroll, deduction, approval, audit, and settings components.
7. **`apps/web/src/app/`**
   Next.js routes for dashboard, employees, payroll runs, statutory profiles, settings, authentication, and workspace APIs.
8. **`apps/web/e2e/`**
   End-to-end product and responsive regression scenarios.

## Engineering decisions worth discussing

### 1. Calculations remain deterministic

Payroll results come from pure TypeScript functions with explicit inputs and outputs. UI state, network state, and authentication do not participate in the arithmetic.

### 2. Historical meaning is preserved

Generated entries snapshot deduction and statutory line items. A policy change affects future runs without retroactively changing an approved historical run.

### 3. Runtime capabilities drive behavior

The store knows whether the active runtime can mutate data or acknowledge alerts. This prevents a read-only workspace from accidentally exposing write behavior simply because the UI rendered.

### 4. Local evaluation requires no credentials

The seeded browser-persisted runtime makes the product inspectable without Firebase access, while the hosted authentication and workspace boundary remains represented in code and configuration.

## Verification

```bash
bun run bootstrap
bun run verify
bun run test:e2e
```

`bun run verify` composes linting, type checking, package tests, and the production build. The Playwright suite separately covers end-to-end workflows and responsive behavior.

## For coding agents

1. Keep calculation policy inside `packages/payroll-core`; do not reimplement it in React components.
2. Preserve entry snapshots and audit history when changing payroll workflows.
3. Check runtime capabilities before adding a mutating action.
4. Maintain the local demo path without weakening hosted authentication or workspace scoping.
5. Add focused unit tests for rule changes and an end-to-end case for changed user workflows.
6. Treat Firebase configuration as a deployment boundary and never commit live credentials.

## Current boundaries

- This public repository is a curated, client-safe source snapshot rather than the complete internal working history.
- The default runtime is a local demo workspace; hosted Firebase behavior requires external configuration and credentials.
- Statutory profiles are configurable examples, not a claim of certified compliance for every jurisdiction.
- A payroll system handling real employees would require jurisdictional review, stronger operational controls, and production data-governance evidence.

## What this repository demonstrates

Demo Payroll demonstrates modular business-software engineering: non-trivial financial rules, historical correctness, auditability, runtime capability boundaries, responsive product workflows, and automated tests organized around clear package ownership.
