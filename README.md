# larpeando

Mi top anual de álbumes, en cuenta regresiva hasta el #1.

**[larpeando.vercel.app](https://larpeando.vercel.app)**

![larpeando 2026](public/og/2026.png)

Cada año recopilo los discos que más me gustaron y los ordeno según mi gusto personal. Antes lo contaba en un video; ahora es una web, para juntar dos de mis pasiones: la música y la programación. Es un ranking sin más pretensión que el amor a la música.

## Qué tiene

- **Cara A:** el top, del último puesto al #1. Cada disco se abre para ver detalles, canciones favoritas y enlaces a Spotify, YouTube y Apple Music.
- **La estantería:** un índice de lomos que toma los colores de las portadas a medida que avanzas, sin adelantar lo que falta. También se recorre arrastrando.
- **Cara B:** las menciones especiales, en un vinilo que gira con el scroll. Cada una es un surco.
- **Tu top 5:** marca los discos que ya escuchaste, arma tu propio top y compártelo como enlace o como imagen.
- Modo claro y oscuro, y versiones en español e inglés.

## Cómo está hecho

- [Astro](https://astro.build) genera páginas estáticas; TypeScript y CSS propio, sin frameworks de interfaz.
- Las animaciones usan CSS y la View Transitions API del navegador.
- El contenido son archivos Markdown y YAML, validados al compilar.
- El color de cada disco se calcula a partir de su portada.
- [Playwright](https://playwright.dev) y [axe](https://github.com/dequelabs/axe-core) prueban el funcionamiento y la accesibilidad.
- Se publica en [Vercel](https://vercel.com) con cada cambio en `main`.

### Privacidad y seguridad

No hay servidor, cuentas, cookies ni analítica. Los discos escuchados y el top 5 se guardan solo en tu navegador, y Spotify no recibe nada hasta que pulsas «Reproducir aquí». La web usa una Content Security Policy estricta, y los datos que llegan por enlace se validan antes de usarse.

## Desarrollo

Requiere Node 22.23.4 o superior; en CI se usa la versión 24.

```sh
npm install
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor local |
| `npm run check` | Revisa tipos y plantillas |
| `npm run build` | Compila en `dist/` y valida el contenido |
| `npm test` | Pruebas sobre `dist/`; compila antes |
| `npm run images` | Regenera la imagen para compartir y el icono de iOS |

La primera vez, las pruebas necesitan un navegador: `npx playwright install chromium`.

### Estructura

```
src/
  content/      los discos y el orden de cada año
  components/   piezas de la interfaz
  pages/        rutas en español e inglés
  scripts/      interacción en el navegador
  lib/          orden del top, colores, banderas y tocadiscos
  i18n/         textos de la interfaz
tests/          pruebas de Playwright
```

Para agregar discos, reordenar el top o sumar un año, la guía está en [CONTENIDO.md](CONTENIDO.md).

## Créditos

Hecho por [Miguel](https://github.com/MiguelE0911).

Las portadas pertenecen a sus autores y sellos, y se muestran solo para identificar cada disco. Tipografía: [Archivo](https://github.com/Omnibus-Type/Archivo), de Omnibus-Type. Banderas: [country-flag-icons](https://gitlab.com/catamphetamine/country-flag-icons).
