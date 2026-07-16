# Space Integration Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the repository to an npm-workspaces Monorepo, add the V1 space contract, and connect a minimal independent Second Brain application through the portal-owned `/spaces/second-brain` address.

**Architecture:** `apps/portal` and `apps/second-brain` run as independent Next.js applications with separate data boundaries. `packages/space-contract` supplies strict shared schemas; the portal owns registration, health checks, the user-facing launcher page, and fallback rewrites to the Second Brain origin.

**Tech Stack:** npm workspaces, Node.js 24, Next.js 16, React 19, TypeScript 5.9, Zod 4, SQLite, Vitest, Testing Library, Playwright.

## Global Constraints

- Start only after Portal V1 is merged and verified on `main`.
- Create branch `codex/second-brain-foundation` from updated `main` in a Superpowers-owned worktree.
- Preserve all existing portal behavior and visual tokens outside the approved Second Brain status changes.
- Keep the browser origin on `127.0.0.1:3100`; never expose port `3201` in portal UI.
- Keep portal and Second Brain databases, services, tests and environment variables independent.
- Do not implement Second Brain knowledge entries, editing, tags, search or synchronization in this plan.
- Use TDD for every new contract, health-check and routing behavior.

---

### Task 1: npm-workspaces Monorepo migration

**Files:**
- Create: root `package.json`
- Create: `apps/portal/package.json`
- Move: existing portal application/config/tests into `apps/portal/`
- Keep: `README.md`, `docs/`, `.gitignore` at repository root
- Modify: `package-lock.json`

**Interfaces:**
- Consumes: the verified Portal V1 repository.
- Produces: workspaces `@self-portal/portal`, `@self-portal/second-brain`, and `@self-portal/space-contract`; root orchestration commands.

- [ ] **Step 1: Record the passing portal baseline**

Run from the repository root:

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Expected: all commands exit 0 before any move.

- [ ] **Step 2: Move the portal as one mechanical refactor**

Create `apps/portal`, then use `git mv` to move these tracked roots into it:

```text
data/
e2e/
src/
tests/
eslint.config.mjs
next.config.ts
playwright.config.ts
tsconfig.json
vitest.config.ts
```

Do not move `README.md`, `docs/`, `.gitignore`, or the root lockfile.

- [ ] **Step 3: Create workspace package metadata**

Root `package.json`:

```json
{
  "name": "self-portal-workspace",
  "version": "1.0.0",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "dev": "concurrently -k -n portal,second-brain \"npm:dev:portal\" \"npm:dev:second-brain\"",
    "dev:portal": "npm run dev --workspace @self-portal/portal",
    "dev:second-brain": "npm run dev --workspace @self-portal/second-brain",
    "lint": "npm run lint --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "test": "npm run test --workspaces --if-present",
    "build": "npm run build --workspaces --if-present",
    "test:e2e": "npm run test:e2e --workspace @self-portal/portal"
  },
  "devDependencies": {
    "concurrently": "^9.2.1"
  }
}
```

Create `apps/portal/package.json` from the existing package metadata, rename it to `@self-portal/portal`, and use:

```json
{
  "scripts": {
    "dev": "next dev --hostname 127.0.0.1 --port 3100",
    "build": "next build",
    "start": "next start --hostname 127.0.0.1 --port 3100",
    "lint": "eslint .",
    "typecheck": "next typegen && tsc --noEmit",
    "test": "vitest run",
    "test:e2e": "playwright test"
  }
}
```

- [ ] **Step 4: Install and verify the mechanical migration**

Run:

```powershell
npm.cmd install
npm.cmd run lint --workspace @self-portal/portal
npm.cmd run typecheck --workspace @self-portal/portal
npm.cmd run test --workspace @self-portal/portal
npm.cmd run build --workspace @self-portal/portal
```

Expected: the existing portal suite passes unchanged from its new directory.

- [ ] **Step 5: Commit**

```powershell
git add package.json package-lock.json apps/portal README.md
git commit -m "refactor: move portal into monorepo workspace"
```

---

