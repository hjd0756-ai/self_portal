import { expect, test } from '@playwright/test'
import { restartServer } from './server-lifecycle'

test.describe.configure({ mode: 'serial' })

test('seeded portal, separation, navigation, recent order and fallback', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.getByText('还没有设置当前焦点')).toBeVisible()
  if (testInfo.project.name === 'Desktop Chrome') await expect(page.getByText('还没有最近访问的场景')).toBeVisible()
  await expect(page.getByRole('heading', { name: '工作空间' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '生活空间' })).toBeVisible()
  const work = page.locator('[aria-labelledby="work-title"]')
  const life = page.locator('[aria-labelledby="life-title"]')
  await expect(work.getByRole('link', { name: '进入场景：简历筛选' })).toBeVisible()
  for (const name of ['我的第二大脑', '读书', '健身']) await expect(life.getByRole('link', { name: `进入场景：${name}` })).toBeVisible()
  await expect(work.locator('.scene-card')).toHaveCount(1)
  await expect(life.locator('.scene-card')).toHaveCount(3)
  await expect(page.locator('.scene-card')).toHaveCount(4)
  await expect(page.getByText(/\d+\s*(个|项|条|次)/)).toHaveCount(0)

  for (const name of ['读书', '健身']) {
    await page.getByRole('link', { name: `进入场景：${name}` }).click()
    await expect(page.getByText('这个空间即将建设')).toBeVisible()
    await page.getByRole('link', { name: '返回门户' }).click()
  }
  await expect(page.locator('.recent-links a')).toHaveText(['健身', '读书'])
  await page.goto('/scenes/not-a-scene')
  await expect(page.getByText('这个场景还不存在')).toBeVisible()
  await expect(page.getByRole('link', { name: /场景设置/ })).toHaveAttribute('href', '/settings')
})

test('waits for the recent write before scene navigation and preserves it on immediate return', async ({ page }) => {
  let releaseRequest: () => void = () => undefined
  const requestGate = new Promise<void>((resolve) => { releaseRequest = resolve })
  let markRequestStarted: () => void = () => undefined
  const requestStarted = new Promise<void>((resolve) => { markRequestStarted = resolve })
  let sceneNavigationRequested = false

  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/scenes/reading') sceneNavigationRequested = true
  })

  await page.route('**/api/recent', async (route) => {
    markRequestStarted()
    await requestGate
    await route.continue()
  })

  try {
    await page.goto('/')
    await page.waitForTimeout(500)
    sceneNavigationRequested = false
    await page.getByRole('link', { name: '进入场景：读书' }).click()
    await requestStarted
    await page.waitForTimeout(100)
    await expect(page).toHaveURL('/')
    expect(sceneNavigationRequested).toBe(false)
    await expect(page.getByText('这个空间即将建设')).toHaveCount(0)

    releaseRequest()
    await expect(page).toHaveURL('/scenes/reading')
    await expect(page.getByText('这个空间即将建设')).toBeVisible()
    await page.getByRole('link', { name: '返回门户' }).click()

    await expect(page).toHaveURL('/')
    await expect(page.locator('.recent-links a').first()).toHaveText('读书')
  } finally {
    releaseRequest()
  }
})

test('searches Chinese and English metadata and returns focus to opener', async ({ page }) => {
  await page.goto('/')
  const opener = page.getByRole('link', { name: '搜索场景' })
  await opener.focus()
  await page.keyboard.press('Control+K')
  const input = page.getByRole('combobox', { name: '搜索场景' })
  await expect(input).toBeFocused()
  await input.fill('读书')
  await expect(page.getByRole('option', { name: '读书' })).toBeVisible()
  await input.fill('second brain')
  await expect(page.getByRole('option', { name: '我的第二大脑' })).toBeVisible()
  await input.fill('不存在的元数据')
  await expect(page.getByText('没有找到场景。')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
})

test('sets and clears focus using keyboard-only traversal', async ({ page }) => {
  await page.goto('/')
  const tabTo = async (name: string) => {
    for (let i = 0; i < 30; i += 1) {
      await page.keyboard.press('Tab')
      const focusedName = await page.evaluate(() => {
        const element = document.activeElement as HTMLElement | null
        if (!element || element.closest('nextjs-portal')) return ''
        const control = element as HTMLInputElement
        return element.getAttribute('aria-label') || control.labels?.[0]?.textContent?.trim() || element.textContent?.trim() || ''
      })
      if (focusedName.includes(name)) return
    }
    throw new Error(`Keyboard traversal did not reach ${name}`)
  }
  await tabTo('编辑当前焦点')
  await expect(page.getByRole('button', { name: '编辑当前焦点' })).toBeFocused()
  await expect(page.getByRole('button', { name: '编辑当前焦点' })).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await tabTo('焦点场景')
  await expect(page.getByLabel('焦点场景')).toBeFocused()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowDown')
  await tabTo('下一步')
  await page.keyboard.type('继续读完这一章')
  await tabTo('保存焦点')
  await page.keyboard.press('Enter')
  await expect(page.getByText('继续读完这一章')).toBeVisible()
  await tabTo('清除焦点')
  await expect(page.getByRole('button', { name: '清除焦点' })).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByText('还没有设置当前焦点')).toBeVisible()
})

