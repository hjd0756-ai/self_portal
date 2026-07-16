import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { ESLint } from 'eslint'
import { createVitest } from 'vitest/node'

it('does not scan or discover project-local worktrees', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'portal-eslint-'))
  const visibleFile = join(cwd, 'visible.test.ts')
  const worktreeFile = join(cwd, '.worktrees', 'portal-v1', 'generated.test.ts')

  try {
    mkdirSync(resolve(worktreeFile, '..'), { recursive: true })
    writeFileSync(visibleFile, 'export const visible = true\n', 'utf8')
    writeFileSync(worktreeFile, 'var generated = 1\n', 'utf8')

    const eslint = new ESLint({
      cwd,
      overrideConfigFile: resolve(process.cwd(), 'eslint.config.mjs'),
    })
    const results = await eslint.lintFiles(['.'])

    expect(results.map((result) => result.filePath)).toContain(visibleFile)
    expect(results.map((result) => result.filePath)).not.toContain(worktreeFile)

    const vitest = await createVitest('test', {
      config: resolve(process.cwd(), 'vitest.config.ts'),
      root: cwd,
      run: false,
      watch: false,
    })

    try {
      const specifications = await vitest.globTestSpecifications()
      const testFiles = specifications.map((specification) => specification.moduleId)

      expect(testFiles).toContainEqual(expect.stringContaining('visible.test.ts'))
      expect(testFiles).not.toContainEqual(expect.stringContaining('generated.test.ts'))
    } finally {
      await vitest.close()
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 30_000)