### Task 2: Shared V1 space contract

**Files:**
- Create: `packages/space-contract/package.json`
- Create: `packages/space-contract/tsconfig.json`
- Create: `packages/space-contract/vitest.config.ts`
- Create: `packages/space-contract/src/index.ts`
- Test: `packages/space-contract/tests/contract.test.ts`

**Interfaces:**
- Produces: `SpaceManifest`, `SpaceHealth`, `spaceManifestSchema`, `spaceHealthSchema`, `parseSpaceManifest`, `parseSpaceHealth`.

- [ ] **Step 1: Write failing contract tests**

Create `packages/space-contract/package.json`:

```json
{
  "name": "@self-portal/space-contract",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "exports": "./src/index.ts",
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "vitest run"
  },
  "dependencies": { "zod": "^4.4.3" },
  "devDependencies": { "typescript": "^5.9.3", "vitest": "^4.1.10" }
}
```

Create `packages/space-contract/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": ["vitest/globals"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts"]
}
```

Create `packages/space-contract/vitest.config.ts` with `environment: 'node'`, then create `tests/contract.test.ts`. Test the approved Second Brain manifest and health response, then assert rejection of protocol version `2`, `basePath: 'http://example.com'`, a mismatched `spaceId`, and extra field `token`.

```ts
import { parseSpaceHealth, parseSpaceManifest } from '../src'

const manifest = {
  protocolVersion: 1,
  id: 'second-brain',
  name: '我的第二大脑',
  category: 'life',
  basePath: '/spaces/second-brain',
  healthPath: '/api/health',
} as const

it('accepts the V1 Second Brain contract', () => {
  expect(parseSpaceManifest(manifest)).toEqual(manifest)
  expect(parseSpaceHealth({ protocolVersion: 1, spaceId: 'second-brain', status: 'ready' }, manifest))
    .toEqual({ protocolVersion: 1, spaceId: 'second-brain', status: 'ready' })
})

it.each([
  { ...manifest, protocolVersion: 2 },
  { ...manifest, basePath: 'http://example.com' },
  { ...manifest, token: 'secret' },
])('rejects an invalid manifest', (candidate) => {
  expect(() => parseSpaceManifest(candidate)).toThrow()
})

it('rejects a health response for another space', () => {
  expect(() => parseSpaceHealth({ protocolVersion: 1, spaceId: 'reading', status: 'ready' }, manifest)).toThrow()
})
```

- [ ] **Step 2: Run and verify RED**

```powershell
npm.cmd test --workspace @self-portal/space-contract
```

Expected: FAIL because the package and parsers do not exist.

- [ ] **Step 3: Implement strict schemas**

Create `packages/space-contract/src/index.ts`:

```ts
import { z } from 'zod'

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const spaceManifestSchema = z.object({
  protocolVersion: z.literal(1),
  id: z.string().regex(slug),
  name: z.string().trim().min(1).max(40),
  category: z.enum(['work', 'life']),
  basePath: z.string().regex(/^\/spaces\/[a-z0-9]+(?:-[a-z0-9]+)*$/),
  healthPath: z.literal('/api/health'),
}).strict()

export const spaceHealthSchema = z.object({
  protocolVersion: z.literal(1),
  spaceId: z.string().regex(slug),
  status: z.literal('ready'),
}).strict()

export type SpaceManifest = z.infer<typeof spaceManifestSchema>
export type SpaceHealth = z.infer<typeof spaceHealthSchema>

export function parseSpaceManifest(value: unknown): SpaceManifest {
  const manifest = spaceManifestSchema.parse(value)
  if (manifest.basePath !== `/spaces/${manifest.id}`) {
    throw new Error('Space basePath must match its id')
  }
  return manifest
}

export function parseSpaceHealth(value: unknown, manifest: SpaceManifest): SpaceHealth {
  const health = spaceHealthSchema.parse(value)
  if (health.spaceId !== manifest.id) throw new Error('Health response spaceId mismatch')
  return health
}
```

- [ ] **Step 4: Verify GREEN and commit**

