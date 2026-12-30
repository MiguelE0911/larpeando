// Genera la imagen para compartir de cada año y el icono de iOS a partir de dist/.
// Uso: npm run images
import { readdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { preview } from 'astro';
import sharp from 'sharp';

const server = await preview({ logLevel: 'error', server: { port: 4391 } });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, colorScheme: 'light', bypassCSP: true });
  const page = await context.newPage();
  const years = (await readdir('dist')).filter((name) => /^\d{4}$/.test(name));

  for (const year of years) {
    await page.goto(`http://localhost:${server.port}/${year}/`);
    if (!(await page.title()).includes(year)) throw new Error(`El servidor no muestra el top de ${year}`);
    await page.evaluate((year) => {
      const colors = [...document.querySelectorAll('.spine')].map((el) => getComputedStyle(el).getPropertyValue('--c'));
      const name = document.querySelector('.brand').textContent;
      document.body.innerHTML = `
        <style>
          html { scrollbar-gutter: auto; overflow: hidden; }
          .og { width: 1200px; height: 630px; display: flex; flex-direction: column; justify-content: space-between; padding: 52px 60px 0; }
          .og b { font-size: 46px; font-stretch: 112%; letter-spacing: -.02em; line-height: 1; }
          .og strong { font-size: 372px; font-weight: 800; font-stretch: 125%; letter-spacing: -.065em; line-height: .74; margin-left: -.045em; }
          .og div { display: flex; gap: 6px; height: 116px; }
          .og i { flex: 1; }
        </style>
        <section class="og"><b></b><strong></strong><div></div></section>`;
      document.querySelector('.og b').textContent = name;
      document.querySelector('.og strong').textContent = year;
      for (const color of colors) {
        const spine = document.createElement('i');
        spine.style.background = color;
        document.querySelector('.og div').append(spine);
      }
    }, year);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `public/og/${year}.png` });
    console.log(`public/og/${year}.png`);
  }

  await sharp('public/favicon.svg', { density: 400 })
    .resize(140, 140)
    .extend({ top: 20, bottom: 20, left: 20, right: 20, background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .png()
    .toFile('public/apple-touch-icon.png');
  console.log('public/apple-touch-icon.png');
} finally {
  await browser.close();
  await server.stop();
}
