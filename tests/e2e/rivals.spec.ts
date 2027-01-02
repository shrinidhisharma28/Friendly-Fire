import { test, expect } from '@playwright/test'

test('the title duel is keyboard accessible and works at phone width', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const duel = page.getByRole('button', { name: 'Make Moss and Fox clash swords' })
  await duel.focus()
  await page.keyboard.press('Enter')
  await expect(duel).toHaveClass(/clash/)
  await expect(duel).not.toHaveClass(/clash/)
  await expect(page.getByRole('link', { name: 'Play Games' })).toBeInViewport()
  await expect(page.getByRole('link', { name: 'Leaderboard' })).toBeInViewport()
  for (const asset of ['day', 'duel', 'crest']) {
    const image = await page.request.get('/jungle/' + asset + '.webp')
    expect(image.headers()['content-type']).toBe('image/webp')
  }
})

test('the new game illustrations stay with the correct game on navigation', async ({ page }) => {
  await page.goto('/lobby')
  await page.getByPlaceholder('Enter a display name').fill('Ash')
  await page.getByRole('button', { name: 'Continue' }).click()
  for (const [title, art] of [
    ['Hangman Battle', 'hunter'],
    ['Reaction Battle', 'buzzer'],
  ]) {
    await page.getByLabel('Search games').fill(title)
    const card = page.getByRole('link', { name: new RegExp(title) })
    await expect(card.locator('.' + art)).toBeVisible()
    await card.click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await expect(page.locator('.specialArt .' + art)).toHaveCSS('background-image', /special\.webp/)
    await page.goBack()
  }
})
