# Portal V1 Finalization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove Next.js-generated workspace pollution, prove the portal release gate from a clean checkout state, and merge `codex/portal-v1` into `main` without carrying generated artifacts.

**Architecture:** Keep the existing portal application unchanged. Treat Next.js declarations and TypeScript build metadata as generated files, generate route types explicitly before type checking, and lock the expected configuration with a focused regression test.

**Tech Stack:** Next.js 16.2.10, TypeScript 5.9, Vitest 4, Playwright 1.61, Git worktrees, PowerShell on Windows.

## Global Constraints

- Use `npm.cmd` for every npm command on Windows.
- Do not change portal behavior, UI, database schema, or API contracts in this plan.
- Follow the Next.js 16 recommendation to ignore generated `next-env.d.ts`.
- Never stage `.next/`, `next-env.d.ts`, `*.tsbuildinfo`, SQLite files, visual-companion state, or other generated artifacts.
- Run the full release gate before merging and again after merging into `main`.

---

### Task 1: Generated-file cleanliness regression

**Files:**
- Create: `tests/config/generated-files.test.ts`
- Modify: `.gitignore`
- Modify: `package.json`
- Modify: `tsconfig.json`
- Generated and ignored: `next-env.d.ts`, `tsconfig.tsbuildinfo`

**Interfaces:**
- Consumes: repository root configuration files.
- Produces: `npm.cmd run typecheck` that runs `next typegen && tsc --noEmit` and a clean Git worktree after Next.js commands.

- [ ] **Step 1: Write the failing configuration test**

Create `tests/config/generated-files.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function readJson(path: string) {
  return JSON.parse(readFileSync(resolve(process.cwd(), path), 'utf8')) as Record<string, unknown>
}

it('keeps Next.js generated type files out of Git changes', () => {
  const gitignore = readFileSync(resolve(process.cwd(), '.gitignore'), 'utf8').split(/\r?\n/)
  const tsconfig = readJson('tsconfig.json') as { include: string[] }
  const packageJson = readJson('package.json') as { scripts: Record<string, string> }

  expect(gitignore).toContain('next-env.d.ts')
  expect(gitignore).toContain('*.tsbuildinfo')
  expect(tsconfig.include).toContain('next-env.d.ts')
  expect(tsconfig.include).toContain('.next/types/**/*.ts')
  expect(tsconfig.include).toContain('.next/dev/types/**/*.ts')
  expect(packageJson.scripts.typecheck).toBe('next typegen && tsc --noEmit')
})
```

- [ ] **Step 2: Run the test and verify RED**

Run:

```powershell
npm.cmd test -- tests/config/generated-files.test.ts
```

Expected: FAIL because `.gitignore` does not contain `next-env.d.ts` or `*.tsbuildinfo`, and `typecheck` does not run `next typegen`.

- [ ] **Step 3: Apply the minimal configuration fix**

Append to `.gitignore`:

```gitignore
next-env.d.ts
*.tsbuildinfo
```

Change the `typecheck` script in `package.json`:

```json
"typecheck": "next typegen && tsc --noEmit"
```

Keep `tsconfig.json` in the Next.js-generated expanded JSON format and ensure the include list is exactly:

```json
"include": [
  "next-env.d.ts",
  "**/*.ts",
  "**/*.tsx",
  ".next/types/**/*.ts",
  ".next/dev/types/**/*.ts"
]
```

Do not add `next-env.d.ts` to Git.

- [ ] **Step 4: Verify GREEN and command-level cleanliness**

Run:

```powershell
npm.cmd test -- tests/config/generated-files.test.ts
npm.cmd run typecheck
npm.cmd run build
git status --short
```

Expected: the focused test, typecheck and build exit 0; `git status --short` lists only the intended source/configuration changes and no generated declarations or build metadata.

- [ ] **Step 5: Commit the fix**

```powershell
git add .gitignore package.json tsconfig.json tests/config/generated-files.test.ts docs/superpowers/specs/2026-07-16-space-integration-design.md docs/superpowers/plans/2026-07-16-portal-v1-finalization.md docs/superpowers/plans/2026-07-16-space-integration-foundation.md
git diff --cached --check
git commit -m "fix: keep Next generated files out of Git"
```

---

### Task 2: Release gate and local merge

**Files:**
- Verify: all tracked portal files.
- Update: no application files unless the release gate exposes a regression.

**Interfaces:**
- Consumes: the complete `codex/portal-v1` branch.
- Produces: verified `main` containing the portal V1 commits and documentation.

- [ ] **Step 1: Stop ad-hoc preview processes**

Identify listeners created for this portal on ports `3100` and `3200`. Verify process command lines before terminating them. Wait until both ports are no longer listening. Stop the visual-companion session with its provided `stop-server.sh` before removing the worktree.

- [ ] **Step 2: Run the complete branch release gate**

Run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
git diff --check
git status --short
```

Expected: ESLint and TypeScript exit 0; Vitest reports zero failures; Next.js production build succeeds; both Playwright projects report zero failures; Git is clean.

- [ ] **Step 3: Detect the worktree and base branch**

Run:

```powershell
git rev-parse --git-dir
git rev-parse --git-common-dir
git branch --show-current
git merge-base HEAD main
```

Expected: current branch is `codex/portal-v1`, the Git directory differs from the common directory, and the base branch is `main`.

- [ ] **Step 4: Merge from the main repository root**

From `C:\Users\donnyhong\Documents\门户`:

```powershell
git status --short
git switch main
git pull --ff-only origin main
git merge --no-ff codex/portal-v1 -m "merge: complete portal V1"
```

Expected: the main repository is clean before merge, pull is fast-forward or already current, and the merge completes without conflicts.

- [ ] **Step 5: Verify the merged result**

From the main repository root run:

```powershell
npm.cmd install
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
git status --short
```

Expected: every command exits 0 and Git remains clean.

- [ ] **Step 6: Publish and clean up**

```powershell
git push origin main
git worktree remove "C:\Users\donnyhong\Documents\门户\.worktrees\portal-v1"
git worktree prune
git branch -d codex/portal-v1
```

Expected: remote `main` contains the merge, the owned `.worktrees/portal-v1` worktree is removed, and the merged feature branch is deleted locally.
