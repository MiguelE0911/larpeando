import { reducedMotion } from './motion';

/** La estantería se llena a medida que se avanza y permite saltar o arrastrar. */
export function setupShelf() {
  const shelf = document.querySelector<HTMLElement>('.shelf');
  if (!shelf) return;
  const list = shelf.querySelector('ol')!;
  const spines = [...shelf.querySelectorAll<HTMLAnchorElement>('.spine')];
  const albums = [...document.querySelectorAll<HTMLElement>('.album')];
  let furthest = -1;

  shelf.classList.add('live');

  const setCurrent = (index: number) => {
    furthest = Math.max(furthest, index);
    spines.forEach((spine, i) => {
      spine.classList.toggle('reached', i <= furthest);
      if (i === index) spine.setAttribute('aria-current', 'true');
      else spine.removeAttribute('aria-current');
    });
    albums.forEach((album, i) => album.classList.toggle('active', i === index));
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const index = albums.indexOf(entry.target as HTMLElement);
        if (entry.isIntersecting) setCurrent(index);
      }
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  albums.forEach((album) => observer.observe(album));

  const goTo = (index: number, behavior: ScrollBehavior) =>
    albums[index]?.scrollIntoView({ behavior: reducedMotion() ? 'instant' : behavior, block: 'start' });

  shelf.addEventListener('click', (event) => {
    const spine = (event.target as Element).closest<HTMLAnchorElement>('.spine');
    if (!spine || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    // El clic que sigue a un arrastre ya está resuelto.
    if (event.detail > 0 && dragged) return;
    const index = spines.indexOf(spine);
    goTo(index, 'smooth');
    if (event.detail === 0) albums[index]?.querySelector<HTMLElement>('.open')?.focus({ preventScroll: true });
  });

  // Arrastrar el dedo por los lomos recorre el top.
  let start: { x: number; y: number } | null = null;
  let dragged = false;
  let last = -1;

  list.addEventListener('dragstart', (event) => event.preventDefault());
  list.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    start = { x: event.clientX, y: event.clientY };
    dragged = false;
    last = -1;
  });
  addEventListener('pointermove', (event) => {
    if (!start) return;
    if (!dragged && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return;
    dragged = true;
    const box = list.getBoundingClientRect();
    const horizontal = box.width > box.height;
    const ratio = horizontal ? (event.clientX - box.left) / box.width : (event.clientY - box.top) / box.height;
    const index = Math.min(spines.length - 1, Math.max(0, Math.floor(ratio * spines.length)));
    if (index !== last) goTo((last = index), 'instant');
  });
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, () => (start = null));
}
