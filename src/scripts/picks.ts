import { capture } from './capture';
import { morph } from './morph';
import { readList, sanitize, writeList } from './storage';

/** El top 5 del visitante. Se comparte en el # del enlace, que nunca llega al servidor. */
export function setupPicks() {
  const root = document.querySelector<HTMLElement>('[data-picks]');
  if (!root) return;
  const year = root.dataset.year!;
  const max = Number(root.dataset.max);
  const list = root.querySelector<HTMLOListElement>('[data-list]')!;
  const template = root.querySelector<HTMLTemplateElement>('template')!;
  const share = root.querySelector<HTMLButtonElement>('[data-share]')!;
  const actions = root.querySelector<HTMLElement>('[data-actions]')!;
  const captureButton = root.querySelector<HTMLButtonElement>('[data-capture]')!;
  const status = root.querySelector<HTMLElement>('[data-status]')!;
  const hint = root.querySelector<HTMLElement>('[data-hint]')!;
  const wall = [...root.querySelectorAll<HTMLButtonElement>('[data-code]')];
  const byCode = new Map(wall.map((button) => [button.dataset.code!, button]));
  const valid = new Set(byCode.keys());
  const key = `top5:${year}`;

  const shared = sanitize(new URLSearchParams(location.hash.slice(1)).get('t')?.split('.'), valid, max);
  const readOnly = shared.length > 0;
  const picks = readOnly ? shared : readList(key, valid, max);
  root.dataset.mode = readOnly ? 'shared' : 'edit';

  if (readOnly) {
    // Al cambiar de idioma se conserva el top compartido.
    const language = document.querySelector<HTMLAnchorElement>('[data-language]');
    if (language) language.hash = location.hash;
  }

  const touch = () => matchMedia('(pointer: coarse)').matches;
  const say = (text: string) => (status.textContent = text);
  const rowOf = (code: string) => list.querySelector<HTMLElement>(`[data-row="${CSS.escape(code)}"]`);

  const render = () => {
    list.replaceChildren(
      ...Array.from({ length: readOnly ? picks.length : max }, (_, i) => {
        const row = (template.content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
        const code = picks[i];
        const album = code ? byCode.get(code) : undefined;
        if (!code || !album) {
          row.classList.add('empty');
          row.querySelector('[data-controls]')?.remove();
          return row;
        }
        const { title = '', artist = '' } = album.dataset;
        row.dataset.row = code;
        const image = album.querySelector('img')!.cloneNode() as HTMLImageElement;
        image.loading = 'eager';
        row.querySelector('.pick-cover')!.append(image);
        row.querySelector('[data-title]')!.textContent = title;
        row.querySelector('[data-artist]')!.textContent = artist;
        if (readOnly) row.querySelector('[data-controls]')!.remove();
        for (const button of row.querySelectorAll<HTMLButtonElement>('[data-controls] button')) {
          button.setAttribute('aria-label', button.dataset.label!.replace('{title}', title));
          if ('up' in button.dataset) button.hidden = i === 0;
        }
        return row;
      }),
    );
    for (const button of wall) button.setAttribute('aria-pressed', String(picks.includes(button.dataset.code!)));
    const missing = max - picks.length;
    actions.hidden = readOnly || missing > 0;
    // Se prepara por adelantado: el menú de compartir solo se abre si responde rápido al toque.
    if (!actions.hidden) setTimeout(() => void image().catch(() => {}), 600);
    hint.hidden = readOnly || missing === 0;
    hint.textContent = (missing === 1 ? hint.dataset.one! : hint.dataset.many!).replace('{n}', String(missing));
  };

  let ready: { id: string; blob: Promise<Blob> } | null = null;
  const image = () => {
    const id = `${picks.join('.')}|${getComputedStyle(document.documentElement).backgroundColor}`;
    if (ready?.id === id) return ready.blob;
    const blob = capture({
      heading: root.dataset.heading!,
      address: root.dataset.address!,
      year,
      picks: picks.map((code) => {
        const album = byCode.get(code)!;
        return {
          title: album.dataset.title!,
          artist: album.dataset.artist!,
          image: album.querySelector('img')!,
          color: getComputedStyle(album).getPropertyValue('--c'),
        };
      }),
    });
    ready = { id, blob };
    // Si falla, el siguiente intento empieza de cero.
    blob.catch(() => (ready = null));
    return blob;
  };

  const change = (update: () => void) => {
    update();
    writeList(key, picks);
    say('');
    render();
  };

  root.addEventListener('click', (event) => {
    if (readOnly) return;
    const target = event.target as Element;

    const album = target.closest<HTMLButtonElement>('[data-code]');
    if (album) {
      const code = album.dataset.code!;
      const index = picks.indexOf(code);
      if (index >= 0) {
        void morph(rowOf(code)?.querySelector<HTMLElement>('.pick-cover') ?? null, () => album.querySelector('.wall-cover'), () =>
          change(() => picks.splice(index, 1)),
        );
      } else if (picks.length >= max) {
        say(root.dataset.full!);
      } else {
        void morph(album.querySelector('.wall-cover'), () => rowOf(code)?.querySelector<HTMLElement>('.pick-cover') ?? null, () =>
          change(() => picks.push(code)),
        );
      }
      return;
    }

    const code = target.closest<HTMLElement>('[data-row]')?.dataset.row;
    if (!code) return;
    const index = picks.indexOf(code);
    if (target.closest('[data-up]') && index > 0) {
      change(() => picks.splice(index - 1, 2, code, picks[index - 1]!));
      const row = rowOf(code);
      (row?.querySelector<HTMLButtonElement>('[data-up]:not([hidden])') ?? row?.querySelector<HTMLButtonElement>('[data-remove]'))?.focus();
    } else if (target.closest('[data-remove]')) {
      change(() => picks.splice(index, 1));
      byCode.get(code)?.focus({ preventScroll: true });
    }
  });

  captureButton.addEventListener('click', async () => {
    say('');
    let file: File;
    try {
      file = new File([await image()], `top-${max}-${year}.png`, { type: 'image/png' });
    } catch {
      say(root.dataset.captureError!);
      return;
    }
    if (touch() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
      }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    say(root.dataset.saved!);
  });

  share.addEventListener('click', async () => {
    const url = new URL(location.pathname, location.origin);
    url.hash = `t=${picks.join('.')}`;
    if (touch() && 'share' in navigator && navigator.share) {
      try {
        await navigator.share({ title: document.title, url: url.href });
        return;
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url.href);
      say(root.dataset.copied!);
    } catch {
      // Sin permiso para copiar, el enlace queda a la vista.
      say(url.href);
    }
  });

  addEventListener('hashchange', () => location.reload());
  render();
}
