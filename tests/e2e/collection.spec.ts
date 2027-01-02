import { test, expect, type Page } from '@playwright/test'
import { games, ids, type Id } from '../../shared/src/index'
async function openGame(page: Page, path: string, name: string) {
  await page.goto(path)
  await page.getByPlaceholder('Enter a display name').fill(name)
  await page.getByRole('button', { name: 'Continue' }).click()
}
const first: Partial<Record<Id, string>> = {
  hands: '.hands button',
  four: '.four button',
  memory: '.memory button',
  dots: '.edge',
  color: '.color button:enabled',
  quiz: '.answer',
  reaction: '.reactPad',
  hang: '.key',
}
for (const id of ids.filter((id) => id !== 'ttt')) {
  test(games[id].name + ' loads both views and accepts input', async ({ browser }) => {
    const a = await browser.newPage({ viewport: { width: 390, height: 844 } }),
      b = await browser.newPage()
    const errors: string[] = []
    for (const page of [a, b]) page.on('pageerror', (e) => errors.push(e.message))
    try {
      await openGame(a, '/create/' + id, 'Indigo')
      await a.getByRole('button', { name: 'Create Room' }).click()
      const code = await a.getByLabel('Copy room code').innerText()
      await openGame(b, '/join/' + code, 'Amber')
      await b.getByRole('button', { name: 'Join Room' }).click()
      await b.getByText('Ready Up').click()
      await a.getByText('Ready Up').click()
      await a.getByText('Start Match').click()
      for (const page of [a, b])
        await expect(page.locator('.boardPanel fieldset > :not(.skeleton)').first()).toBeVisible()
      const grid = a.locator('.boardPanel')
      if (id === 'chess' || id === 'checkers') {
        await a.getByLabel(id === 'chess' ? 'e2' : 'a3', { exact: true }).click()
        await a.getByLabel(id === 'chess' ? 'e4' : 'b4', { exact: true }).click()
      } else if (id === 'fleet') {
        for (const page of [a, b]) {
          await page.getByText('Auto place').click()
          await page.getByText('Confirm', { exact: true }).click()
        }
        await a.locator('.fleet').first().locator('button').first().click()
      } else if (id === 'snake') {
        await a.getByRole('button', { name: 'Roll dice' }).click()
        await expect(a.locator('.dice')).toBeVisible()
      } else if (id === 'word' || id === 'lock') {
        await a.keyboard.type(id === 'word' ? 'apple' : '0123')
        await a.getByText('Submit', { exact: true }).click()
        await expect(grid.locator('.rows .guess')).toHaveCount(1)
      } else {
        await grid.locator(first[id]!).first().click()
      }
      if (['four', 'checkers', 'chess', 'fleet', 'dots', 'color'].includes(id))
        await expect(b.getByText('Your turn')).toBeVisible()
      if (id === 'hands') {
        await b.getByText('Paper', { exact: true }).click()
        await expect(a.getByText('Hands revealed')).toBeVisible()
      }
      if (id === 'memory') await expect(b.locator('.memory span')).toHaveCount(1)
      if (id === 'hang') await expect(a.locator('.key:disabled').first()).toBeVisible()
      if (id === 'quiz') await expect(a.getByText('Your choice', { exact: false })).toBeVisible()
      if (id === 'reaction') await expect(a.locator('.reactPad')).toBeDisabled()
      expect(await a.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
      expect(errors).toEqual([])
    } finally {
      await a.close()
      await b.close()
    }
  })
}