```powershell
npm.cmd install
npm.cmd test --workspace @self-portal/space-contract
npm.cmd run typecheck --workspace @self-portal/space-contract
git add packages/space-contract package.json package-lock.json
git commit -m "feat: add shared space contract"
```

---

### Task 3: Minimal independent Second Brain application

**Files:**
- Create: `apps/second-brain/package.json`
- Create: `apps/second-brain/next.config.ts`
- Create: `apps/second-brain/tsconfig.json`
- Create: `apps/second-brain/src/app/layout.tsx`
- Create: `apps/second-brain/src/app/page.tsx`
- Create: `apps/second-brain/src/app/home/page.tsx`
- Create: `apps/second-brain/src/app/api/health/route.ts`
- Create: `apps/second-brain/src/app/globals.css`
- Test: `apps/second-brain/tests/health.test.ts`
- Test: `apps/second-brain/tests/home.test.tsx`

**Interfaces:**
- Consumes: `@self-portal/space-contract`.
- Produces: `GET /spaces/second-brain/api/health` and a minimal `/spaces/second-brain/home` shell.

- [ ] **Step 1: Write failing health and shell tests**

Create `apps/second-brain/package.json` with name `@self-portal/second-brain`, dependency `@self-portal/space-contract: "*"`, Next 16, React 19 and Zod 4, plus these scripts:

```json
{
  "scripts": {
    "dev": "next dev --hostname 127.0.0.1 --port 3201",
    "build": "next build",
    "start": "next start --hostname 127.0.0.1 --port 3201",
    "lint": "eslint .",
    "typecheck": "next typegen && tsc --noEmit",
    "test": "vitest run"
  }
}
```

Create strict Next.js TypeScript, ESLint and Vitest configuration using jsdom and Testing Library. Write `tests/health.test.ts` to call the exported `GET` handler and assert `{ protocolVersion: 1, spaceId: 'second-brain', status: 'ready' }`. Write `tests/home.test.tsx` to render the home page and assert headings `我的第二大脑` and `这个空间正在建设`, with no text matching `\d+\s*(条|篇|个)`.

- [ ] **Step 2: Run and verify RED**

```powershell
npm.cmd test --workspace @self-portal/second-brain
```

Expected: FAIL because the Second Brain app does not exist.

- [ ] **Step 3: Implement the minimal app**

Create `next.config.ts`:

```ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  basePath: '/spaces/second-brain',
  transpilePackages: ['@self-portal/space-contract'],
}

export default nextConfig
```

Create `src/app/api/health/route.ts`:

```ts
import { parseSpaceHealth, parseSpaceManifest } from '@self-portal/space-contract'

const manifest = parseSpaceManifest({
  protocolVersion: 1,
  id: 'second-brain',
  name: '我的第二大脑',
  category: 'life',
  basePath: '/spaces/second-brain',
  healthPath: '/api/health',
})

export function GET() {
  return Response.json(parseSpaceHealth({
    protocolVersion: 1,
    spaceId: 'second-brain',
    status: 'ready',
  }, manifest))
}
```

Create `src/app/page.tsx` that calls `redirect('/spaces/second-brain/home')`. Create `src/app/home/page.tsx` with semantic headings `我的第二大脑` and `这个空间正在建设`, an honest scope description and a link back to `http://127.0.0.1:3100`. Use the approved near-black, deep-blue-gray and restrained blue-glow tokens in `globals.css`; do not add fabricated metrics.

- [ ] **Step 4: Verify GREEN and commit**

```powershell
npm.cmd install
npm.cmd test --workspace @self-portal/second-brain
npm.cmd run typecheck --workspace @self-portal/second-brain
npm.cmd run build --workspace @self-portal/second-brain
git add apps/second-brain package-lock.json
git commit -m "feat: add second brain application shell"
```

---

### Task 4: Portal registration, health and unified launcher

