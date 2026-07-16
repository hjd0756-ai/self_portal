import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const portalRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const monorepoRoot = resolve(portalRoot, '../..')

function readJson(path: string) {
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
}

it('keeps generated and local artifacts out of Git changes', () => {
  const gitignore = readFileSync(resolve(monorepoRoot, '.gitignore'), 'utf8').split(/\r?\n/)
  const tsconfig = readJson(resolve(portalRoot, 'tsconfig.json')) as { include: string[] }
  const portalPackage = readJson(resolve(portalRoot, 'package.json')) as {
    scripts: Record<string, string>
  }

  expect(gitignore).toContain('next-env.d.ts')
  expect(gitignore).toContain('*.tsbuildinfo')
  expect(gitignore).toContain('.codex/')
  expect(gitignore).toContain('test-results/')
  expect(gitignore).toContain('playwright-report/')
  expect(tsconfig.include).toContain('next-env.d.ts')
  expect(tsconfig.include).toContain('.next/types/**/*.ts')
  expect(tsconfig.include).toContain('.next/dev/types/**/*.ts')
  expect(portalPackage.scripts.typecheck).toBe('next typegen && tsc --noEmit')
})

it('preserves production and watch test commands through the workspace boundary', () => {
  const portalPackage = readJson(resolve(portalRoot, 'package.json')) as {
    scripts: Record<string, string>
  }
  const rootPackage = readJson(resolve(monorepoRoot, 'package.json')) as {
    scripts: Record<string, string>
  }

  expect(portalPackage.scripts['test:production']).toBe(
    'node tests/production-dynamic-routes.mjs',
  )
  expect(portalPackage.scripts['test:watch']).toBe('vitest')
  expect(rootPackage.scripts['test:production']).toBe(
    'npm run test:production --workspace @self-portal/portal',
  )
  expect(rootPackage.scripts['test:watch']).toBe(
    'npm run test:watch --workspace @self-portal/portal',
  )
})
