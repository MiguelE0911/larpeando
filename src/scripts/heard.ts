import { readList, writeList } from './storage';

/** Discos que el visitante ya escuchó. Solo se guarda en su navegador. */
export function setupHeard() {
  const year = document.querySelector<HTMLElement>('[data-year]')?.dataset.year;
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-heard]')];
  if (!year || !buttons.length) return;

  const key = `heard:${year}`;
  const valid = new Set(buttons.map((button) => button.dataset.heard!));
  const heard = new Set(readList(key, valid));
  const count = document.querySelector<HTMLElement>('[data-heard-count]');

  const render = () => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(heard.has(button.dataset.heard!)));
    for (const spine of document.querySelectorAll<HTMLElement>('.spine')) {
      const done = heard.has(spine.dataset.color!);
      spine.classList.toggle('heard-spine', done);
      spine.setAttribute('aria-label', done ? spine.dataset.labelHeard! : spine.dataset.label!);
    }
    if (count) {
      count.hidden = heard.size === 0;
      count.textContent = count.dataset.template!.replace('{n}', String(heard.size));
    }
  };

  document.addEventListener('click', (event) => {
    const slug = (event.target as Element).closest<HTMLElement>('[data-heard]')?.dataset.heard;
    if (!slug) return;
    if (!heard.delete(slug)) heard.add(slug);
    writeList(key, [...heard]);
    render();
  });
  render();
}
