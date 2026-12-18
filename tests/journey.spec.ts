import { test, expect, type Page } from '@playwright/test'

const photo = 'public/universe.webp'

async function start(page: Page) {
  await page.goto('/?ignore=private#never-share-this')
  await page.getByRole('button', { name: 'Start Journey' }).click()
}
async function enter(page: Page, partner = 'Taylor') {
  await start(page)
  await page.fill('#name', 'Alex')
  await page.fill('#birth', '1998-03-22')
  await page.fill('#partner', partner)
  await page.setInputFiles('#photo', photo)
  await expect(page.getByAltText('Photo preview')).toBeVisible()
  await page.getByText('Continue').click()
  await expect(page.locator('.marker-Heart')).toBeVisible()
}

test('details validate dates and decoded photos and release old object URLs', async ({ page }) => {
  await start(page)
  const name = page.locator('#name')
  await name.fill(' ')
  await page.fill('#birth', '2999-02-01')
  await page.getByText('Continue').click()
  await expect(name).toBeFocused()
  await expect(page.getByText('Enter your name.', { exact: true })).toBeVisible()
  await expect(page.getByText(/valid birth date/)).toBeVisible()
  await expect(page.getByText(/Choose a photo of/)).toBeVisible()
  await page.setInputFiles('#photo', {
    name: 'bad.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('x'),
  })
  await expect(page.locator('#photo-error')).toContainText('JPG')
  await page.setInputFiles('#photo', {
    name: 'bad.png',
    mimeType: 'image/png',
    buffer: Buffer.from('x'),
  })
  await expect(page.locator('#photo-error')).toContainText('Unable to read')
  await page.fill('#birth', '1998-01-01')
  const year = await page.evaluate(() => new Date().getFullYear())
  await expect(page.locator('label[for=birth]')).toContainText('Age ' + (year - 1998))
  await page.setInputFiles('#photo', photo)
  const preview = page.getByAltText('Photo preview')
  await expect(preview).toBeVisible()
  const previous = await preview.getAttribute('src')
  await page.setInputFiles('#photo', 'public/organ.png')
  await expect(preview).not.toHaveAttribute('src', previous!)
  await expect
    .poll(() =>
      page.evaluate(async (url) => {
        try {
          await fetch(url!)
          return false
        } catch {
          return true
        }
      }, previous),
    )
    .toBe(true)
  await page.getByText('Privacy').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('3D body, camera, photo, private sharing and a clean replay', async ({ page, baseURL }) => {
  const errors: string[] = []
  const requests: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (request.url().startsWith('http')) {
      requests.push(request.url())
      if (request.method() !== 'GET' || !request.url().startsWith(baseURL + '/'))
        errors.push(request.url())
    }
  })
  await enter(page)
  await expect(page.locator('.viewer canvas')).toBeVisible()
  await page.getByText('Brain', { exact: true }).click()
  await expect(page.getByText(/Memories live here/)).toBeVisible()
  await page.getByLabel('Rotate right').click()
  await page.getByLabel('Zoom in').click()
  await page.getByLabel('Reset view').click()
  const area = await page.locator('.viewer').boundingBox()
  const x = area!.x + area!.width / 2 + 0.021 * area!.height
  const y = area!.y + 0.287 * area!.height
  await page.mouse.move(x, y)
  await expect(page.locator('.viewer canvas')).toHaveCSS('cursor', 'pointer')
  await page.mouse.click(x, y)
  await expect(page.getByText('Your heart has a special place for someone...')).toBeVisible()
  await expect(page.getByText('That someone is Taylor', { exact: false })).toBeVisible()
  await page.getByText('Continue').click()
  await expect(page.locator('.closing h1')).toContainText('Alex & Taylor')
  await expect(page.locator('.closing img')).toBeVisible()
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: ShareData) => {
        document.body.dataset.share = JSON.stringify(data)
      },
    })
  })
  await page.getByText('Share', { exact: true }).click()
  const payload = JSON.parse((await page.locator('body').getAttribute('data-share'))!)
  expect(payload).toEqual({ title: 'Ship of You — Love Edition', url: baseURL + '/' })
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.clip = text
        },
      },
    })
  })
  await page.getByText('Share', { exact: true }).click()
  await expect(page.getByText('Journey link copied')).toBeVisible()
  expect(await page.locator('body').getAttribute('data-clip')).toBe(baseURL + '/')
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  expect(requests.join(' ')).not.toMatch(/Alex|Taylor|1998-03-22/)
  await page.getByText('Replay').click()
  await page.getByText('Start Journey').click()
  for (const field of ['name', 'birth', 'partner', 'photo'])
    await expect(page.locator('#' + field)).toHaveValue('')
  await expect(page.locator('.upload img')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('keyboard journey with missing models, reduced motion and optional name', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/models/*.glb', (route) => route.fulfill({ status: 404 }))
  await enter(page, '')
  await expect(page.getByText(/3D unavailable/)).toBeVisible()
  await page.locator('.marker-Heart').press('Enter')
  await expect(page.getByText(/the one you love/)).toBeVisible()
  await expect(page.locator('.still-photo img')).toBeVisible()
  await page.getByText('Continue').press('Enter')
  await expect(page.locator('.closing h1')).toContainText('Alex & Someone special')
})

test('mobile layout without WebGL keeps the photo on back and reaches the end', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (type: string, ...args: unknown[]) {
        return type.includes('webgl') ? null : Reflect.apply(get, this, [type, ...args])
      },
    })
  })
  await enter(page)
  await expect(page.locator('.stills')).toBeVisible()
  await page.getByText('Back').click()
  await expect(page.getByAltText('Photo preview')).toBeVisible()
  await page.getByText('Continue').click()
  await page.locator('.marker-Heart').click()
  await expect(page.locator('.still-photo')).toBeVisible()
  await page.getByText('Continue').click()
  await expect(page.locator('.closing h1')).toContainText('Alex & Taylor')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})
test('small screens with WebGL respect reduced motion and allow editing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  await enter(page)
  await expect(page.locator('.viewer canvas')).toBeVisible()
  await page.getByText('Back', { exact: true }).click()
  await expect(page.locator('#name')).toHaveValue('Alex')
  await page.fill('#partner', 'Morgan')
  await page.getByText('Continue').click()
  await page.locator('.marker-Heart').press('Enter')
  await expect(page.getByText(/That someone is Morgan/)).toBeVisible({ timeout: 3500 })
  await expect(page.locator('.viewer canvas')).toBeVisible()
  await page.getByText('Continue').click()
  await expect(page.locator('.closing h1')).toContainText('Alex & Morgan')
})

test('the opening screen loads independently of 3D and has opt-in sound', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await page.goto('/')
  const sound = page.getByRole('button', { name: 'Sound', exact: true })
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await page.getByText('About', { exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('artistic interpretations')
  await page.getByLabel('Close').click()
  await page.getByText('Start Journey').click()
  await expect(page.getByLabel('Your name')).toBeVisible()
  expect(requests.filter((url) => /\.glb$|AnatomyScene|three-webgl/.test(url))).toEqual([])
})