**Files:**
- Create: `apps/portal/src/spaces/registry.ts`
- Create: `apps/portal/src/spaces/health.ts`
- Create: `apps/portal/src/app/spaces/[spaceId]/page.tsx`
- Modify: `apps/portal/next.config.ts`
- Modify: `apps/portal/src/app/page.tsx`
- Modify: `apps/portal/src/components/portal-home.tsx`
- Modify: `apps/portal/src/components/scene-card.tsx`
- Modify: `apps/portal/src/db/migrate.ts`
- Test: `apps/portal/tests/spaces/health.test.ts`
- Test: `apps/portal/tests/components/space-launcher.test.tsx`
- Test: `apps/portal/tests/db/repository.test.ts`

**Interfaces:**
- Produces: `getSpaceRegistration(id)`, `checkSpaceHealth(registration, options?)`, and portal launcher status `ready | offline | incompatible | unknown`.

- [ ] **Step 1: Write failing health tests**

Using injected `fetch`, assert:

- valid health returns `ready`;
- connection rejection and abort timeout return `offline`;
- invalid protocol or mismatched space ID returns `incompatible`;
- the request URL is `${origin}${basePath}${healthPath}` and the default timeout is 700ms.

- [ ] **Step 2: Write failing launcher and migration tests**

Assert that:

- an available Second Brain redirects to `/spaces/second-brain/home`;
- an offline Second Brain renders `空间尚未启动`, `检查空间状态`, and `返回门户`;
- an unknown ID renders `这个空间还不存在` and links to settings;
- an existing database with `/scenes/second-brain` migrates to `/spaces/second-brain` without changing user-editable scene text.

- [ ] **Step 3: Run and verify RED**

```powershell
npm.cmd test --workspace @self-portal/portal -- tests/spaces/health.test.ts tests/components/space-launcher.test.tsx tests/db/repository.test.ts
```

Expected: FAIL because registration, health and launcher modules do not exist and the old path remains.

- [ ] **Step 4: Implement registry and health boundary**

Create `registry.ts` with a frozen registration:

```ts
import { parseSpaceManifest, type SpaceManifest } from '@self-portal/space-contract'

export interface SpaceRegistration {
  manifest: SpaceManifest
  origin: string
}

const secondBrain: SpaceRegistration = {
  manifest: parseSpaceManifest({
    protocolVersion: 1,
    id: 'second-brain',
    name: '我的第二大脑',
    category: 'life',
    basePath: '/spaces/second-brain',
    healthPath: '/api/health',
  }),
  origin: process.env.SECOND_BRAIN_ORIGIN ?? 'http://127.0.0.1:3201',
}

const registrations = new Map([[secondBrain.manifest.id, secondBrain]])
export const getSpaceRegistration = (id: string) => registrations.get(id) ?? null
export const listSpaceRegistrations = () => [...registrations.values()]
```

Create `health.ts`:

```ts
import { parseSpaceHealth } from '@self-portal/space-contract'
import type { SpaceRegistration } from './registry'

export type SpaceAvailability = 'ready' | 'offline' | 'incompatible'

export async function checkSpaceHealth(
  registration: SpaceRegistration,
  options: { fetch?: typeof fetch; timeoutMs?: number } = {},
): Promise<SpaceAvailability> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 700)
  try {
    const url = `${registration.origin}${registration.manifest.basePath}${registration.manifest.healthPath}`
    const response = await (options.fetch ?? fetch)(url, { signal: controller.signal, cache: 'no-store' })
    if (!response.ok) return 'offline'
    try {
      parseSpaceHealth(await response.json(), registration.manifest)
      return 'ready'
    } catch {
      return 'incompatible'
    }
  } catch {
    return 'offline'
  } finally {
    clearTimeout(timer)
  }
}
```

- [ ] **Step 5: Implement launcher and fallback rewrite**

The exact portal page `/spaces/[spaceId]` resolves the registration, renders the approved unknown-space state when absent, calls `checkSpaceHealth`, and calls `redirect(`${registration.manifest.basePath}/home`)` only for `ready`. For `offline`, render `空间尚未启动`; for `incompatible`, render `空间版本暂不兼容`. Both states provide `检查空间状态` and `返回门户` actions.

