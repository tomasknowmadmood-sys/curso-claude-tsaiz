import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { ADMIN_EMAIL, ADMIN_PASSWORD, loginWithKeyboard } from './helpers/login'

const RESTAURANT_ID = 'rest-2'
const API = `/api/v1/restaurants/${RESTAURANT_ID}`

interface Ingredient { id: string; name: string }
interface Dish { id: string; price: number; ingredients: { ingredientId: string; quantity: number }[] }

async function apiToken(request: APIRequestContext): Promise<string> {
  const res = await request.post('/api/v1/auth/login', { data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } })
  expect(res.ok()).toBeTruthy()
  return (await res.json()).token
}

async function ingredientsByName(request: APIRequestContext, token: string): Promise<Map<string, string>> {
  const res = await request.get(`${API}/ingredients`, { headers: { Authorization: `Bearer ${token}` } })
  const ingredients: Ingredient[] = await res.json()
  const byName = new Map<string, string>()
  for (const ing of ingredients) if (!byName.has(ing.name)) byName.set(ing.name, ing.id)
  return byName
}

async function openNewDishForm(page: Page): Promise<void> {
  await loginWithKeyboard(page)
  await page.goto(`/restaurants/${RESTAURANT_ID}/dishes/new`)
  await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()
}

test.describe('Dish form — accessibility (screen reader semantics)', () => {
  test('exposes labels, required state, field errors and icon-only button names', async ({ page }) => {
    await openNewDishForm(page)

    const name = page.getByRole('textbox', { name: 'Nombre del plato' })
    const price = page.getByRole('spinbutton', { name: 'Precio (€)' })
    await expect(name).toHaveAttribute('aria-required', 'true')
    await expect(price).toHaveAttribute('aria-required', 'true')
    await expect(page.getByRole('combobox', { name: 'Categoría' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Disponible' })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Descripción (opcional)' })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Ingrediente', exact: true })).toBeVisible()
    await expect(page.getByRole('spinbutton', { name: 'Cantidad', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Volver al listado de platos' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Añadir ingrediente' })).toBeVisible()

    // Field errors are exposed as the accessible description of each input
    await name.focus()
    await page.keyboard.press('Enter')
    await expect(name).toHaveAccessibleDescription(/El nombre del plato es obligatorio/)
    await expect(price).toHaveAccessibleDescription(/El precio debe ser mayor que 0/)

    // Chip remove buttons are named after their ingredient
    await page.getByRole('combobox', { name: 'Ingrediente', exact: true }).focus()
    await page.keyboard.type('Harina')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('list', { name: 'Ingredientes añadidos' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Quitar Harina/ })).toBeVisible()
  })

  test('announces the API error with role="alert" and disables saving while in progress', async ({ page }) => {
    await openNewDishForm(page)
    let releaseResponse: () => void = () => {}
    const responseReleased = new Promise<void>(resolve => { releaseResponse = resolve })
    await page.route(`**${API}/dishes`, async route => {
      if (route.request().method() !== 'POST') return route.fallback()
      await responseReleased
      await route.fulfill({ status: 400, json: { message: 'Error de prueba de la API' } })
    })

    await page.getByLabel('Nombre del plato').focus()
    await page.keyboard.type('Plato con error de API')
    await page.keyboard.press('Tab')
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('9')
    await page.keyboard.press('Enter')

    const submit = page.locator('form button[type="submit"]')
    await expect(submit).toBeDisabled()
    await expect(submit).toHaveText(/Guardando/)
    releaseResponse()

    await expect(page.getByRole('alert')).toHaveText('Error de prueba de la API')
    await expect(submit).toBeEnabled()
  })

  test('does not show the focus outline on buttons clicked with the mouse', async ({ page }) => {
    await openNewDishForm(page)
    const addButton = page.getByRole('button', { name: 'Añadir ingrediente' })
    await addButton.click()
    await expect(addButton).toBeFocused()
    const outlineStyle = await addButton.evaluate(el => getComputedStyle(el).outlineStyle)
    expect(outlineStyle).toBe('none')
  })
})

test.describe('Dish form — edit mode with the keyboard', () => {
  test('edits price and ingredients of an existing dish and saves', async ({ page, request }) => {
    const token = await apiToken(request)
    const ids = await ingredientsByName(request, token)
    const created = await request.post(`${API}/dishes`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        name: `Plato edición teclado ${Date.now()}`,
        description: null,
        price: 10,
        category: 'principal',
        available: true,
        ingredients: [
          { ingredientId: ids.get('Harina'), quantity: 1 },
          { ingredientId: ids.get('Levadura'), quantity: 1 }
        ]
      }
    })
    expect(created.ok()).toBeTruthy()
    const dish: Dish = await created.json()

    await loginWithKeyboard(page)
    await page.goto(`/restaurants/${RESTAURANT_ID}/dishes/${dish.id}/edit`)
    await expect(page.getByRole('heading', { level: 1, name: 'Editar plato' })).toBeVisible()
    const price = page.getByLabel('Precio (€)')
    await expect(price).toHaveValue('10')

    // Price
    await price.focus()
    await page.keyboard.press('ControlOrMeta+A')
    await page.keyboard.type('11.75')

    // Remove "Harina" with the keyboard: focus moves to the next chip
    const removeHarina = page.getByRole('button', { name: /^Quitar Harina/ })
    const removeLevadura = page.getByRole('button', { name: /^Quitar Levadura/ })
    for (let i = 0; i < 5 && !(await removeHarina.evaluate(el => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab')
    }
    await expect(removeHarina).toBeFocused()
    await page.keyboard.press('Space')
    await expect(removeLevadura).toBeFocused()

    // Add "Tomate triturado"
    await page.keyboard.press('Tab')
    const ingredientSelect = page.getByLabel('Ingrediente', { exact: true })
    await expect(ingredientSelect).toBeFocused()
    await page.keyboard.type('Tomate')
    await page.keyboard.press('Enter')
    await expect(ingredientSelect).toBeFocused()
    await expect(page.getByRole('button', { name: /^Quitar Tomate triturado/ })).toBeVisible()

    // Save
    const save = page.getByRole('button', { name: 'Guardar' })
    for (let i = 0; i < 5 && !(await save.evaluate(el => el === document.activeElement)); i++) {
      await page.keyboard.press('Tab')
    }
    await expect(save).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp(`/restaurants/${RESTAURANT_ID}/dishes$`))

    const updated: Dish = await (await request.get(`${API}/dishes/${dish.id}`, {
      headers: { Authorization: `Bearer ${token}` }
    })).json()
    expect(updated.price).toBe(11.75)
    expect(updated.ingredients.map(i => i.ingredientId).sort()).toEqual(
      [ids.get('Levadura'), ids.get('Tomate triturado')].sort()
    )
  })
})
