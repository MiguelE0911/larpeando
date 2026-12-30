import { reducedMotion } from './motion';

/** Detalle de un álbum: abre, cierra y mantiene la URL y el botón atrás en sintonía. */
export function setupDetail() {
  const dialogs = new Map<string, HTMLDialogElement>();
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[data-dialog]')) {
    dialogs.set(dialog.dataset.dialog!, dialog);
  }
  let current: string | null = null;
  let running: ViewTransition | null = null;
  /** Cierres hechos por este código: su evento "close" llega más tarde y no debe contar. */
  const closedHere = new WeakSet<HTMLDialogElement>();

  const albumOf = (slug: string) => document.querySelector<HTMLElement>(`[data-album="${CSS.escape(slug)}"]`);
  const slugFromUrl = () => {
    const slug = location.hash.slice(1);
    return dialogs.has(slug) ? slug : null;
  };

  /** Mueve la portada entre la lista y el detalle. */
  const morph = async (from: HTMLElement | null, to: HTMLElement | null, update: () => void) => {
    running?.skipTransition();
    if (!document.startViewTransition || reducedMotion() || !from || !to) return update();
    from.classList.add('morph');
    const transition = document.startViewTransition(() => {
      from.classList.remove('morph');
      update();
      to.classList.add('morph');
    });
    running = transition;
    transition.ready.catch(() => {});
    await transition.finished.catch(() => {});
    to.classList.remove('morph');
    if (running === transition) running = null;
  };

  const show = async (slug: string) => {
    if (current === slug) return;
    if (current) hide(false);
    const dialog = dialogs.get(slug)!;
    current = slug;
    const image = dialog.querySelector('img');
    if (image) {
      image.loading = 'eager';
      // Se espera a la portada, pero nunca tanto como para que el toque parezca ignorado.
      await Promise.race([image.decode().catch(() => {}), new Promise((done) => setTimeout(done, 250))]);
    }
    if (current !== slug) return;
    void morph(albumOf(slug)?.querySelector<HTMLElement>('.cover') ?? null, dialog.querySelector<HTMLElement>('.cover'), () => {
      if (current !== slug || dialog.open) return;
      dialog.showModal();
      dialog.scrollTop = 0;
      document.documentElement.classList.add('locked');
    });
  };

  const hide = (animate = true) => {
    if (!current) return;
    const slug = current;
    const dialog = dialogs.get(slug)!;
    current = null;
    const close = () => {
      if (dialog.open) {
        closedHere.add(dialog);
        dialog.close();
      }
      dialog.querySelector('iframe')?.remove();
      dialog.classList.remove('playing');
      if (!current) document.documentElement.classList.remove('locked');
    };
    const cover = dialog.querySelector<HTMLElement>('.cover');
    const visible = dialog.open && cover && cover.getBoundingClientRect().bottom > 0;
    if (animate && visible) void morph(cover, albumOf(slug)?.querySelector<HTMLElement>('.cover') ?? null, close);
    else close();
  };

  const sync = () => {
    const slug = slugFromUrl();
    if (slug) void show(slug);
    else hide();
  };

  /** Cerrar equivale a volver atrás si el detalle se abrió desde esta página. */
  const requestClose = () => {
    if (history.state?.detail) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search);
      hide();
    }
  };

  document.addEventListener('click', (event) => {
    const target = event.target as Element;
    const slug = target.closest<HTMLElement>('[data-open]')?.dataset.open;
    if (slug && dialogs.has(slug)) {
      history.pushState({ detail: true }, '', `#${slug}`);
      void show(slug);
      return;
    }
    if (target.closest('[data-close]') || target.matches('dialog[data-dialog]')) {
      requestClose();
      return;
    }
    const play = target.closest('[data-play]');
    if (play) startPlayer(play.closest<HTMLElement>('[data-player]')!);
  });

  for (const [slug, dialog] of dialogs) {
    dialog.addEventListener('cancel', (event) => {
      if (event.target !== dialog) return;
      event.preventDefault();
      requestClose();
    });
    // Algunos navegadores cierran sin pasar por "cancel".
    dialog.addEventListener('close', () => {
      if (closedHere.delete(dialog)) return;
      if (current === slug) requestClose();
    });
  }

  addEventListener('popstate', sync);

  const initial = slugFromUrl();
  if (initial) {
    albumOf(initial)?.scrollIntoView({ behavior: 'instant', block: 'start' });
    void show(initial);
  }
}

/** Spotify no recibe ninguna petición hasta este momento. */
function startPlayer(box: HTMLElement) {
  const id = box.dataset.player ?? '';
  if (!/^[A-Za-z0-9]{22}$/.test(id) || box.querySelector('iframe')) return;
  const frame = document.createElement('iframe');
  frame.src = `https://open.spotify.com/embed/album/${id}`;
  frame.title = box.dataset.title ?? 'Spotify';
  frame.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  box.append(frame);
  box.closest('dialog')?.classList.add('playing');
  frame.focus();
}
