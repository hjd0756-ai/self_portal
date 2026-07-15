# Personal Portal V1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Build the approved local personal-portal shell with separated work/life entry points, configurable scenes, current focus, recent visits, scene search, and placeholder pages.

**Architecture:** A Next.js 16 App Router application renders the portal with Server Components and uses small Client Components only for search and forms. A server-only service layer owns Zod validation and domain rules; a raw-SQL repository persists data in a local SQLite file through `better-sqlite3`. Route handlers expose the same services to interactive UI without duplicating business logic.

**Tech Stack:** Node.js 24, Next.js 16, React 19, TypeScript, CSS Modules/global CSS, Zod, better-sqlite3, Vitest, Testing Library, Playwright, ESLint.

## Global Constraints

- Run locally on Node.js 24; use `npm.cmd` on Windows so PowerShell execution policy does not block `npm.ps1`.
- Bind the development and production server to localhost; do not add login, cloud sync, notifications, third-party integrations, or multi-user permissions.
- Persist only portal configuration in `data/portal.db`; keep database and environment files out of Git.
- Preserve the approved near-black, deep-blue-gray, low-glow visual direction and the 1200px desktop content width.
- Keep work and life as separate first-level sections; V1 ships one work scene and three life scenes.
- Scene search covers scene metadata only; space-internal content remains out of scope.
- All user input passes through Zod validation, slugs never change after creation, and scene paths must be internal absolute paths.
- Do not display invented counts, progress, or activity. Empty/unbuilt states must say so explicitly.
- Respect `prefers-reduced-motion` and support keyboard navigation at every interactive entry point.

---

## File Map

```text
src/
├── app/
│   ├── api/{focus,recent,scenes,scenes/[slug],search}/route.ts
│   ├── scenes/[slug]/page.tsx
│   ├── settings/page.tsx
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/
│   ├── focus-card.tsx
│   ├── portal-header.tsx
│   ├── portal-home.tsx
│   ├── scene-card.tsx
│   ├── scene-manager.tsx
│   └── scene-search.tsx
├── db/{connection,migrate,repository,schema,seed}.ts
├── lib/{contracts,errors,validation}.ts
└── services/portal-service.ts
tests/
├── components/portal-home.test.tsx
├── db/repository.test.ts
├── routes/api.test.ts
├── services/portal-service.test.ts
└── setup.ts
e2e/portal.spec.ts
data/.gitkeep
```

The repository is the only SQL-aware unit. The service is the only unit that enforces portal rules. Route handlers translate HTTP to service calls. Components consume typed view data and never import the database.

---

### Task 1: Application Foundation and Test Harness

