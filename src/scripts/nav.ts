/** Movimiento mínimo, en píxeles, para considerar que se cambió de dirección. */
const THRESHOLD = 8;

/** La cabecera se esconde al bajar y reaparece al subir. */
export function setupNav() {
  const header = document.querySelector<HTMLElement>('.site');
  if (!header) return;

  // Se acota a la página: el rebote de iOS en los extremos no es un cambio de dirección.
  const position = () => Math.min(Math.max(0, scrollY), document.documentElement.scrollHeight - innerHeight);
  const nearTop = (y: number) => y <= header.offsetHeight;
  let last = position();

  // Quien llega a mitad de la página (#p-1) la encuentra despejada.
  header.classList.toggle('tucked', !nearTop(last));

  addEventListener(
    'scroll',
    () => {
      const y = position();
      if (nearTop(y)) header.classList.remove('tucked');
      else if (Math.abs(y - last) < THRESHOLD) return;
      else header.classList.toggle('tucked', y > last);
      last = y;
    },
    { passive: true },
  );
}
