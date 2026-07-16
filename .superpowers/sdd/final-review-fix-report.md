# Portal V1 Final Review Fix Report

## Result

All six final-review findings were fixed within Portal V1 scope. No Monorepo or Second Brain runtime code was added.

Implementation commit: `1136cc8 fix: address portal final review findings`

## TDD evidence

### 1. Production pages do not freeze SQLite state

- RED: `npm.cmd run build; if ($LASTEXITCODE -eq 0) { npm.cmd run test:production }`
  - Build classified `/` and `/settings` as static (`○`).
  - The production acceptance failed with `/ did not reflect SQLite state changed after next start`.
- GREEN: the same command exited 0 after adding `export const dynamic = 'force-dynamic'` to both SQLite-backed pages.
  - Build classified `/` and `/settings` as dynamic (`ƒ`).
  - A real `next start` process accepted a post-start API mutation, and both `/` and `/settings` HTML contained the new scene.
  - `.next/prerender-manifest.json` contained neither `/` nor `/settings` in permanent routes.

### 2. Internal navigation rejects external bypasses

- RED: `npm.cmd test -- tests/services/portal-service.test.ts tests/routes/api.test.ts tests/components/portal-controls.test.tsx`
  - Three focused failures: service accepted `/\\evil.example/path`, API returned 200, and search called `router.push` with the bypass path.
- GREEN: the same command exited 0 with 52/52 tests after centralizing the decision in `isSafeInternalPath`.
  - Raw backslashes, controls, protocol-relative paths, absolute URLs, and cross-origin URL resolutions are rejected.
  - `/scenes/reading` remains valid.

### 3. Built-in scene invariants are server-owned

- RED: `npm.cmd test -- tests/services/portal-service.test.ts tests/routes/api.test.ts tests/components/portal-controls.test.tsx`
  - Nine focused failures showed client `builtIn: true` was persisted, six forbidden built-in fields were editable through the service, the API accepted forbidden updates, and the UI exposed forbidden controls.
- GREEN: the same command exited 0 with 61/61 tests.
  - Creation schema always writes `builtIn: false` regardless of client input.
  - Built-in update schema accepts only `description`, `sortOrder`, and `enabled`.
  - Custom scenes retain their existing editable fields.
  - Built-in editing UI submits only the three allowed fields.

### 4. E2E teardown detects orphan listeners

- RED: `npm.cmd test -- tests/server-lifecycle.test.ts`
  - The focused test opened a real listener on port 3200 with an absent tracked PID; `stopServer` incorrectly resolved immediately.
- GREEN: the same command exited 0 with 5/5 tests after the absent-PID branch began awaiting the existing port-closure check.
  - A remaining listener now fails clearly after the closure timeout, and no unverified listener is killed.

### 5. Field errors are associated with controls

- RED: `npm.cmd test -- tests/components/portal-controls.test.tsx -t "retains submitted values"`
  - The slug control lacked `aria-invalid` and `aria-describedby`.
- GREEN: the same command exited 0 (1 passed, 15 skipped).
  - Every scene form field uses a stable `scene-<field>` ID and `scene-<field>-error` description ID when the API returns that field.
  - Focused assertions cover slug and name.
  - Root/request errors remain in `role="alert"` with `aria-live="polite"`.

### 6. Configuration test name covers generated and local artifacts

- RED: `npm.cmd test -- tests/config/test-names.test.ts`
  - The guard found only the old Next.js-generated-types description.
- GREEN: `npm.cmd test -- tests/config/test-names.test.ts tests/config/generated-files.test.ts` exited 0 with 2/2 tests after renaming the configuration test.

## Complete release gate

Fresh final results:

| Command | Result |
| --- | --- |
| `npm.cmd run lint` | Exit 0, no warnings or errors |
| `npm.cmd run typecheck` | Exit 0; Next route types generated and `tsc --noEmit` passed |
| `npm.cmd test` | Exit 0; 9 files, 87 tests passed |
| `npm.cmd run build` | Exit 0; `/` and `/settings` reported dynamic |
| `npm.cmd run test:production` | Exit 0; post-start SQLite mutation visible on both pages and absent from prerender manifest |
| `npm.cmd run test:e2e` | Exit 0; 12/12 Playwright tests passed across desktop and mobile |
| `git diff --check` | Exit 0 |
| port check | No listeners on 3100 or 3200 |

The first release-gate pass surfaced one lint warning (`_ignored`) and two TypeScript errors (Zod `strict` signature and a test tuple inference). They were corrected, and the commands above were rerun successfully with clean output.

## Self-review

- Scope: changes are limited to the six findings, their regression coverage, and the production acceptance script.
- Security: service validation and client search share one origin-resolution predicate; server validation remains authoritative.
- Data ownership: repositories still persist the full `Scene` model, while creation/update DTO validation now supplies the server-owned invariants before repository calls.
- Accessibility: field error IDs are deterministic and only referenced while the corresponding error is present; request-level errors remain live alerts.
- Lifecycle safety: the absent-PID path only observes port closure and never attempts to kill an unidentified process.
- Generated artifacts: build, typegen, production acceptance, and Playwright left no tracked or untracked generated files.

## Concerns

None. The implementation preserves the existing public copy and visual direction, and the final release gate is clean.
