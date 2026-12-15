import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { loginWithKeyboard } from './helpers/login'

const RESTAURANT_ID = 'rest-2'
const NEW_DISH_URL = `/restaurants/${RESTAURANT_ID}/dishes/new`
const LIST_URL_PATTERN = new RegExp(`/restaurants/${RESTAURANT_ID}/dishes$`)
const VIDEO_PATH = path.resolve(__dirname, '..', 'plans', 'criterio-aceptacion.webm')

/** Presses Tab until the locator gets the focus (used to skip the shell navigation). */
async function tabUntilFocused(page: Page, target: Locator, maxTabs = 40): Promise<void> {
  for (let i = 0; i < maxTabs; i++) {
    if (await target.evaluate(el => el === document.activeElement).catch(() => false)) return
    await page.keyboard.press('Tab')
  }
  await expect(target).toBeFocused()
}

/** Presses a key and checks which element receives the focus. */
async function pressAndExpectFocus(page: Page, key: string, target: Locator): Promise<void> {
  await page.keyboard.press(key)
  await expect(target).toBeFocused()
}

/** Checks that the focused button or link shows a visible focus outline (WCAG 2.4.7). */
async function expectVisibleFocusRing(target: Locator): Promise<void> {
  await expect(target).toBeFocused()
  const outline = await target.evaluate(el => {
    const style = getComputedStyle(el)
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) }
  })
  expect(outline.style, 'focus outline style').not.toBe('none')
  expect(outline.width, 'focus outline width').toBeGreaterThanOrEqual(2)
}

/** Replaces the value of the focused text or number input using only the keyboard. */
async function retype(page: Page, value: string): Promise<void> {
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.press('Backspace')
  if (value) await page.keyboard.type(value)
}

/**
 * Selects an option of the focused native <select> by typing the start of its text
 * (type-ahead). Arrow keys open the picker instead of changing the value on macOS.
 */
async function chooseOption(page: Page, select: Locator, optionText: string): Promise<void> {
  await expect(select).toBeFocused()
  await page.keyboard.type(optionText)
  await expect(select.locator('option:checked')).toHaveText(new RegExp(`^${optionText}`))
}

