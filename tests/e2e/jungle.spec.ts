import { test, expect, type Page } from '@playwright/test'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function enter(p: Page, path: string, name: string) {
  await p.goto(path)
  await p.getByPlaceholder('Enter a display name').fill(name)
  await button(p, 'Continue').click()
}
test('browses the lodge, changes quiz presets and starts with spare seats', async ({ browser }) => {
  const host = await browser.newPage({ viewport: { width: 844, height: 390 } })
  const guest = await browser.newPage({
    viewport: { width: 360, height: 800 },
    reducedMotion: 'reduce',
  })
  try {
    await enter(host, '/lobby', 'The Forest Ranger')
    await host.getByLabel('Search games').fill('quiz')
    await host.getByText('Quiz Battle', { exact: true }).click()
    await host.getByText('Create Room', { exact: true }).click()
    await expect(host.getByLabel('difficulty')).toBeDisabled()
    await host.getByLabel('category').selectOption('Mixed')
    await expect(host.getByLabel('Question time')).toHaveValue('15')
    await host.getByLabel('difficulty').selectOption('Hard')
    await host.getByLabel('category').selectOption('Quick Mix')
    await expect(host.getByLabel('difficulty')).toHaveValue('Easy')
    await expect(host.getByLabel('Question time')).toHaveValue('8')
    await host.getByLabel('capacity').selectOption('4')
    await button(host, 'Create Room').click()
    const code = await host.getByLabel('Copy room code').innerText()
    await button(host, 'Invite friends').click()
    await expect(host.getByLabel('Invitation')).toHaveValue(
      new URL('/join/' + code, host.url()).href,
    )
    await button(host, 'Close').click()
    await enter(guest, '/join', 'Fellow Ranger')
    await guest.getByLabel('Room code').fill(code.toLowerCase())
    await button(guest, 'Join Room').click()
    await expect(button(guest, 'Start Match')).toHaveCount(0)
    await expect(guest.getByLabel('Room settings')).toHaveCount(0)
    await button(guest, 'Ready Up').click()
    await button(host, 'Ready Up').click()
    await expect(button(host, 'Start Match')).toBeEnabled()
    await button(guest, 'Unready').click()
    await expect(button(host, 'Start Match')).toBeDisabled()
    await button(guest, 'Ready Up').click()
    await button(host, 'Room settings').click()
    await host.getByLabel('Question time').selectOption('10')
    await button(host, 'Save settings').click()
    await expect(button(guest, 'Ready Up')).toBeVisible()
    await button(guest, 'Ready Up').click()
    await button(host, 'Ready Up').click()
    await button(host, 'Start Match').click()
    await expect(guest.locator('.answer')).toHaveCount(4)
    await guest.keyboard.press('1')
    await expect(guest.locator('.answer').first()).toHaveAttribute('aria-pressed', 'true')
    await expect(host.locator('.answer.right')).toHaveCount(0)
    await host.locator('.answer').first().click()
    await expect(guest.locator('.answer.right')).toHaveCount(1)
    await expect(guest.locator('.review')).toHaveCount(0)
  } finally {
    await guest.close()
    await host.close()
  }
})
test('keeps one guest after refresh and releases a full seat on host exit', async ({ browser }) => {
  const a = await browser.newPage(),
    b = await browser.newPage()
  try {
    await enter(a, '/create/ttt', 'Green')
    await button(a, 'Create Room').click()
    const code = await a.getByLabel('Copy room code').innerText()
    await enter(b, '/join/' + code, 'Blue')
    await button(b, 'Join Room').click()
    await expect(b.getByText(/Room full/)).toBeVisible()
    await b.reload()
    await expect(b.locator('.roster .seat')).toHaveCount(2)
    await expect(b.getByLabel('Invite friends')).toHaveCount(0)
    await button(a, 'Leave').click()
    await button(a, 'Confirm Leave').click()
    await expect(b.getByLabel('Room settings')).toBeVisible()
    await expect(b.getByLabel('Invite friends')).toBeVisible()
    await expect(button(b, 'Start Match')).toBeDisabled()
  } finally {
    await a.close()
    await b.close()
  }
})
