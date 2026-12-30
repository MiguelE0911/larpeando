import { readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

type Rgb = [number, number, number];

const toHex = (rgb: Rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Color más representativo de la portada: el grupo más presente, con preferencia por los vivos. */
export async function coverColor(entryPath: string): Promise<string> {
  const folder = dirname(entryPath);
  const file = (await readdir(folder)).find((name) => /^cover\.(jpe?g|png|webp|avif)$/i.test(name));
  if (!file) return '#8a8a8a';

  const { data } = await sharp(join(folder, file))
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

  let best = { color: [138, 138, 138] as Rgb, score: -1 };
  for (const { sum, count } of groups.values()) {
    const color = sum.map((v) => v / count) as Rgb;
    const chroma = (Math.max(...color) - Math.min(...color)) / 255;
    const score = count * (0.12 + chroma);
    if (score > best.score) best = { color, score };
  }
  return toHex(best.color);
}

/** Tinta negra o blanca, la que más contraste dé sobre el color. */
export function inkFor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.179 ? '#000000' : '#ffffff';
}
