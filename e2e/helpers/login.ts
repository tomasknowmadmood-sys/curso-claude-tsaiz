import { expect, type Page } from '@playwright/test'

export const ADMIN_EMAIL = 'admin@resttek.com'
export const ADMIN_PASSWORD = 'admin@resttek.com'

/**
 * Logs in as the seeded admin using only the keyboard:
 * tabs to the email field, types the credentials and submits with Enter.
 */
export async function loginWithKeyboard(page: Page): Promise<void> {
  await page.goto('/login')

  const email = page.getByLabel('Correo electrónico')
  const password = page.getByLabel('Contraseña')
  await expect(email).toBeVisible()

  await page.keyboard.press('Tab')
  await expect(email).toBeFocused()
  await page.keyboard.type(ADMIN_EMAIL)

  await page.keyboard.press('Tab')
  await expect(password).toBeFocused()
  await page.keyboard.type(ADMIN_PASSWORD)

  await page.keyboard.press('Enter')
  await expect(page).not.toHaveURL(/\/login/)
}
