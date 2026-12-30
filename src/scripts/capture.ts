// Dibuja el top 5 como imagen, en el navegador del visitante: no se envía a ningún sitio.

export interface CapturePick {
  title: string;
  artist: string;
  image: HTMLImageElement;
  color: string;
}

export interface CaptureOptions {
  picks: CapturePick[];
  heading: string;
  year: string;
  /** Dirección que se lee en la esquina. */
  address: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 64;
const FAMILY = "'Archivo Variable', system-ui, sans-serif";

/** La versión más grande de la portada, que no siempre es la que se ve en pantalla. */
async function largest(image: HTMLImageElement): Promise<HTMLImageElement> {
  const candidates = image.srcset.split(',').map((item) => item.trim().split(/\s+/));
  candidates.sort((a, b) => parseInt(b[1] ?? '0') - parseInt(a[1] ?? '0'));
  const copy = new Image();
  copy.src = candidates[0]?.[0] || image.currentSrc || image.src;
  await copy.decode();
  return copy;
}

export async function capture({ picks, heading, year, address }: CaptureOptions): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const wide = (size: number) => `800 expanded ${size}px ${FAMILY}`;
  const bold = (size: number) => `700 ${size}px ${FAMILY}`;
  const regular = (size: number) => `400 ${size}px ${FAMILY}`;

  const [images] = await Promise.all([
    Promise.all(picks.map((pick) => largest(pick.image))),
    ...[wide(100), bold(40), regular(30)].map((font) => document.fonts.load(font)),
  ]);

  const { backgroundColor: background, color: ink } = getComputedStyle(document.documentElement);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textBaseline = 'alphabetic';

  const spacing = (em: number, size: number) => {
    // Safari antiguo no lo admite: el texto sale con su espaciado normal.
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${em * size}px`;
  };

  const clip = (text: string, width: number) => {
    if (ctx.measureText(text).width <= width) return text;
    let short = text;
    while (short && ctx.measureText(`${short}…`).width > width) short = short.slice(0, -1);
    return `${short.trimEnd()}…`;
  };

  /** Escribe en varias líneas y devuelve la altura de la última. */
  const write = (text: string, x: number, y: number, width: number, height: number, max: number) => {
    const lines: string[] = [];
    for (const word of text.split(' ')) {
      const last = lines.at(-1);
      if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    const shown = lines.slice(0, max);
    if (lines.length > max) shown[max - 1] = lines.slice(max - 1).join(' ');
    shown.forEach((line, i) => ctx.fillText(clip(line, width), x, y + i * height));
    return y + (shown.length - 1) * height;
  };

  const cover = (image: HTMLImageElement, x: number, y: number, size: number) => {
    ctx.save();
    ctx.shadowColor = 'rgb(0 0 0 / 0.4)';
    ctx.shadowBlur = size * 0.09;
    ctx.shadowOffsetY = size * 0.035;
    ctx.fillStyle = '#888888';
    ctx.fillRect(x, y, size, size);
    ctx.restore();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, x, y, size, size);
  };

  const disc = (cx: number, cy: number, radius: number, color: string) => {
    const circle = (r: number, fill: string) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    };
    circle(radius, '#101010');
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#3f3f3f';
    for (let r = radius; r > radius * 0.36; r -= 6) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    circle(radius * 0.34, color);
    // Filo claro, para que se distinga sobre el fondo oscuro.
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgb(255 255 255 / 0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 1, 0, Math.PI * 2);
    ctx.stroke();
  };

  // Encabezado
  ctx.fillStyle = ink;
  ctx.font = wide(138);
  spacing(-0.06, 138);
  ctx.fillText(heading, MARGIN - 6, 172);

  // El primero, con su disco
  const [first, ...rest] = picks;
  if (first && images[0]) {
    const size = 520;
    const y = 244;
    disc(MARGIN + size * 0.72, y + size / 2, size * 0.48, first.color);
    cover(images[0], MARGIN, y, size);
    const x = MARGIN + size + 142;
    const width = WIDTH - MARGIN - x;
    ctx.fillStyle = ink;
    ctx.font = wide(190);
    spacing(-0.06, 190);
    ctx.fillText('1', x - 8, y + 138);
    ctx.font = bold(42);
    spacing(-0.02, 42);
    const end = write(first.title, x, y + 226, width, 46, 5);
    ctx.font = regular(30);
    spacing(0, 30);
    write(first.artist, x, end + 48, width, 36, 2);
  }

  // Los demás, en fila
  const gap = 28;
  const size = (WIDTH - MARGIN * 2 - gap * 3) / 4;
  rest.forEach((pick, i) => {
    const x = MARGIN + i * (size + gap);
    const y = 836;
    cover(images[i + 1]!, x, y, size);
    ctx.fillStyle = ink;
    ctx.font = wide(64);
    spacing(-0.06, 64);
    ctx.fillText(String(i + 2), x - 2, y + size + 72);
    ctx.font = bold(27);
    spacing(-0.015, 27);
    const end = write(pick.title, x, y + size + 116, size, 31, 2);
    ctx.font = regular(23);
    spacing(0, 23);
    write(pick.artist, x, end + 33, size, 28, 1);
  });

  // Pie: el año y, en la esquina, la dirección
  ctx.fillStyle = ink;
  ctx.font = bold(32);
  spacing(-0.01, 32);
  ctx.fillText(year, MARGIN, HEIGHT - 52);
  ctx.textAlign = 'right';
  ctx.fillText(address, WIDTH - MARGIN, HEIGHT - 52);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo crear la imagen'))), 'image/png'),
  );
}
