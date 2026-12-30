import AxeBuilder from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';

const test = base.extend<{ errors: void }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      page.on('pageerror', (error) => errors.push(error.message));
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
const url = '/2026/cara-b/';

test('se llega desde el final del top y se vuelve al #1', async ({ page }) => {
  await page.goto('/');
  await page.locator('.flip a').click();
  await expect(page).toHaveURL(/\/2026\/cara-b\/$/);
  await expect(page.locator('h1')).toContainText('Cara B');
  await page.locator('.side-b-back a').click();
  await expect(page).toHaveURL(/\/2026\/#p-1$/);
  await expect(page.locator('.album.first')).toBeInViewport({ ratio: 0.5 });
});

test('todas las menciones llegan a sonar al bajar', async ({ page }) => {
  await page.goto(url);
  const items = page.locator('.mentions li');
  const count = await items.count();
  const seen = new Set<number>();
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let y = 0; y <= max; y += 150) {
    seen.add(
      await page.evaluate(async (top) => {
        scrollTo({ top, behavior: 'instant' });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return [...document.querySelectorAll('.mentions li')].findIndex((li) => li.classList.contains('playing'));
      }, y),
    );
  }
  expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
});

test('cada mención muestra su portada', async ({ page }) => {
  await page.goto(url);
  const items = page.locator('.mentions li');
  for (const item of await items.all()) {
    const cover = item.locator('.mention-cover');
    await cover.scrollIntoViewIfNeeded();
    await expect(cover).toHaveAttribute('alt', /^Portada de .+, de .+/);
    await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    const box = (await cover.boundingBox())!;
    expect(Math.abs(box.width - box.height)).toBeLessThan(1);
  }
});

test('girar el disco a mano avanza la lista', async ({ page }) => {
  await page.goto(url);
  await page.evaluate(() => document.querySelector('.mentions')!.scrollIntoView({ behavior: 'instant' }));
  const before = await page.evaluate(() => scrollY);
  const box = (await page.locator('[data-platter]').boundingBox())!;
  const [cx, cy, r] = [box.x + box.width / 2, box.y + box.height / 2, box.width * 0.36];
  const at = (degrees: number) => [cx + r * Math.sin((degrees * Math.PI) / 180), cy - r * Math.cos((degrees * Math.PI) / 180)] as const;
  await page.mouse.move(...at(-40));
  await page.mouse.down();
  await page.mouse.move(...at(40), { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 200);
});

test('no se desborda y cambia de idioma sin salir de la Cara B', async ({ page }) => {
  await page.goto(url);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.locator('[data-language]').click();
  await expect(page).toHaveURL(/\/en\/2026\/cara-b\/$/);
  await expect(page.locator('h1')).toContainText('Side B');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`accesibilidad de la Cara B en modo ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto(url);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
  });
}
