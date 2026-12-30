import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';

// Ninguna prueba depende de Spotify, y cualquier error de consola o de CSP la hace fallar.
const test = base.extend<{ spotify: string[] }>({
  spotify: [
    async ({ page }, use) => {
      const requests: string[] = [];
      const errors: string[] = [];
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      page.on('pageerror', (error) => errors.push(error.message));
      await page.route('https://open.spotify.com/**', (route) => {
        requests.push(route.request().url());
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Spotify</title>' });
      });
      await use(requests);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const firstAlbum = (page: Page) => page.locator('.album').first();
const openDialog = (page: Page) => page.locator('dialog[open]');

test('cuenta regresiva: del último puesto al #1', async ({ page }) => {
  await page.goto('/');
  const ranks = await page.locator('.album').evaluateAll((els) => els.map((el) => Number((el as HTMLElement).dataset.rank)));
  expect(ranks.at(-1)).toBe(1);
  expect(ranks).toEqual(ranks.map((_, i) => ranks.length - i));
});

test('nada se desborda a lo ancho', async ({ page }) => {
  await page.goto('/');
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await firstAlbum(page).locator('.open').click();
  await expect(openDialog(page)).toBeVisible();
  expect(await openDialog(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test('abre el detalle y el botón atrás lo cierra', async ({ page }) => {
  await page.goto('/');
  const slug = await firstAlbum(page).getAttribute('data-album');
  await firstAlbum(page).locator('.open').click();
  await expect(openDialog(page)).toHaveAttribute('data-dialog', slug!);
  await expect(page).toHaveURL(new RegExp(`#${slug}$`));
  await page.goBack();
  await expect(openDialog(page)).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe('');
});

test('se maneja con teclado y devuelve el foco', async ({ page }) => {
  await page.goto('/');
  const button = firstAlbum(page).locator('.more');
  for (let i = 0; i < 2; i++) {
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(openDialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(button).toBeFocused();
  }
});

test('enlace directo a un álbum, y cerrarlo no sale de la web', async ({ page }) => {
  await page.goto('/');
  const slug = await page.locator('.album').last().getAttribute('data-album');
  await page.goto('about:blank');
  await page.goto(`/#${slug}`);
  await expect(openDialog(page)).toHaveAttribute('data-dialog', slug!);
  await openDialog(page).locator('[data-close]').click();
  await expect(openDialog(page)).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/');
});

test('un hash desconocido no rompe nada', async ({ page }) => {
  await page.goto('/#"><img src=x onerror=alert(1)>');
  await expect(page.locator('h1')).toBeVisible();
  await expect(openDialog(page)).toHaveCount(0);
});

test('Spotify solo carga al pedirlo y se detiene al cerrar', async ({ page, spotify }) => {
  await page.goto('/');
  await firstAlbum(page).locator('.open').click();
  await expect(openDialog(page)).toBeVisible();
  expect(spotify).toEqual([]);
  await openDialog(page).locator('[data-play]').click();
  await expect(openDialog(page).locator('iframe')).toBeVisible();
  await expect.poll(() => spotify.length).toBe(1);
  await openDialog(page).locator('[data-close]').click();
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('la estantería se llena y lleva al #1', async ({ page }) => {
  await page.goto('/');
  const spines = page.locator('.spine');
  await expect(spines.last()).not.toHaveClass(/reached/);
  await spines.last().click();
  await expect(spines.last()).toHaveAttribute('aria-current', 'true');
  await expect(spines.last()).toHaveClass(/reached/);
  await expect(page.locator('.album.first')).toBeInViewport({ ratio: 0.5 });
});

test('todos los lomos se distinguen del fondo en ambos temas', async ({ page }) => {
  await page.goto('/');
  const colors = await page.locator('.spine').evaluateAll((els) => els.map((el) => getComputedStyle(el).getPropertyValue('--c').trim()));
  const luminance = (hex: string) =>
    [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
  for (const color of colors) {
    for (const background of ['#ffffff', '#1c1c1c']) {
      const [a, b] = [luminance(color), luminance(background)];
      expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), `${color} sobre ${background}`).toBeGreaterThan(1.3);
    }
  }
});

test('cada país muestra su nombre y su bandera', async ({ page }) => {
  await page.goto('/');
  for (const country of await page.locator('.album .country').all()) {
    await expect(country).toHaveText(/\p{L}{3,}/u);
    await expect.poll(() => country.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  }
});

test('arrastrar por la estantería recorre el top', async ({ page }) => {
  await page.goto('/');
  const box = (await page.locator('.shelf ol').boundingBox())!;
  const horizontal = box.width > box.height;
  const at = (ratio: number) =>
    horizontal ? ([box.x + box.width * ratio, box.y + box.height - 8] as const) : ([box.x + box.width - 8, box.y + box.height * ratio] as const);
  await page.mouse.move(...at(0.05));
  await page.mouse.down();
  await page.mouse.move(...at(0.5), { steps: 5 });
  await page.mouse.move(...at(0.95), { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('.spine').last()).toHaveAttribute('aria-current', 'true');
});

test('el tema se cambia y se recuerda', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const background = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  expect(await background()).toBe('rgb(255, 255, 255)');
  await page.locator('[data-theme-toggle]').click();
  expect(await background()).toBe('rgb(28, 28, 28)');
  await page.reload();
  expect(await background()).toBe('rgb(28, 28, 28)');
});

test('tocar no deja el resaltado azul del navegador', async ({ page }) => {
  for (const path of ['/', '/2026/cara-b/']) {
    await page.goto(path);
    const colors = await page
      .locator('a, button')
      .evaluateAll((els) => [...new Set(els.map((el) => getComputedStyle(el).getPropertyValue('-webkit-tap-highlight-color')))]);
    expect(colors).toEqual(['rgba(0, 0, 0, 0)']);
  }
});

for (const path of ['/2026/', '/en/2026/']) {
  test(`cada detalle muestra diez sentimientos que caben en su cuadro: ${path}`, async ({ page }) => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const boxes = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLDialogElement>('dialog[data-dialog]')].map((dialog) => {
          dialog.showModal();
          const box = dialog.querySelector('.feelings')!.getBoundingClientRect();
          const words = [...dialog.querySelectorAll<HTMLElement>('.feelings li')];
          const sizes = words.map((word) => parseFloat(getComputedStyle(word).fontSize));
          const outside = words.filter((word) => {
            const { left, right } = word.getBoundingClientRect();
            return left < box.left || right > box.right;
          });
          dialog.close();
          return { count: words.length, outside: outside.map((word) => word.textContent), firstIsLargest: sizes.slice(1).every((size) => size < sizes[0]!) };
        }),
      );
      expect(boxes).toEqual(Array(16).fill({ count: 10, outside: [], firstIsLargest: true }));
    }
  });
}

test('versión en inglés', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-language]').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(firstAlbum(page).locator('.more')).toHaveText('See details');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`accesibilidad en modo ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/');
    const scan = async () =>
      (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`);
    expect(await scan()).toEqual([]);
    await firstAlbum(page).locator('.open').click();
    await expect(openDialog(page)).toBeVisible();
    expect(await scan()).toEqual([]);
  });
}
