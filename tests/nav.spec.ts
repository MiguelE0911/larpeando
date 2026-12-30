import { expect, test } from '@playwright/test';

const pages = [
  { name: 'Top', path: '/2026/' },
  { name: 'Menciones', path: '/2026/cara-b/' },
  { name: 'Tu top 5', path: '/2026/tu-top/' },
];

test('las tres secciones se alcanzan desde el navbar y se marca la actual', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Secciones' });
  await expect(nav.locator('[aria-current="page"]')).toHaveText('Top');
  for (const { name, path } of [...pages.slice(1), pages[0]!]) {
    await nav.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(nav.locator('[aria-current="page"]')).toHaveText(name);
  }
});

test('en inglés no se sale del idioma', async ({ page }) => {
  await page.goto('/en/');
  const nav = page.getByRole('navigation', { name: 'Sections' });
  await nav.getByRole('link', { name: 'Mentions' }).click();
  await expect(page).toHaveURL('/en/2026/cara-b/');
  await nav.getByRole('link', { name: 'Your top 5' }).click();
  await expect(page).toHaveURL('/en/2026/tu-top/');
});

test('se esconde al bajar y reaparece al subir', async ({ page }) => {
  await page.goto('/2026/');
  const nav = page.locator('.sections');
  await expect(nav).toBeInViewport();
  await page.evaluate(() => scrollTo({ top: 2000, behavior: 'instant' }));
  await expect(nav).not.toBeInViewport();
  await page.evaluate(() => scrollBy({ top: -100, behavior: 'instant' }));
  await expect(nav).toBeInViewport({ ratio: 1 });
});

test('escondido, aparece al recibir el foco del teclado', async ({ page }) => {
  await page.goto('/2026/#p-1');
  const brand = page.locator('.brand');
  await expect(page.locator('.sections')).not.toBeInViewport();
  await page.keyboard.press('Tab');
  await brand.focus();
  await expect(brand).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.sections')).toBeInViewport({ ratio: 1 });
});

test('la cabecera cabe en móviles pequeños', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const prefix of ['', '/en']) {
    for (const { path } of pages) {
      await page.goto(prefix + path);
      const fits = await page.locator('.sections').evaluate((nav) => nav.scrollWidth <= nav.clientWidth);
      expect(fits, prefix + path).toBe(true);
    }
  }
});

test('la 404 no muestra secciones', async ({ page }) => {
  await page.goto('/no-existe/');
  await expect(page.locator('.site')).toBeVisible();
  await expect(page.locator('.sections')).toHaveCount(0);
});