**Files:**
- Create: `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`
- Create: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `tests/setup.ts`, `data/.gitkeep`
- Modify: `.gitignore`

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:watch`, `test:e2e`.
- Produces: path alias `@/* -> src/*` and a jsdom test environment.

- [x] **Step 1: Create package metadata and install locked dependencies**

Run:

```powershell
npm.cmd init -y
npm.cmd install next@^16 react@^19 react-dom@^19 zod@^4 better-sqlite3@^12 server-only
npm.cmd install -D typescript@^5 @types/node @types/react @types/react-dom @types/better-sqlite3 eslint eslint-config-next vitest jsdom @vitejs/plugin-react @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test
```

Replace `package.json` scripts with:

```json
{
  "scripts": {
    "dev": "next dev --hostname 127.0.0.1",
    "build": "next build",
    "start": "next start --hostname 127.0.0.1",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test"
  }
}
```

- [x] **Step 2: Add a failing smoke test**

Create `tests/components/portal-home.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import Home from '@/app/page'

it('introduces the personal portal', () => {
  render(<Home />)
  expect(screen.getByRole('heading', { name: '所有重要的生活场景，从这里开始。' })).toBeInTheDocument()
})
```

- [x] **Step 3: Configure Vitest and verify the test fails**

Create `vitest.config.ts` with jsdom, React plugin, `@` alias, and `tests/setup.ts`; import `@testing-library/jest-dom/vitest` in setup.

Run: `npm.cmd test -- tests/components/portal-home.test.tsx`

Expected: FAIL because `src/app/page.tsx` does not exist.

- [x] **Step 4: Implement the minimal app shell**

Create `src/app/page.tsx`:

```tsx
export default function Home() {
  return <main><h1>所有重要的生活场景，从这里开始。</h1></main>
}
```

Create the root layout with `lang="zh-CN"`, metadata title `NEBULA · 我的门户`, and `globals.css`. Set body margin to zero, background `#080a0f`, text `#f5f6f8`, and system sans-serif fonts.

- [x] **Step 5: Complete configuration and verify foundation**

Configure Next.js for Node runtime, ESLint flat config, strict TypeScript, Playwright `baseURL: http://127.0.0.1:3000`, and add `data/*.db*` to `.gitignore`.

Run:

```powershell
npm.cmd test -- tests/components/portal-home.test.tsx
npm.cmd run typecheck
npm.cmd run lint
```

Expected: all commands exit 0 and the smoke test reports 1 passed.

- [x] **Step 6: Commit**

```powershell
git add package.json package-lock.json next.config.ts tsconfig.json eslint.config.mjs vitest.config.ts playwright.config.ts src tests/setup.ts data/.gitkeep .gitignore
git commit -m "chore: initialize portal application"
```

---

### Task 2: SQLite Schema, Migration, and Idempotent Seed

**Files:**
- Create: `src/lib/contracts.ts`, `src/db/schema.ts`, `src/db/connection.ts`, `src/db/migrate.ts`, `src/db/seed.ts`, `src/db/repository.ts`
- Test: `tests/db/repository.test.ts`

**Interfaces:**
- Produces: `Space = 'work' | 'life'`, `Scene`, `FocusState`, `RecentVisit`, and `PortalRepository`.
- Produces: `createPortalRepository(dbPath?: string): PortalRepository`.
- Produces: `initializeDatabase(repository: PortalRepository): void`.

- [x] **Step 1: Define contracts and write failing seed tests**

Define `Scene` with `slug`, `space`, `name`, `subtitle`, `description`, `icon`, `accent`, `sortOrder`, `enabled`, `path`, and `builtIn`. Define repository methods:

```ts
export interface PortalRepository {
  migrate(): void
  seedBuiltIns(): void
  listScenes(options?: { includeDisabled?: boolean }): Scene[]
  getScene(slug: string): Scene | null
  insertScene(scene: Scene): Scene
  updateScene(slug: string, patch: SceneUpdate): Scene
  deleteScene(slug: string): void
  getFocus(): FocusState | null
  setFocus(focus: FocusState): FocusState
  clearFocus(): void
  recordVisit(slug: string, visitedAt: string): void
  listRecent(limit: number): RecentVisit[]
}
```

In `tests/db/repository.test.ts`, create each repository with a temporary database path and assert that two calls to `seedBuiltIns()` still produce exactly these slugs in order: `resume-screening`, `second-brain`, `reading`, `fitness`.

- [x] **Step 2: Run the repository test to verify failure**

Run: `npm.cmd test -- tests/db/repository.test.ts`

Expected: FAIL because `createPortalRepository` is missing.

- [x] **Step 3: Implement schema and repository**

Use STRICT SQLite tables:

```sql
CREATE TABLE IF NOT EXISTS scenes (
  slug TEXT PRIMARY KEY,
  space TEXT NOT NULL CHECK(space IN ('work','life')),
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  description TEXT NOT NULL,
  icon TEXT NOT NULL,
  accent TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
  path TEXT NOT NULL,
  built_in INTEGER NOT NULL CHECK(built_in IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS portal_state (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  focus_scene_slug TEXT,
  focus_next_step TEXT,
  FOREIGN KEY(focus_scene_slug) REFERENCES scenes(slug)
) STRICT;
CREATE TABLE IF NOT EXISTS recent_visits (
  scene_slug TEXT PRIMARY KEY,
  visited_at TEXT NOT NULL,
  FOREIGN KEY(scene_slug) REFERENCES scenes(slug) ON DELETE CASCADE
) STRICT;
```

Open `data/portal.db` by default, enable `foreign_keys`, set a 5-second timeout, and map SQLite integers to booleans at the repository boundary. Seed with `INSERT ... ON CONFLICT(slug) DO NOTHING` so user edits survive restarts.

Use these exact built-in records:

| slug | space | name | subtitle | path | icon | accent | sortOrder |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `resume-screening` | `work` | `简历筛选` | `RESUME SCREENING` | `/scenes/resume-screening` | `briefcase` | `#819fff` | 10 |
| `second-brain` | `life` | `我的第二大脑` | `SECOND BRAIN` | `/scenes/second-brain` | `spark` | `#819fff` | 10 |
| `reading` | `life` | `读书` | `READING` | `/scenes/reading` | `book` | `#c29fff` | 20 |
| `fitness` | `life` | `健身` | `FITNESS` | `/scenes/fitness` | `arrow-up-right` | `#62d3b1` | 30 |

- [x] **Step 4: Add persistence and constraint tests**

Test restart persistence, unique slug rejection, work/life constraint rejection, recent-visit upsert without duplicates, and three-item descending recent order.

Run: `npm.cmd test -- tests/db/repository.test.ts`

Expected: all repository tests pass.

- [x] **Step 5: Commit**

```powershell
git add src/lib/contracts.ts src/db tests/db/repository.test.ts
git commit -m "feat: add portal database repository"
```

---

### Task 3: Validation and Portal Domain Service

**Files:**
- Create: `src/lib/validation.ts`, `src/lib/errors.ts`, `src/services/portal-service.ts`
- Test: `tests/services/portal-service.test.ts`

**Interfaces:**
- Consumes: `PortalRepository`, `Scene`, `SceneUpdate`, `FocusState`.
- Produces: `createPortalService(repository): PortalService`.
- Produces methods `getHomeData`, `getScene`, `createScene`, `updateScene`, `deleteScene`, `searchScenes`, `setFocus`, `clearFocus`, `recordVisit`.

- [x] **Step 1: Write failing service rule tests**

Cover these exact rules:

```ts
it('rejects external paths', () => expect(() => service.createScene(validScene({ path: 'https://example.com' }))).toThrow('场景路径必须是站内路径'))
it('does not allow a built-in scene to be deleted', () => expect(() => service.deleteScene('reading')).toThrow('内置场景不能删除'))
it('clears focus when its scene is disabled', () => { service.setFocus({ sceneSlug: 'reading', nextStep: '继续阅读' }); service.updateScene('reading', { enabled: false }); expect(service.getHomeData().focus).toBeNull() })
it('searches name subtitle and description case-insensitively', () => expect(service.searchScenes('second brain').map(s => s.slug)).toContain('second-brain'))
```

- [x] **Step 2: Run tests to verify failure**

Run: `npm.cmd test -- tests/services/portal-service.test.ts`

Expected: FAIL because the service and schemas are missing.

- [x] **Step 3: Implement Zod schemas and errors**

Use `z.enum(['work','life'])`, slug regex `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, internal path regex `/^\/(?!\/)/`, hex accent regex `/^#[0-9a-fA-F]{6}$/`, trimmed names of 1–40 characters, descriptions of 1–240 characters, and focus next steps of 1–120 characters. Define `ValidationError`, `NotFoundError`, and `ConflictError` with stable error codes.

- [x] **Step 4: Implement service rules**

`getHomeData()` returns enabled scenes grouped by `work` and `life`, focus joined to its scene, and at most three recent enabled scenes. `updateScene()` ignores attempts to change `slug`, validates the merged record, clears focus when disabling the focused scene, and returns the saved scene. `searchScenes()` returns enabled matches ordered by space and sort order.

- [x] **Step 5: Verify service tests and commit**

Run: `npm.cmd test -- tests/services/portal-service.test.ts tests/db/repository.test.ts`

Expected: all tests pass.

```powershell
git add src/lib/validation.ts src/lib/errors.ts src/services tests/services/portal-service.test.ts
git commit -m "feat: add portal domain service"
```

---

### Task 4: Route Handler API

**Files:**
- Create: `src/app/api/scenes/route.ts`, `src/app/api/scenes/[slug]/route.ts`, `src/app/api/focus/route.ts`, `src/app/api/recent/route.ts`, `src/app/api/search/route.ts`
- Create: `src/lib/http.ts`, `src/lib/portal.ts`
- Test: `tests/routes/api.test.ts`

**Interfaces:**
- Consumes: singleton `portalService` from `src/lib/portal.ts`.
- Produces JSON envelope `{ data: T }` on success and `{ error: { code, message, fields? } }` on failure.

`src/lib/portal.ts` creates the repository once per server process, calls `migrate()` and `seedBuiltIns()` before exporting the singleton service, and honors `PORTAL_DB_PATH` for tests.

- [x] **Step 1: Write failing route tests**

Call exported route functions with `Request` objects and assert:

- `GET /api/scenes` returns the four seeded scenes.
- malformed `POST /api/scenes` returns 400 and field errors.
- duplicate slug returns 409.
- missing scene returns 404.
- deleting a built-in scene returns 409.
- `PUT /api/focus` and `DELETE /api/focus` return the resulting focus state.
- `POST /api/recent` rejects an unknown scene.
- `GET /api/search?q=读书` returns only the reading scene.

- [x] **Step 2: Run route tests to verify failure**

Run: `npm.cmd test -- tests/routes/api.test.ts`

Expected: FAIL because route handlers are missing.

- [x] **Step 3: Implement HTTP mapping and handlers**

Map `ValidationError -> 400`, `NotFoundError -> 404`, `ConflictError -> 409`, and unknown errors to status 500 with message `门户暂时无法完成此操作`. Keep stack traces server-side. Each handler parses JSON once, delegates to the service, and returns `Response.json`.

- [x] **Step 4: Verify API behavior and commit**

Run: `npm.cmd test -- tests/routes/api.test.ts tests/services/portal-service.test.ts`

Expected: all tests pass.

```powershell
git add src/app/api src/lib/http.ts src/lib/portal.ts tests/routes/api.test.ts
git commit -m "feat: expose portal APIs"
```

---

### Task 5: Approved Portal Homepage

**Files:**
- Create: `src/components/portal-header.tsx`, `src/components/focus-card.tsx`, `src/components/scene-card.tsx`, `src/components/portal-home.tsx`
- Modify: `src/app/page.tsx`, `src/app/globals.css`, `tests/components/portal-home.test.tsx`

**Interfaces:**
- Consumes: `HomeData` from `PortalService.getHomeData()`.
- Produces: semantic links for every scene and `/settings`, with no client-side database access.

- [x] **Step 1: Expand the failing component tests**

Render `PortalHome` with fixture data and assert one `工作空间` heading, one `生活空间` heading, the four scene names, an accessible `搜索场景` control, and no invented counts. Add an empty-state test asserting `还没有最近访问的场景`.

- [x] **Step 2: Run tests to verify failure**

Run: `npm.cmd test -- tests/components/portal-home.test.tsx`

Expected: FAIL because the components do not exist.

- [x] **Step 3: Implement semantic component structure**

`page.tsx` calls `portalService.getHomeData()` in a try/catch. Success renders `PortalHome`; failure renders the same header and section skeleton plus `门户数据暂时无法读取` and a reload button. `SceneCard` renders an internal `Link`, its visible name/subtitle/description, and an `aria-label` of `进入场景：<name>`.

- [x] **Step 4: Implement the approved visual tokens**

Use these exact CSS variables:

```css
:root {
  --bg: #080a0f;
  --surface: #11151e;
  --surface-strong: #18202e;
  --line: rgba(255,255,255,.09);
  --text: #f5f6f8;
  --muted: #8994a6;
  --blue: #819fff;
  --violet: #c29fff;
  --content: 1200px;
}
```

Desktop: two-column hero, full-width work card, three-column life grid. Below 850px: all become one column. Cards move up 4px on hover, show a visible `:focus-visible` outline, and disable transforms inside `@media (prefers-reduced-motion: reduce)`.

- [x] **Step 5: Verify homepage and commit**

Run:

```powershell
npm.cmd test -- tests/components/portal-home.test.tsx
npm.cmd run typecheck
npm.cmd run lint
```

Expected: all commands exit 0.

```powershell
git add src/app/page.tsx src/app/globals.css src/components tests/components/portal-home.test.tsx
git commit -m "feat: build portal homepage"
```

---

### Task 6: Search, Focus, and Scene Management

**Files:**
- Create: `src/components/scene-search.tsx`, `src/components/scene-manager.tsx`, `src/app/settings/page.tsx`
- Modify: `src/components/focus-card.tsx`, `src/components/portal-header.tsx`
- Test: `tests/components/portal-controls.test.tsx`

**Interfaces:**
- Consumes: `/api/search`, `/api/focus`, `/api/scenes`, `/api/scenes/[slug]`.
- Produces: keyboard-accessible search dialog and scene-management form.

- [x] **Step 1: Write failing interaction tests**

Using mocked `fetch`, verify Cmd/Ctrl+K opens search, Escape closes it, ArrowDown/ArrowUp changes the active option, Enter navigates to the selected internal path, and no-result state links to settings. Verify scene form retains values after a 400 response and displays returned field errors.

- [x] **Step 2: Run tests to verify failure**

Run: `npm.cmd test -- tests/components/portal-controls.test.tsx`

Expected: FAIL because controls are missing.

- [x] **Step 3: Implement search and focus controls**

Debounce search by 150ms; do not request when the trimmed query is empty. Use a dialog with listbox semantics and active-descendant. Focus editing uses a scene select plus next-step input, saves through `PUT /api/focus`, and offers a clear button through `DELETE /api/focus`.

- [x] **Step 4: Implement scene management**

Render work and life lists separately. Create/edit fields match the scene schema; slug becomes read-only after creation. Provide move-up/move-down buttons rather than drag-only sorting. Built-ins show `内置` and have no delete action; custom scenes require an inline confirmation before DELETE. After each success, refresh server data with `router.refresh()`.

- [x] **Step 5: Verify controls and commit**

Run:

```powershell
npm.cmd test -- tests/components/portal-controls.test.tsx tests/routes/api.test.ts
npm.cmd run typecheck
npm.cmd run lint
```

Expected: all commands exit 0.

```powershell
git add src/components src/app/settings tests/components/portal-controls.test.tsx
git commit -m "feat: add portal controls"
```

---

### Task 7: Scene Placeholder Pages and Recent Visits

**Files:**
- Create: `src/app/scenes/[slug]/page.tsx`, `src/components/recent-visit-tracker.tsx`, `src/app/not-found.tsx`, `src/app/error.tsx`
- Test: `tests/components/scene-page.test.tsx`

**Interfaces:**
- Consumes: `portalService.getScene(slug)` and `POST /api/recent`.
- Produces: consistent placeholder page for all valid scenes and a safe fallback for unknown paths.

- [x] **Step 1: Write failing page tests**

Assert a valid scene page shows scene name, space label, description, `这个空间即将建设`, and `返回门户`. Assert an unknown slug shows `这个场景还不存在` and links to `/settings`. Assert the visit tracker posts the slug once after mount.

- [x] **Step 2: Run tests to verify failure**

Run: `npm.cmd test -- tests/components/scene-page.test.tsx`

Expected: FAIL because the dynamic page is missing.

- [x] **Step 3: Implement placeholder and failure pages**

Resolve the awaited Next.js 16 `params`, fetch the scene directly through the service, and call `notFound()` for an unknown slug. Use the scene accent only for a constrained CSS custom property value already validated by Zod. The client tracker sends `{ sceneSlug }` to `/api/recent`; failure is non-blocking and logs no personal data.

- [x] **Step 4: Verify pages and commit**

Run:

```powershell
npm.cmd test -- tests/components/scene-page.test.tsx
npm.cmd run typecheck
npm.cmd run lint
```

Expected: all commands exit 0.

```powershell
git add src/app/scenes src/app/not-found.tsx src/app/error.tsx src/components/recent-visit-tracker.tsx tests/components/scene-page.test.tsx
git commit -m "feat: add scene placeholder pages"
```

---

### Task 8: End-to-End Acceptance, Visual QA, and Project Handoff

**Files:**
- Create: `e2e/portal.spec.ts`
- Modify: `README.md`, `docs/superpowers/plans/2026-07-15-personal-portal-v1.md`

**Interfaces:**
- Consumes: complete portal application.
- Produces: repeatable acceptance suite and updated project status.

- [x] **Step 1: Write failing Playwright acceptance tests**

Cover desktop and mobile projects with isolated temporary database paths. Test: four seeded entries; work/life separation; scene navigation and return; recent ordering; search by Chinese and English metadata; no-result state; focus set/clear; custom scene creation, ordering, disable/enable, restart persistence; unknown scene fallback; and keyboard-only traversal.

- [x] **Step 2: Run E2E tests to verify at least one failure**

Run: `npm.cmd run test:e2e`

Expected: FAIL until Playwright webServer and database reset hooks are complete.

- [x] **Step 3: Complete deterministic E2E setup**

Set `PORTAL_DB_PATH` to a per-worker temp file, initialize before each suite, and remove it after the suite. Configure Playwright projects for Desktop Chrome at 1440×1000 and Mobile Chrome at 390×844. Capture screenshots only on failure.

- [x] **Step 4: Perform visual and accessibility QA**

At 1440px, verify the hero is two columns, work is full width, and life is three columns. At 390px, verify a single column with no horizontal scroll. Check visible focus, reduced motion, dialog focus return, text contrast, empty states, and that no fabricated counts appear.

- [x] **Step 5: Run the full release gate**

Run:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
```

Expected: every command exits 0; Vitest and Playwright report zero failures; Next.js production build completes.

- [x] **Step 6: Update project documentation**

In `README.md`, change portal development status to completed only after Step 5 passes, mark the V1 implementation-plan and implementation checklist items complete, and add local commands:

```powershell
npm.cmd install
npm.cmd run dev
```

Keep every concrete space marked unbuilt.

- [x] **Step 7: Commit**

```powershell
git add e2e playwright.config.ts README.md docs/superpowers/plans/2026-07-15-personal-portal-v1.md
git commit -m "test: verify portal V1 acceptance"
```

---

## Final Acceptance Checklist

- [x] The homepage matches the approved dark portal composition and separates work from life.
- [x] Exactly four seeded scenes appear without fabricated metrics.
- [x] Scene configuration, focus, and recent visits survive a server restart.
- [x] Search is scene-only, keyboard accessible, and handles no results.
- [x] Built-in scenes cannot be deleted; custom scenes can be managed safely.
- [x] Valid scene routes show honest placeholders; unknown routes show a useful fallback.
- [x] Desktop and mobile layouts pass visual QA and reduced-motion checks.
- [x] Lint, typecheck, unit/component tests, production build, and E2E tests all pass.
- [x] README remains the project-level index and concrete spaces remain outside Portal V1.
