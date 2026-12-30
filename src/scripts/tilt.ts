import { reducedMotion } from './motion';

/** Inclina la funda hacia el puntero. Solo con ratón. */
export function setupTilt() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  for (const target of document.querySelectorAll<HTMLElement>('.open')) {
    target.addEventListener('pointermove', (event) => {
      if (reducedMotion()) return;
      const box = target.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      target.style.setProperty('--ry', `${(x * 9).toFixed(2)}deg`);
      target.style.setProperty('--rx', `${(y * -9).toFixed(2)}deg`);
    });
    target.addEventListener('pointerleave', () => {
      target.style.removeProperty('--ry');
      target.style.removeProperty('--rx');
    });
  }
}
