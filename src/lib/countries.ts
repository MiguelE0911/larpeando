import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locale } from '../i18n/ui';

// Solo se lee al compilar. La bandera va incrustada en el HTML: los emojis no se ven en Windows.
const flagPath = (code: string) => join(process.cwd(), 'node_modules/country-flag-icons/3x2', `${code}.svg`);

export const isCountry = (code: string) => /^[A-Z]{2}$/.test(code) && existsSync(flagPath(code));

export const countryName = (code: string, locale: Locale) =>
  new Intl.DisplayNames(locale, { type: 'region' }).of(code) ?? code;

export const countryFlag = (code: string) =>
  `data:image/svg+xml;base64,${readFileSync(flagPath(code)).toString('base64')}`;
