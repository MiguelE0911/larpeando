# Cómo agregar álbumes

Cada álbum es una carpeta. El orden del top vive aparte, en un solo archivo.

```
src/content/
  tops/2026.yaml              el orden, del #1 al último
  albums/2026/<slug>/
    es.md                     datos y comentario en español
    en.md                     comentario en inglés (opcional)
    cover.jpg                 portada cuadrada, mejor de 1200 px o más
```

`<slug>` es el nombre de la carpeta: minúsculas, números y guiones. Por ejemplo, `nombre-del-album`.

## 1. Crear la carpeta y `es.md`

```md
---
titulo: "Nombre del álbum"
artista: "Nombre del artista"
pais: CL
lanzamiento: 2026-03-14
portada: ./cover.jpg
generos: ["Género", "Otro género"]
favoritas:
  - "Canción uno"
  - "Canción dos"
sentimientos: ["Nostalgia", "Euforia", "Catarsis"]
enlaces:
  spotify: "https://open.spotify.com/album/..."
  youtube: "https://music.youtube.com/playlist?list=..."
  appleMusic: "https://music.apple.com/..."
# Opcionales: borra la línea si no la usas
canciones: 12
duracion: "43 min"
sello: "Nombre del sello"
color: "#c8442b"
---

Tu comentario. Puedes usar *cursiva*, **negrita** y varios párrafos.
```

- Hace falta al menos un enlace. El de Spotify tiene que ser de un **álbum**, porque de él sale el reproductor.
- `pais` es el código de dos letras del país de origen (`CL`, `US`, `GB`, `PR`…). El nombre y la bandera salen solos. Para varios países: `pais: [CL, US]`. Es opcional. Lista de códigos: <https://es.wikipedia.org/wiki/ISO_3166-1_alfa-2>.
- Si aún no tienes favoritas o comentario, déjalos vacíos: esa sección no se muestra.
- `sentimientos` son hasta 10 palabras sobre lo que provoca el álbum. **El orden decide el tamaño**: la primera es la más grande. La traducción al inglés está en `src/i18n/feelings.ts`; si usas una palabra nueva, agrégala ahí.
- `color` es el del lomo y el disco. Si no lo pones, se calcula de la portada.

## 2. `en.md` (opcional)

Solo el comentario en inglés, sin datos. Si no existe, la versión inglesa muestra el comentario en español con un aviso.

## 3. Ponerlo en el top

En `src/content/tops/2026.yaml`, agrega el slug en su puesto. La primera línea de `orden` es el #1:

```yaml
demo: false
orden:
  - album-del-puesto-uno
  - album-del-puesto-dos
```

Para reordenar, mueve la línea. Un álbum que no esté en `orden` no se publica, así que puedes tener borradores.

## 4. Menciones especiales (opcional)

Van en el mismo `2026.yaml`, en `menciones`, y salen en la Cara B sin número. No necesitan carpeta. La portada es opcional: una imagen cuadrada en `src/content/tops/<año>/`, que se muestra en pequeño. Con portada, el disco también se puede elegir en «Tu top 5»; si después cambias su título o artista, desaparece de los tops ya guardados o compartidos:

```yaml
menciones:
  - titulo: "Nombre del álbum"
    portada: ./2026/nombre-del-album.jpg
    artista: "Nombre del artista"
    pais: CL
    generos: ["Género"]
```

Sin `menciones`, la Cara B no existe y el top termina en el #1.

## 5. Comprobar

`npm run dev` para verlo y `npm run build` para validarlo. Si falta un dato o un enlace es incorrecto, el build se detiene e indica el archivo.

## 6. Imagen para compartir

Cuando el top esté cerrado, ejecuta `npm run images`. Genera `public/og/<año>.png`, la que se ve al pegar el enlace en redes, con los colores de tus portadas. No revela ningún álbum.

## Alternativa: pasar todo en un txt o md

Un solo archivo con este formato, en orden, y las portadas en una carpeta aparte:

```
#1 Nombre del álbum - Artista
País: Chile
Lanzamiento: 2026-03-14
Géneros: Género, Otro género
Favoritas: Canción uno, Canción dos
Spotify: https://...
YouTube: https://...
Apple Music: https://...
Comentario:
Lo que quieras contar.
```
