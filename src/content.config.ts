import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { isFeeling, type Feeling } from './i18n/feelings';
import { isCountry } from './lib/countries';

const link = (service: string, hosts: string[], path?: RegExp) =>
  z.string().refine(
    (value) => {
      if (!URL.canParse(value)) return false;
      const url = new URL(value);
      return url.protocol === 'https:' && hosts.includes(url.hostname) && (!path || path.test(url.pathname));
    },
    { error: `El enlace de ${service} no es válido. Debe empezar por https://${hosts[0]}/` },
  );

const text = z.string().trim().min(1);

const country = z.string().refine(isCountry, {
  error: 'El país va con su código de dos letras en mayúsculas, como CL, US o GB.',
});

/** Un código, o una lista si es una colaboración entre países. */
const countries = z.union([country.transform((code) => [code]), z.array(country)]).default([]);

const feeling = z.custom<Feeling>((value) => typeof value === 'string' && isFeeling(value), {
  error: ({ input }) => `"${String(input)}" no tiene traducción. Agrégala en src/i18n/feelings.ts.`,
});

/** Datos del álbum y comentario en español: albums/<año>/<slug>/es.md */
const albums = defineCollection({
  loader: glob({
    pattern: '*/*/es.md',
    base: './src/content/albums',
    generateId: ({ entry }) => entry.replace(/\/es\.md$/, ''),
  }),
  schema: ({ image }) =>
    z.strictObject({
      titulo: text,
      artista: text,
      pais: countries,
      lanzamiento: z.coerce.date(),
      portada: image(),
      generos: z.array(text).min(1),
      favoritas: z.array(text).default([]),
      sentimientos: z
        .array(feeling)
        .max(10, 'Son 10 sentimientos como máximo.')
        .refine((words) => new Set(words).size === words.length, { error: 'Hay un sentimiento repetido.' })
        .default([]),
      enlaces: z
        .strictObject({
          spotify: link('Spotify (de un álbum)', ['open.spotify.com'], /^\/(intl-[a-z]+\/)?album\/[A-Za-z0-9]{22}\/?$/).optional(),
          youtube: link('YouTube', ['music.youtube.com', 'www.youtube.com', 'youtube.com', 'youtu.be']).optional(),
          appleMusic: link('Apple Music', ['music.apple.com']).optional(),
        })
        .refine((links) => Object.values(links).some(Boolean), { error: 'Hace falta al menos un enlace.' }),
      canciones: z.number().int().positive().optional(),
      duracion: text.optional(),
      sello: text.optional(),
      color: z
        .string()
        .regex(/^#[0-9a-f]{6}$/i, 'Usa un color como "#c8442b".')
        .optional(),
    }),
});

/** Comentario en inglés, opcional: albums/<año>/<slug>/en.md */
const comments = defineCollection({
  loader: glob({
    pattern: '*/*/en.md',
    base: './src/content/albums',
    generateId: ({ entry }) => entry.replace(/\/en\.md$/, ''),
  }),
  schema: z.strictObject({}),
});

/** Guarda también la ruta escrita de la portada: de ese archivo sale el color del disco. */
const keepPath = (value: unknown) =>
  value && typeof value === 'object' && 'portada' in value ? { ...value, archivo: value.portada } : value;

/** Orden del top: tops/<año>.yaml */
const tops = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/tops' }),
  schema: ({ image }) =>
    z.strictObject({
      demo: z.boolean().default(false),
      orden: z
        .array(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'El slug solo admite minúsculas, números y guiones.'))
        .min(1)
        .refine((slugs) => new Set(slugs).size === slugs.length, { error: 'Hay un álbum repetido en el orden.' }),
      menciones: z
        .array(
          z.preprocess(
            keepPath,
            z.strictObject({
              titulo: text,
              artista: text,
              portada: image().optional(),
              archivo: text.optional(),
              pais: countries,
              generos: z.array(text).min(1),
            }),
          ),
        )
        .default([]),
    }),
});

export const collections = { albums, comments, tops };
