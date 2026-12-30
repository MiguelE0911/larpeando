const query = matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => query.matches;
