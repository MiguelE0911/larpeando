import { readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

type Rgb = [number, number, number];

const toHex = (rgb: Rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((value) => {
    const v = value / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Portada que está junto a un es.md. */
export async function coverFile(entryPath: string): Promise<string | undefined> {
  const folder = dirname(entryPath);
  const file = (await readdir(folder)).find((name) => /^cover\.(jpe?g|png|webp|avif)$/i.test(name));
  return file && join(folder, file);
}

/**
 * Color con más carácter de la portada: pesa más lo vivo que lo abundante.
 * Descarta los tonos que se perderían sobre el fondo blanco o el gris oscuro.
 */
export async function coverColor(file: string | undefined): Promise<string> {
  if (!file) return '#8a8a8a';

  const { data } = await sharp(file)
    .resize(48, 48, { fit: 'cover' })
    .toColourspace('srgb')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const groups = new Map<number, { sum: Rgb; count: number }>();
  for (let i = 0; i + 2 < data.length; i += 3) {
    const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const group = groups.get(key) ?? { sum: [0, 0, 0] as Rgb, count: 0 };
    group.sum = [group.sum[0] + r, group.sum[1] + g, group.sum[2] + b];
    group.count++;
    groups.set(key, group);
  }

  let best = { color: [138, 138, 138] as Rgb, score: 0 };
  for (const { sum, count } of groups.values()) {
    const color = sum.map((v) => v / count) as Rgb;
    const chroma = (Math.max(...color) - Math.min(...color)) / 255;
    const light = luminance(color);
    if (light < 0.045 || light > 0.72 || chroma < 0.04) continue;
    const score = Math.sqrt(count) * chroma;
    if (score > best.score) best = { color, score };
  }
  return toHex(best.color);
}

/** Tinta negra o blanca, la que más contraste dé sobre el color. */
export function inkFor(hex: string): string {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
  return luminance(rgb) > 0.179 ? '#000000' : '#ffffff';
}
