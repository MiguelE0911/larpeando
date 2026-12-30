import { reducedMotion } from './motion';

let running: ViewTransition | null = null;

/** Mueve una portada de un sitio a otro mientras `update` cambia la página. */
export async function morph(from: HTMLElement | null, to: () => HTMLElement | null, update: () => void) {
  running?.skipTransition();
  if (!document.startViewTransition || reducedMotion() || !from) return update();
  let target: HTMLElement | null = null;
  from.classList.add('morph');
  const transition = document.startViewTransition(() => {
    from.classList.remove('morph');
    update();
    target = to();
    target?.classList.add('morph');
  });
  running = transition;
  transition.ready.catch(() => {});
  await transition.finished.catch(() => {});
  (target as HTMLElement | null)?.classList.remove('morph');
  if (running === transition) running = null;
}
