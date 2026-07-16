import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function readJson(path: string) {
  return JSON.parse(readFileSync(resolve(process.cwd(), path), 'utf8')) as Record<string, unknown>
}

it('keeps generated and local artifacts out of Git changes', () => {
  const gitignore = readFileSync(resolve(process.cwd(), '../..', '.gitignore'), 'utf8').split(/\r?\n/)
  const tsconfig = readJson('tsconfig.json') as { include: string[] }
  const packageJson = readJson('package.json') as { scripts: Record<string, string> }

  expect(gitignore).toContain('next-env.d.ts')
  expect(gitignore).toContain('*.tsbuildinfo')
  expect(gitignore).toContain('.codex/')
  expect(gitignore).toContain('test-results/')
  expect(gitignore).toContain('playwright-report/')
  expect(tsconfig.include).toContain('next-env.d.ts')
  expect(tsconfig.include).toContain('.next/types/**/*.ts')
  expect(tsconfig.include).toContain('.next/dev/types/**/*.ts')
  expect(packageJson.scripts.typecheck).toBe('next typegen && tsc --noEmit')
})
