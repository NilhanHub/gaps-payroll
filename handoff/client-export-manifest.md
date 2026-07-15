# Client Export Manifest

## Snapshot Target

- Archive format: `.zip`
- Archive output: `handoff/dist/demo-payroll-client-snapshot-2026-03-22.zip`

## Included Paths

- `apps/`
  - contains the Next.js application, local demo runtime, Firebase-auth runtime path, and representative browser tests
- `packages/`
  - contains shared UI, store, and payroll-core logic needed to understand and run the app
- `.env.firebase.staging.example`
  - sanitized example for Firebase-backed runtime configuration
- `.editorconfig`, `.gitattributes`, `biome.json`, `tsconfig.json`, `turbo.json`
  - workspace and tooling configuration required for inspection and local operation
- `firebase.json`, `firestore.rules`, `firestore.indexes.json`
  - hosted Firebase deployment-critical configuration
- `README.md`, `apps/web/README.md`, `CLIENT_HANDOFF.md`
  - client-facing repo and package guidance
- `.github/workflows/verify.yml`
  - kept in-branch as a readable CI example, but excluded from the archive
- `scripts/clear-next-generated-types.js`
  - retained because the web package typecheck command depends on it

## Excluded Paths

- repository-root instruction and workflow notes
  - repository-only materials that are not required to understand the product source
- `docs/`
  - internal working documentation and maintenance records outside the application surface
- `evidence/`
  - historical verification outputs, screenshots, manifests, and generated receipts
- repository-only support directories and obsolete exports
  - non-product materials that do not contribute to running or inspecting the app
- `apps/web/evidence/`
  - app-local audit artifacts, not source
- hosted audit and maintenance scripts under `scripts/`
  - repository support utilities not required to inspect or run the app locally
- hosted-only audit specs in `apps/web/e2e/`
  - environment-specific audit coverage that depends on non-local setup
- tracked screenshots and legacy lockfile residue such as repo-root `*.png` assets and `package-lock.json`
  - not required for the Bun-based handoff

## Manual-Review Decisions

- Kept representative product E2E coverage in `apps/web/e2e/` for functional inspection.
- Kept Firebase deployment config because it is part of the shipped hosted surface.
- Simplified the root command surface instead of shipping private repo wrappers.
- Did not perform a blanket terminology scrub; runtime references remain wherever they are functionally relevant to the shipped product.
