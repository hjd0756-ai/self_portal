import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

it('describes the configuration guard as covering generated and local artifacts', () => {
  const source = readFileSync(resolve(process.cwd(), 'tests/config/generated-files.test.ts'), 'utf8')
  expect(source).toContain("it('keeps generated and local artifacts out of Git changes'")
})