Change `next.config.ts` to:

```ts
import type { NextConfig } from 'next'

const secondBrainOrigin = process.env.SECOND_BRAIN_ORIGIN ?? 'http://127.0.0.1:3201'

const nextConfig: NextConfig = {
  serverExternalPackages: ['better-sqlite3'],
  transpilePackages: ['@self-portal/space-contract'],
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: [{
        source: '/spaces/second-brain/:path*',
        destination: `${secondBrainOrigin}/spaces/second-brain/:path*`,
      }],
    }
  },
}

export default nextConfig
```

Do not add a dynamic rewrite for unknown IDs.

- [ ] **Step 6: Implement visible portal state and path migration**

Make the portal `page.tsx` async, call `checkSpaceHealth` for Second Brain, and pass `{ 'second-brain': availability }` into `PortalHome`. Add optional `spaceStatuses: Record<string, SpaceAvailability>` props through `PortalHome` to `SceneCard`. Only the Second Brain card renders badge `首个建设空间 · 独立应用` and CTA `进入第二大脑`; all other cards keep their current copy.

After executing the current schema in `migrateDatabase`, run this idempotent statement with an ISO timestamp parameter:

```sql
UPDATE scenes
SET path = '/spaces/second-brain', updated_at = ?
WHERE slug = 'second-brain'
  AND built_in = 1
  AND path = '/scenes/second-brain'
```

- [ ] **Step 7: Verify GREEN and commit**

```powershell
npm.cmd test --workspace @self-portal/portal
npm.cmd run typecheck --workspace @self-portal/portal
npm.cmd run lint --workspace @self-portal/portal
git add apps/portal
git commit -m "feat: connect portal to independent spaces"
```

---

### Task 5: Unified-origin acceptance and handoff

**Files:**
- Create: `e2e/space-integration.spec.ts` or place under `apps/portal/e2e/` according to the migrated Playwright configuration
- Modify: root `README.md`
- Modify: `docs/superpowers/plans/2026-07-16-space-integration-foundation.md`

**Interfaces:**
- Consumes: both workspace applications.
- Produces: repeatable proof that the portal launches Second Brain under the unified origin.

- [x] **Step 1: Write the failing unified-origin Playwright test**

Start both applications, open `http://127.0.0.1:3100`, click `进入场景：我的第二大脑`, and assert:

```ts
await expect(page).toHaveURL(/127\.0\.0\.1:3100\/spaces\/second-brain\/home/)
await expect(page.getByRole('heading', { name: '我的第二大脑' })).toBeVisible()
await expect(page.getByText('这个空间正在建设')).toBeVisible()
```

Expected initial result: FAIL before both-app Playwright startup and rewrites are complete.

- [x] **Step 2: Configure deterministic two-app startup**

Use Playwright `webServer` entries for the portal and Second Brain with `reuseExistingServer: false`. Keep portal database isolation through `PORTAL_DB_PATH`. Require both the portal root and Second Brain health URL before tests begin.

- [x] **Step 3: Add offline fallback acceptance**

In a portal-only test project, visit `/spaces/second-brain` while port `3201` is absent. Assert the fallback copy, no framework error overlay, and a working return-to-portal link.

- [x] **Step 4: Run the complete Monorepo release gate**

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
git diff --check
git status --short
```

Expected: all workspace commands and both online/offline browser paths pass; Git is clean after build and tests.

- [x] **Step 5: Update documentation and commit**

Update README with the workspace structure, unified commands, ports as implementation detail, first-space status, protocol spec link and explicit statement that Second Brain business features remain unbuilt.

```powershell
git add README.md e2e apps/portal/e2e docs/superpowers/plans/2026-07-16-space-integration-foundation.md
git commit -m "test: verify unified second brain entry"
```

- [ ] **Step 6: Request final review**

Generate a review package from the branch base to `HEAD`. Require the reviewer to verify contract strictness, data isolation, rewrite safety, offline behavior, unified-origin browser evidence and absence of generated-file pollution before the branch is offered for PR or merge.
