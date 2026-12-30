import { groove, needle } from '../lib/turntable';
import { reducedMotion } from './motion';

/** Grados que gira el disco por cada mención. */
const TURN = 90;

/** El disco gira con el scroll, y girarlo a mano mueve el scroll. */
export function setupSideB() {
  const list = document.querySelector<HTMLElement>('.mentions');
  const platter = document.querySelector<HTMLElement>('[data-platter]');
  const ring = document.querySelector('[data-groove]');
  const arm = document.querySelector('[data-arm]');
  const head = document.querySelector('[data-head]');
  if (!list || !platter || !ring || !arm || !head) return;

  const items = [...list.children] as HTMLElement[];
  const desktop = matchMedia('(min-width: 60rem)');
  const step = () => list.offsetHeight / items.length;
  let current = 0;
  let queued = false;

  const update = () => {
    queued = false;
    // Línea de lectura: en móvil, por encima del disco.
    const line = innerHeight * (desktop.matches ? 0.5 : 0.3);
    const position = (line - list.getBoundingClientRect().top) / step();
    if (!reducedMotion()) platter.style.setProperty('--spin', `${(position * TURN).toFixed(1)}deg`);

    const clamped = Math.min(items.length - 0.001, Math.max(0, position));
    // La aguja avanza de forma continua; el surco salta de pista en pista.
    const { tip } = needle(groove(clamped - 0.5, items.length).radius);
    arm.setAttribute('x2', `${tip.x}`);
    arm.setAttribute('y2', `${tip.y}`);
    head.setAttribute('cx', `${tip.x}`);
    head.setAttribute('cy', `${tip.y}`);

    let index = items.findIndex((item) => item.getBoundingClientRect().bottom > line);
    if (index < 0) index = items.length - 1;
    if (index === current) return;
    items[current]?.classList.remove('playing');
    items[index]?.classList.add('playing');
    ring.setAttribute('r', `${groove(index, items.length).radius}`);
    current = index;
  };
  const queue = () => {
    if (!queued) requestAnimationFrame(update);
    queued = true;
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();

  let last: number | null = null;
  const angleAt = (event: PointerEvent) => {
    const box = platter.getBoundingClientRect();
    return (Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) * 180) / Math.PI;
  };
  platter.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    last = angleAt(event);
    platter.setPointerCapture(event.pointerId);
    platter.classList.add('held');
  });
  platter.addEventListener('pointermove', (event) => {
    if (last === null) return;
    const angle = angleAt(event);
    const delta = ((angle - last + 540) % 360) - 180;
    last = angle;
    scrollBy({ top: (delta / TURN) * step(), behavior: 'instant' });
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    platter.addEventListener(type, () => {
      last = null;
      platter.classList.remove('held');
    });
  }
}