test('persists portal state across a real server process restart', async ({ page }, testInfo) => {
  test.skip(true, 'Native Playwright webServer owns the portal lifecycle for unified-origin acceptance.')
  await page.goto('/settings')
  const payload = { slug: 'restart-proof', space: 'life', name: '重启验证', subtitle: 'RESTART PROOF', description: '真实进程重启持久化', icon: 'spark', accent: '#819fff', sortOrder: 15, enabled: true, path: '/scenes/restart-proof', builtIn: false }
  await page.request.post('/api/scenes', { data: payload })
  await page.request.put('/api/scenes', { data: { orderedSlugs: ['second-brain', 'restart-proof', 'reading', 'fitness'] } })
  await page.request.put('/api/scenes/restart-proof', { data: { enabled: false } })
  await page.request.put('/api/scenes/restart-proof', { data: { enabled: true } })
  await page.request.put('/api/focus', { data: { sceneSlug: 'restart-proof', nextStep: '重启后继续' } })
  await page.request.post('/api/recent', { data: { sceneSlug: 'restart-proof' } })
  const context = page.context()
  await page.close()
  await restartServer(String(testInfo.config.metadata.stateFile))
  const restartedPage = await context.newPage()
  await restartedPage.goto('/')
  await expect(restartedPage.getByRole('link', { name: '进入场景：重启验证' })).toBeVisible()
  await expect(restartedPage.getByText('重启后继续')).toBeVisible()
  await expect(restartedPage.locator('.recent-links a').first()).toHaveText('重启验证')
  await restartedPage.goto('/settings')
  const lifeItems = restartedPage.locator('[aria-labelledby="life-manager-title"] li')
  await expect(lifeItems.nth(1)).toContainText('重启验证')
  await restartedPage.request.delete('/api/focus')
  await restartedPage.request.delete('/api/scenes/restart-proof')
})

test('creates, orders, disables and re-enables a custom scene', async ({ page }) => {
  await page.goto('/settings')
  await page.getByLabel('场景标识符').fill('writing')
  await page.getByLabel('所属空间').selectOption('life')
  await page.getByLabel('场景名称').fill('写作')
  await page.getByLabel('英文副标题').fill('WRITING LAB')
  await page.getByLabel('场景说明').fill('整理中文和 English metadata')
  await page.getByLabel('场景图标').fill('pen')
  await page.getByLabel('强调色').fill('#819fff')
  await page.getByLabel('排序').fill('40')
  await page.getByLabel('场景路径').fill('/scenes/writing')
  await Promise.all([page.waitForResponse((response) => response.url().endsWith('/api/scenes') && response.request().method() === 'POST'), page.getByRole('button', { name: '保存场景' }).click()])
  await expect(page.getByText('写作', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '上移 写作' }).click()
  await page.reload()
  const lifeItems = page.locator('[aria-labelledby="life-manager-title"] li')
  await expect(lifeItems.nth(2)).toContainText('写作')
  await page.getByRole('button', { name: '编辑 写作' }).click()
  await page.getByLabel('启用').uncheck()
  await Promise.all([page.waitForResponse((response) => response.url().endsWith('/api/scenes/writing') && response.request().method() === 'PUT'), page.getByRole('button', { name: '保存场景' }).click()])
  await page.goto('/')
  await expect(page.getByRole('link', { name: '进入场景：写作' })).toHaveCount(0)
  await page.goto('/settings')
  await page.getByRole('button', { name: '编辑 写作' }).click()
  await page.getByLabel('启用').check()
  await Promise.all([page.waitForResponse((response) => response.url().endsWith('/api/scenes/writing') && response.request().method() === 'PUT'), page.getByRole('button', { name: '保存场景' }).click()])
  await page.reload()
  await expect(page.getByText('写作', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '删除 写作' }).click()
  await Promise.all([page.waitForResponse((response) => response.url().endsWith('/api/scenes/writing') && response.request().method() === 'DELETE'), page.getByRole('button', { name: '确认', exact: true }).click()])
  await page.reload()
  await expect(page.getByText('写作', { exact: true })).toHaveCount(0)
})

test('matches desktop/mobile composition and accessibility preferences', async ({ page }, testInfo) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveJSProperty('scrollWidth', await page.locator('html').evaluate((el) => el.clientWidth))
  const heroColumns = await page.locator('.hero').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  const lifeColumns = await page.locator('.life-grid').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
  expect(heroColumns).toBe(testInfo.project.name === 'Desktop Chrome' ? 2 : 1)
  expect(lifeColumns).toBe(testInfo.project.name === 'Desktop Chrome' ? 3 : 1)
  const widths = await page.locator('.work-grid').evaluate((el) => ({ grid: el.getBoundingClientRect().width, card: el.querySelector('.scene-card')!.getBoundingClientRect().width }))
  expect(Math.abs(widths.grid - widths.card)).toBeLessThanOrEqual(1)
  const contrast = await page.locator('.hero__copy').evaluate((el) => {
    const rgb = (value: string) => value.match(/\d+(?:\.\d+)?/g)!.slice(0, 3).map(Number)
    const lum = (values: number[]) => values.map((v) => v / 255).map((v) => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0)
    const fg = lum(rgb(getComputedStyle(el).color)); const bg = lum(rgb(getComputedStyle(document.body).backgroundColor))
    return (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05)
  })
  expect(contrast).toBeGreaterThanOrEqual(4.5)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.scene-card').first()).toHaveCSS('transition-duration', '0s')
})
