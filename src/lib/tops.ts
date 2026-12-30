import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import type { ImageMetadata } from 'astro';
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import type { Locale } from '../i18n/ui';
import { coverColor, coverFile, inkFor } from './color';

export interface RankedAlbum {
  slug: string;
  rank: number;
  data: CollectionEntry<'albums'>['data'];
  comment: CollectionEntry<'albums'> | CollectionEntry<'comments'> | null;
  /** Idioma real del comentario: puede no coincidir con el de la página. */
  commentLocale: Locale;
  color: string;
  ink: string;
}

export interface Top {
  year: string;
  demo: boolean;
  /** En cuenta regresiva: el #1 es el último. */
  albums: RankedAlbum[];
  /** Menciones especiales, sin puesto. */
  mentions: CollectionEntry<'tops'>['data']['menciones'];
}

/** Disco que el visitante puede elegir para su top. */
export interface Pickable {
  code: string;
  title: string;
  artist: string;
  cover: ImageMetadata;
  color: string;
  ink: string;
}

/** Identificador corto para compartir por enlace. No cambia aunque cambie el orden del top. */
export const shareCode = (slug: string) => createHash('sha256').update(slug).digest('hex').slice(0, 5);

/** Cuántos discos elige el visitante para su top. */
export const picksMax = (total: number) => Math.min(5, total);

const hasText = (entry: { body?: string | undefined }) => Boolean(entry.body?.trim());

export async function getYears(): Promise<string[]> {
  return (await getCollection('tops')).map((top) => top.id).sort().reverse();
}

/** Años que tienen Cara B. */
export async function getYearsWithMentions(): Promise<string[]> {
  return (await getCollection('tops', (top) => top.data.menciones.length > 0)).map((top) => top.id);
}

export async function getTop(year: string, locale: Locale): Promise<Top> {
  const top = await getEntry('tops', year);
  if (!top) throw new Error(`No existe src/content/tops/${year}.yaml`);

  const albums = await Promise.all(
    top.data.orden.map(async (slug, index): Promise<RankedAlbum> => {
      const id = `${year}/${slug}`;
      const album = await getEntry('albums', id);
      if (!album) {
        throw new Error(`tops/${year}.yaml incluye "${slug}", pero no existe src/content/albums/${id}/es.md`);
      }
      const translation = locale === 'en' ? await getEntry('comments', id) : undefined;
      const translated = translation && hasText(translation) ? translation : undefined;
      const color = album.data.color ?? (await coverColor(await coverFile(album.filePath!)));

      return {
        slug,
        rank: index + 1,
        data: album.data,
        comment: translated ?? (hasText(album) ? album : null),
        commentLocale: translated ? 'en' : 'es',
        color,
        ink: inkFor(color),
      };
    }),
  );

  return { year, demo: top.data.demo, albums: albums.reverse(), mentions: top.data.menciones };
}

/** Los discos del top, del #1 al último, y después las menciones que tienen portada. */
export async function getPickables({ year, albums, mentions }: Top): Promise<Pickable[]> {
  const folder = dirname((await getEntry('tops', year))!.filePath!);
  const ranked = [...albums].reverse().map(({ slug, data, color, ink }) => ({
    code: shareCode(slug),
    title: data.titulo,
    artist: data.artista,
    cover: data.portada,
    color,
    ink,
  }));
  const extra = await Promise.all(
    mentions.map(async ({ titulo, artista, portada, archivo }): Promise<Pickable[]> => {
      if (!portada || !archivo) return [];
      const color = await coverColor(join(folder, archivo));
      // Sin carpeta propia, el código sale del título y el artista.
      return [{ code: shareCode(`${titulo}|${artista}`), title: titulo, artist: artista, cover: portada, color, ink: inkFor(color) }];
    }),
  );

  const all = [...ranked, ...extra.flat()];
  if (new Set(all.map(({ code }) => code)).size !== all.length) {
    throw new Error(`tops/${year}.yaml: dos discos comparten código. Revisa que no haya una mención repetida o cambia el nombre de una carpeta.`);
  }
  return all;
}
