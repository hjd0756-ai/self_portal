import { expect, test } from '@playwright/test'

test('shows the portal-owned fallback when Second Brain is offline', async ({ page }) => {
  await page.goto('/spaces/second-brain')

  await expect(page.getByRole('heading', { name: '空间尚未启动' })).toBeVisible()
  await expect(page.getByText('第二大脑独立应用当前没有响应。启动空间后，再从这里检查状态。')).toBeVisible()
  await expect(page.getByText(/Unhandled Runtime Error|Application error/i)).toHaveCount(0)
  await expect(page.getByRole('link', { name: '返回门户' })).toHaveAttribute('href', '/')
  await page.getByRole('link', { name: '返回门户' }).click()
  await expect(page).toHaveURL('http://127.0.0.1:3100/')
})