test.describe('Dish form — keyboard only', () => {
  test.afterEach(async ({ page }, testInfo) => {
    const video = page.video()
    await page.context().close()
    if (video) {
      await video.saveAs(VIDEO_PATH)
      testInfo.annotations.push({ type: 'video', description: VIDEO_PATH })
    }
  })

  test('creates a dish using only the keyboard', async ({ page }) => {
    const dishName = `Pizza teclado ${Date.now()}`
    const dishPosts: string[] = []
    page.on('request', req => {
      if (req.method() === 'POST' && req.url().includes(`/restaurants/${RESTAURANT_ID}/dishes`)) {
        dishPosts.push(req.url())
      }
    })

    await loginWithKeyboard(page)
    await page.goto(NEW_DISH_URL)

    const back = page.getByRole('link', { name: 'Volver al listado de platos' })
    const name = page.getByLabel('Nombre del plato')
    const price = page.getByLabel('Precio (€)')
    const category = page.getByLabel('Categoría')
    const available = page.getByLabel('Disponible')
    const description = page.getByLabel('Descripción (opcional)')
    const ingredientSelect = page.getByLabel('Ingrediente', { exact: true })
    const quantity = page.getByLabel('Cantidad', { exact: true })
    const addIngredient = page.getByRole('button', { name: 'Añadir ingrediente' })
    const cancel = page.getByRole('link', { name: 'Cancelar' })
    const save = page.getByRole('button', { name: 'Guardar' })
    const chips = page.getByRole('list', { name: 'Ingredientes añadidos' }).getByRole('listitem')

    await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'Ingredientes del plato' })).toBeVisible()
    // Wait until the restaurant ingredients are loaded into the selector
    await expect.poll(() => ingredientSelect.locator('option').count()).toBeGreaterThan(2)

    // 1) Tab order: back → fields → ingredient controls → cancel → save, and back with Shift+Tab
    await tabUntilFocused(page, back)
    const tabOrder = [name, price, category, available, description, ingredientSelect, quantity, addIngredient, cancel, save]
    await expectVisibleFocusRing(back)
    const actionControls = [addIngredient, cancel, save]
    for (const target of tabOrder) {
      await pressAndExpectFocus(page, 'Tab', target)
      if (actionControls.includes(target)) await expectVisibleFocusRing(target)
    }
    for (const target of [...tabOrder].reverse().slice(1)) {
      await pressAndExpectFocus(page, 'Shift+Tab', target)
    }
    await pressAndExpectFocus(page, 'Shift+Tab', back)

    // 2) Submit the empty form with Enter: per-field errors, no API call, focus on "Nombre"
    await pressAndExpectFocus(page, 'Tab', name)
    await pressAndExpectFocus(page, 'Tab', price)
    await retype(page, '0')
    await pressAndExpectFocus(page, 'Shift+Tab', name)
    await page.keyboard.press('Enter')

    await expect(page.locator('#name-error')).toHaveText(/El nombre del plato es obligatorio/)
    await expect(page.locator('#price-error')).toHaveText(/El precio debe ser mayor que 0/)
    await expect(name).toHaveAttribute('aria-invalid', 'true')
    await expect(name).toHaveAttribute('aria-describedby', /name-error/)
    await expect(price).toHaveAttribute('aria-invalid', 'true')
    await expect(price).toHaveAttribute('aria-describedby', /price-error/)
    await expect(name).toBeFocused()
    expect(dishPosts).toHaveLength(0)

    // 3) Add two ingredients (Enter in quantity and in the selector) and remove one
    await tabUntilFocused(page, ingredientSelect)
    await chooseOption(page, ingredientSelect, 'Harina')
    await pressAndExpectFocus(page, 'Tab', quantity)
    await retype(page, '0.5')
    await page.keyboard.press('Enter')
    await expect(chips).toHaveCount(1)
    await expect(ingredientSelect).toBeFocused()
    expect(dishPosts).toHaveLength(0)

    await chooseOption(page, ingredientSelect, 'Levadura')
    await page.keyboard.press('Enter')
    await expect(chips).toHaveCount(2)
    await expect(ingredientSelect).toBeFocused()

    const removeHarina = page.getByRole('button', { name: /^Quitar Harina/ })
    const removeLevadura = page.getByRole('button', { name: /^Quitar Levadura/ })
    await pressAndExpectFocus(page, 'Shift+Tab', removeLevadura)
    await expectVisibleFocusRing(removeLevadura)
    await pressAndExpectFocus(page, 'Shift+Tab', removeHarina)
    await expectVisibleFocusRing(removeHarina)
    await page.keyboard.press('Enter')
    await expect(chips).toHaveCount(1)
    await expect(chips.first()).toContainText('Levadura')
    // Focus moves to the remove button of the next chip, never to <body>
    await expect(removeLevadura).toBeFocused()
    expect(dishPosts).toHaveLength(0)

    // 4) Fill in every field and save with the keyboard
    await pressAndExpectFocus(page, 'Shift+Tab', description)
    await page.keyboard.type('Pizza creada solo con el teclado')
    await pressAndExpectFocus(page, 'Shift+Tab', available)
    await chooseOption(page, available, 'No')
    await pressAndExpectFocus(page, 'Shift+Tab', category)
    await chooseOption(page, category, 'Entrante')
    await pressAndExpectFocus(page, 'Shift+Tab', price)
    await retype(page, '12.5')
    await expect(page.locator('#price-error')).toHaveCount(0)
    await expect(price).not.toHaveAttribute('aria-invalid', 'true')
    await pressAndExpectFocus(page, 'Shift+Tab', name)
    await page.keyboard.type(dishName)
    await expect(page.locator('#name-error')).toHaveCount(0)
    await expect(name).not.toHaveAttribute('aria-invalid', 'true')

    await tabUntilFocused(page, save)
    await page.keyboard.press('Enter')

    // 5) The new dish shows up in the list
    await expect(page).toHaveURL(LIST_URL_PATTERN)
    const row = page.getByRole('row', { name: new RegExp(dishName) })
    await expect(row).toBeVisible()
    await expect(row).toContainText('Entrante')
    await expect(row).toContainText('12.50 €')
    expect(dishPosts).toHaveLength(1)
    // Programmatic scroll (not a user interaction) so the new dish is framed in the video
    await row.scrollIntoViewIfNeeded()
    await expect(row).toBeInViewport()
    await page.waitForTimeout(1500) // let the final state be visible in the video
  })
})
