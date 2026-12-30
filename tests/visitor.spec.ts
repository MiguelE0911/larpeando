import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';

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
const url = '/2026/tu-top/';
const wall = (page: Page) => page.locator('[data-code]');
const titles = (page: Page) => page.locator('.picks-list [data-title]').evaluateAll((els) => els.map((el) => el.textContent).filter(Boolean));
const pick = async (page: Page, ...indexes: number[]) => {
  for (const i of indexes) {
    const before = (await titles(page)).length;
    await wall(page).nth(i).click();
    await expect.poll(async () => (await titles(page)).length).toBe(before + 1);
  }
};

test('marcar un disco como escuchado se ve en todas partes y se recuerda', async ({ page }) => {
  await page.goto('/');
  const album = page.locator('.album').first();
  const slug = await album.getAttribute('data-album');
  await expect(page.locator('[data-heard-count]')).toBeHidden();
  await album.locator('.heard').click();
  for (let i = 0; i < 2; i++) {
    await expect(album.locator('.heard')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(`dialog[data-dialog="${slug}"] .heard`)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.spine').first()).toHaveAttribute('aria-label', /, escuchado$/);
    await expect(page.locator('[data-heard-count]')).toHaveText('Has escuchado 1 de 16.');
    await page.reload();
  }
  await album.locator('.heard').click();
  await expect(page.locator('[data-heard-count]')).toBeHidden();
});

test('armar, ordenar y recordar el top 5', async ({ page }) => {
  await page.goto('/');
  await page.locator('.your-top a').click();
  await expect(page).toHaveURL(/tu-top\/$/);
  await expect(page.locator('[data-share]')).toBeHidden();
  await pick(page, 0, 3, 5, 7, 9);
  await expect(page.locator('[data-share]')).toBeVisible();
  const before = await titles(page);

  await wall(page).nth(1).click();
  await expect(page.locator('[data-status]')).toContainText('Ya tienes 5');
  expect(await titles(page)).toEqual(before);

  await page.locator('.picks-list li').nth(2).locator('[data-up]').click();
  const after = [before[0], before[2], before[1], before[3], before[4]];
  expect(await titles(page)).toEqual(after);
  await page.reload();
  expect(await titles(page)).toEqual(after);

  await page.locator('.picks-list li').nth(0).locator('[data-remove]').click();
  expect(await titles(page)).toEqual(after.slice(1));
  await expect(page.locator('[data-share]')).toBeHidden();
});

test('las menciones especiales también se pueden elegir y compartir', async ({ page }) => {
  await page.goto(url);
  await expect(wall(page)).toHaveCount(30);
  await page.getByRole('button', { name: 'OMAKASE, Álvaro Díaz' }).click();
  await expect.poll(() => titles(page)).toEqual(['OMAKASE']);
  await page.reload();
  expect(await titles(page)).toEqual(['OMAKASE']);
  const code = await wall(page).and(page.locator('[data-title="OMAKASE"]')).getAttribute('data-code');
  await page.goto('about:blank');
  await page.goto(`${url}#t=${code}`);
  await expect(page.locator('h1')).toContainText('compartido');
  expect(await titles(page)).toEqual(['OMAKASE']);
});

test('el enlace compartido muestra ese top sin tocar el propio', async ({ page, context, isMobile }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // Sin menú nativo de compartir, se copia el enlace.
  if (isMobile) await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await page.goto(url);
  await pick(page, 9, 8, 7, 6, 5);
  const shared = await titles(page);
  await page.locator('[data-share]').click();
  await expect(page.locator('[data-status]')).toHaveText('Enlace copiado.');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.evaluate(() => localStorage.setItem('top5:2026', '[]'));

  await page.goto('about:blank');
  await page.goto(link);
  await expect(page.locator('h1')).toContainText('compartido');
  expect(await titles(page)).toEqual(shared);
  await expect(page.locator('.wall')).toBeHidden();
  await expect(page.locator('.pick-controls')).toHaveCount(0);

  await page.locator('[data-language]').click();
  await expect(page).toHaveURL(/\/en\/2026\/tu-top\/#t=/);
  await expect.poll(() => titles(page)).toEqual(shared);
  await page.locator('a.share').click();
  await expect(page.locator('.wall')).toBeVisible();
  expect(await titles(page)).toEqual([]);
});

test('la captura se comparte en el móvil y se descarga en el ordenador', async ({ page, isMobile }) => {
  if (isMobile) {
    await page.addInitScript(() => {
      Object.assign(navigator, {
        canShare: () => true,
        share: async ({ files }: { files: File[] }) => {
          const bytes = new Uint8Array(await files[0]!.arrayBuffer());
          (window as unknown as { shared: unknown }).shared = { name: files[0]!.name, header: [...bytes.slice(0, 24)] };
        },
      });
    });
  }
  await page.goto(url);
  await expect(page.locator('[data-capture]')).toBeHidden();
  await pick(page, 0, 4, 8, 12, 15);

  let name: string;
  let header: Buffer;
  if (isMobile) {
    await page.locator('[data-capture]').click();
    const shared = await page.waitForFunction(() => (window as unknown as { shared?: { name: string; header: number[] } }).shared);
    const value = (await shared.jsonValue())!;
    name = value.name;
    header = Buffer.from(value.header);
  } else {
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-capture]').click()]);
    name = download.suggestedFilename();
    header = readFileSync(await download.path());
    await expect(page.locator('[data-status]')).toHaveText('Captura descargada.');
  }
  expect(name).toBe('top-5-2026.png');
  expect([header.readUInt32BE(16), header.readUInt32BE(20)]).toEqual([1080, 1350]);
});

test('datos manipulados en el enlace o en el navegador se descartan', async ({ page }) => {
  await page.goto(url);
  const code = await wall(page).first().getAttribute('data-code');
  for (const value of ['{"a":1}', 'no es json', `["<img src=x onerror=alert(1)>", 7, null, "${code}", "${code}"]`]) {
    await page.evaluate((v) => localStorage.setItem('top5:2026', v), value);
    await page.reload();
    expect((await titles(page)).length).toBe(value.includes(code!) ? 1 : 0);
  }
  await page.goto('about:blank');
  await page.goto(`${url}#t=<script>alert(1)</script>.__proto__.zzzzz`);
  await expect(page.locator('.wall')).toBeVisible();
  await expect(page.locator('[data-picks]')).toHaveAttribute('data-mode', 'edit');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`accesibilidad del top 5 en modo ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto(url);
    const scan = async () => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`);
    expect(await scan()).toEqual([]);
    await pick(page, 0, 1, 2, 3, 4);
    expect(await scan()).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}
