// Lo guardado en el navegador puede estar roto o manipulado:
// solo se aceptan identificadores que existan en la página, sin repetir.

export function sanitize(value: unknown, valid: ReadonlySet<string>, max = Infinity): string[] {
  if (!Array.isArray(value)) return [];
  const known = value.filter((item): item is string => typeof item === 'string' && valid.has(item));
  return [...new Set(known)].slice(0, max);
}

export function readList(key: string, valid: ReadonlySet<string>, max?: number): string[] {
  try {
    return sanitize(JSON.parse(localStorage.getItem(key) ?? '[]'), valid, max);
  } catch {
    return [];
  }
}

export function writeList(key: string, items: readonly string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Sin almacenamiento, dura lo que dure la visita.
  }
}
