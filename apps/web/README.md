# Web App Package

This package contains the Next.js web application for Demo Payroll.

## Current Product Surface

The app currently exposes:

- dashboard
- employees directory and employee profile pages
- payroll runs list and run-detail workflow
- statutory profiles management
- settings

## Local Commands

From the repo root:

- `bun run bootstrap`
- `bun run dev`
- `bun run build`
- `bun run test:e2e`
- `bun run verify`

From `apps/web` directly:

- `bun run dev`
- `bun run build`
- `bun run start`
- `bun run test:e2e`

## Data Model Notes

- The web app defaults to the local demo workspace and persisted browser state.
- Firebase-auth deployment is supported through the included Firebase config and sanitized environment example when you want to inspect the hosted runtime path.
- The default seeded dataset contains 11 employees, with 10 active employees and 1 inactive employee.
- Legacy five-person local snapshots are upgraded to the current dataset contract on load.

## Package Boundaries

- UI primitives live in `packages/ui`.
- Store, settings, formatting, and employee/statutory helpers live in `packages/store`.
- Pure payroll calculations and alert logic live in `packages/payroll-core`.

## Client-Safe Positioning

This package overview focuses on the shipped application surface and the local runtime path used to inspect it.
