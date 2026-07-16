import { expect, test } from '@playwright/test'

test('opens Second Brain through the unified portal origin', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('link', { name: '进入场景：我的第二大脑' }).click()

  await expect(page).toHaveURL(/127\.0\.0\.1:3100\/spaces\/second-brain\/home/)
  await expect(page.getByRole('heading', { name: '我的第二大脑' })).toBeVisible()
  await expect(page.getByText('这个空间正在建设')).toBeVisible()
})
