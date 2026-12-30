import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('cada página apunta a su versión de referencia y a su traducción', async ({ page }) => {
  for (const [path, canonical] of [
    ['/', '/2026/'],
    ['/en/', '/en/2026/'],
    ['/2026/cara-b/', '/2026/cara-b/'],
  ] as const) {
    await page.goto(path);
    expect(new URL((await page.locator('link[rel=canonical]').getAttribute('href'))!).pathname).toBe(canonical);
    await expect(page.locator('link[rel=alternate][hreflang]')).toHaveCount(3);
  }
});

test('la imagen para compartir existe y mide lo que dice', async ({ page, request }) => {
  await page.goto('/');
  const { pathname } = new URL((await page.locator('meta[property="og:image"]').getAttribute('content'))!);
  const png = await (await request.get(pathname)).body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test('sitemap y robots', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('sitemap-index.xml');
  const sitemap = await (await request.get('/sitemap-0.xml')).text();
  const paths = [...sitemap.matchAll(/<loc>([^<]+)/g)].map((match) => new URL(match[1]!).pathname).sort();
  expect(paths).toEqual(['/2026/', '/2026/cara-b/', '/2026/tu-top/', '/en/2026/', '/en/2026/cara-b/', '/en/2026/tu-top/']);
});

test('los títulos caben en una línea en móviles pequeños', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/', '/2026/cara-b/', '/en/2026/cara-b/', '/2026/tu-top/', '/no-existe/']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const { lines, overflow } = await page.locator('h1').evaluate((h1) => ({
      lines: h1.getBoundingClientRect().height / parseFloat(getComputedStyle(h1).lineHeight),
      overflow: Math.max(h1.scrollWidth - h1.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    }));
    expect(Math.round(lines), path).toBe(1);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});

test('404 propia y accesible', async ({ page }) => {
  const response = await page.goto('/no-existe/');
  expect(response!.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('404');
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
});

test('las cabeceras de Vercel cubren toda la web', () => {
  const { headers } = JSON.parse(readFileSync('vercel.json', 'utf8'));
  const all = headers.find((rule: { source: string }) => rule.source === '/(.*)').headers.map((h: { key: string }) => h.key);
  for (const key of ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'Strict-Transport-Security']) {
    expect(all).toContain(key);
  }
});
