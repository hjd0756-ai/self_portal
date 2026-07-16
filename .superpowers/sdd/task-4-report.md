# Task 4 Report — Portal registration, health and unified launcher

## Outcome

The portal now owns the stable `/spaces/second-brain` entry, checks the independent Second Brain app through the shared strict contract, redirects ready traffic to `/spaces/second-brain/home`, and renders honest portal-owned offline, incompatible, and unknown states. The fallback rewrite is limited to Second Brain.

## TDD evidence

### RED

- `tests/spaces/health.test.ts`: failed because `@/spaces/health` and `@/spaces/registry` did not exist.
- `tests/components/space-launcher.test.tsx`: failed because the launcher route did not exist.
- `tests/db/repository.test.ts`: failed because the persisted path remained `/scenes/second-brain`.
- `tests/components/portal-home.test.tsx`: failed because the approved independent-space badge and CTA were absent.
- A later fresh-database test failed because the seed still used `/scenes/second-brain`; this caught an initialization-order edge case before completion.

### GREEN

- Focused health/launcher/home/migration suite: 27 tests passed.
- Repository regression after updating the fresh seed: 11 tests passed.
- Portal full suite: 110 tests passed.
- Root suites: portal 110, Second Brain 5, space contract 11.

## Registration and health boundary

- Portal imports only `@self-portal/space-contract`; it does not import Second Brain internals.
- Frozen Second Brain registration: `second-brain`, protocol 1, `/spaces/second-brain`, `/api/health`, origin from `SECOND_BRAIN_ORIGIN` with `127.0.0.1:3201` default.
- Health URL is exactly `${origin}${basePath}${healthPath}`.
- Default timeout is 700ms with `AbortController`.
- Valid strict payload => `ready`; connection rejection, timeout, and non-OK response => `offline`; invalid protocol, mismatched ID, extra fields, or invalid JSON => `incompatible`.
- Health handling emits no logs and includes no personal data.

## Launcher and rewrite

- Ready: portal redirects `/spaces/second-brain` to `/spaces/second-brain/home`.
- Offline: displays only the approved title, honest explanation, status retry, and portal return action.
- Incompatible: displays `空间版本暂不兼容` with the same two actions.
- Unknown ID: displays `这个空间还不存在` and links to settings without making a health request.
- Next fallback rewrite matches only `/spaces/second-brain/:path*`; there is no dynamic unknown-space proxy.
- Second Brain CSS and JS were observed under `/spaces/second-brain/_next/static/...` through the portal origin.

## Home state and React performance

- The Second Brain card alone displays `首个建设空间 · 独立应用` and `进入第二大脑`.
- Other cards retain their existing visible copy and layout.
- Portal data IO and the health request start independently; the page does not serialize the SQLite read behind the health request.
- Status is passed explicitly through `PortalHome` to `SceneCard`; no client effect or duplicate fetch was added.

## SQLite migration

- After schema creation, an idempotent parameterized update changes only the built-in `second-brain` row whose old path is exactly `/scenes/second-brain`.
- `updated_at` receives an ISO timestamp parameter.
- Repeated migration is safe.
- Tests prove custom name, subtitle, and description survive unchanged.
- Fresh databases seed `/spaces/second-brain` directly; existing databases migrate the old path.

## Visual and responsive QA

- Design source: approved text specification in the task brief; no separate accepted concept image path was supplied.
- Browser path: Browser plugin / Chrome binding; no standalone Playwright fallback was needed.
- Render evidence was captured with Browser screenshots and the final desktop offline/ready images were also inspected with `view_image`.
- Desktop and 390x844 mobile viewports were checked.
- Fidelity ledger:
  - Copy: approved offline title, explanation, and actions present; no fake metrics or extra business content.
  - Layout: centered single panel; portal home structure and work/life grouping unchanged.
  - Palette: existing near-black background, deep blue-gray surface, restrained blue glow retained.
  - Typography: existing portal family and hierarchy retained; mobile heading wraps cleanly.
  - Controls: retry remains a real submit action; return remains a real link.
  - Responsive: mobile actions stack, primary action becomes full width, and no horizontal overflow or clipping was observed.
- Above-the-fold copy diff: no unapproved badge, metrics, sync/activity data, or business sections were introduced.
- Console: 0 relevant warnings/errors in portal-only offline, portal home, and dual-app ready states.

## Actual URLs verified

- Portal only: `http://127.0.0.1:3100/spaces/second-brain` => honest offline page.
- Portal home: `http://127.0.0.1:3100/` => migrated card URL and approved badge/CTA.
- Both apps: `http://127.0.0.1:3100/spaces/second-brain` => redirect to `http://127.0.0.1:3100/spaces/second-brain/home`.
- Health: `http://127.0.0.1:3201/spaces/second-brain/api/health` => HTTP 200 strict payload.
- Both ports 3100 and 3201 were stopped after QA.

## Verification commands

- `npm.cmd test --workspace @self-portal/portal`
- `npm.cmd run typecheck --workspace @self-portal/portal`
- `npm.cmd run lint --workspace @self-portal/portal`
- `npm.cmd run build --workspace @self-portal/portal`
- `npm.cmd run lint`
- `npm.cmd run typecheck`
- `npm.cmd test`
- `npm.cmd run build`

## Self-review

- Contract parsing remains centralized in the shared package.
- No broad rewrite, cross-app internal import, personal-data log, fake state, or client-side health waterfall was introduced.
- The migration predicate protects custom scenes and preserves all user-editable text.
- The fresh-seed ordering issue found during self-review was fixed test-first.
- Working tree diff was checked for unrelated changes before commit.

## Concerns

- In development, Second Brain's first cold route compilation can exceed the intentional 700ms health budget. The portal correctly shows the honest offline state; pressing `检查空间状态` after the app finishes warming redirects successfully. Production builds were verified separately.
- `npm install --package-lock-only` reported two existing moderate dependency audit findings; no forced dependency upgrade was attempted in this scoped task.

## Commit

- Commit message: `feat: connect portal to independent spaces`
