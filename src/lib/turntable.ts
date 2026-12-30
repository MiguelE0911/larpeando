// Geometría del tocadiscos, con el centro del disco en (0, 0) y radio 100.
// La usan el build, para el estado inicial, y el navegador.

const OUTER = 96;
const INNER = 40;
const PIVOT = { x: 118, y: -78 };
const ARM = 110;

/** Cada mención es una pista del disco, de fuera hacia dentro. */
export function groove(index: number, count: number) {
  const width = (OUTER - INNER) / count;
  return { width, radius: OUTER - (index + 0.5) * width };
}

/** Dónde cae la aguja para apoyarse en un radio dado. */
export function needle(radius: number) {
  const distance = Math.hypot(PIVOT.x, PIVOT.y);
  const swing = Math.acos((distance ** 2 + ARM ** 2 - radius ** 2) / (2 * distance * ARM));
  const angle = Math.atan2(-PIVOT.y, -PIVOT.x) + swing;
  return {
    pivot: PIVOT,
    tip: { x: +(PIVOT.x + ARM * Math.cos(angle)).toFixed(2), y: +(PIVOT.y + ARM * Math.sin(angle)).toFixed(2) },
  };
}
