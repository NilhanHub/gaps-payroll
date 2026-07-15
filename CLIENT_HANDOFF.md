# Client Handoff

This repository snapshot is a read-only source package of the Demo Payroll application prepared for client-facing code inspection.

## Included

- operational application source in `apps/` and `packages/`
- top-level build and workspace config such as `package.json`, `turbo.json`, `tsconfig.json`, and `biome.json`
- hosted Firebase deployment config such as `firebase.json`, `firestore.rules`, `firestore.indexes.json`, and `apps/web/apphosting.yaml`
- a sanitized Firebase environment example in `.env.firebase.staging.example`
- representative unit and browser regression coverage that reflects shipped product behavior

## Intentionally Excluded

- internal working artifacts that are not required to understand, build, or inspect the app
- historical verification outputs, screenshots, and generated review materials
- maintenance utilities that support repository operations but are not part of the shipped product
- hosted-only audit utilities that are not needed for local inspection

## Run The App

1. Install dependencies:

   ```bash
   bun run bootstrap
   ```

2. Start local development:

   ```bash
   bun run dev
   ```

3. Build the workspace:

   ```bash
   bun run build
   ```

4. Run representative checks:

   ```bash
   bun run verify
   bun run test:e2e
   ```

## Environment Variables

- No environment variables are required for the default local demo runtime.
- Use `.env.firebase.staging.example` as the reference shape for Firebase-backed auth/runtime configuration.
- Never commit real credentials. Keep local secrets in untracked env files such as `.env.local` or `.env.firebase.staging.local`.

## Deployment Notes

- The included Firebase config is sufficient for code inspection and deployment review.
- Hosted Firebase auth/runtime flows require real project credentials and public Firebase web app configuration.
- The local demo mode remains the quickest way to inspect the product surface without external services.

## Scope Notes

- This handoff is intentionally narrower than the full working repository.
- The goal is clarity for source review, build review, and product understanding while keeping the package focused on operational application material.
