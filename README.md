# DóndePica 🎣

**¿Dónde pica? El mapa abierto de la pesca en agua dulce en España.**

Descubre qué peces viven en cada río, embalse, laguna o balsa, aprende a pescarlos (cebos,
señuelos, mejor época y horas) y consulta la normativa de tu comunidad autónoma. Y si falta un
pez o conoces un truco, **añádelo**: DóndePica lo hacemos entre todos.

> La pregunta que se hace todo pescador antes de salir: ¿dónde pica? Este mapa intenta responderla entre todos.

Hecho con **Vite + React + Leaflet**. Código con licencia **MIT** y datos con licencia **CC BY 4.0**.

## Qué puedes hacer

- 🗺️ **Explorar** más de 7.000 masas de agua de la península y buscarlas por nombre o por pueblo.
- 🐟 **Descubrir** 86 especies: autóctonas, endémicas, exóticas e invasoras, con su estado de
  conservación, variedades (carpa espejo, royal, koi…) y dónde viven.
- 🎣 **Aprender a pescarlas**: modalidades, caña, carrete, línea, cebos y señuelos con fotos, mejor
  época, horas y tiempo.
- 📜 **Consultar la normativa** de las 15 comunidades autónomas peninsulares.
- 🚦 **Ver las zonas de pesca**: refugios (pesca prohibida), tramos libres o sin muerte y zonas
  controladas o cotos, en el mapa y en la ficha de cada masa de agua.
- 🤝 **Contribuir** desde la propia aplicación: capturas con foto, peces que faltan, masas de agua
  y trucos de pesca. Con cuenta se envían directamente y se revisan en el panel de gestión.
- ⭐ **Guardar favoritos** y seguir tus aportaciones desde tu perfil (con cuenta).
- 🛠️ **Gestionar** aportaciones, especies, señuelos, cebos y usuarios (moderadores y administradores).

La web tiene una **portada** (`/`) que explica el proyecto, el **visor** (`/mapa`), el acceso
(`/entrar`, `/registro`), el **perfil** (`/perfil`) y la **gestión** (`/admin`). El visor se usa
sin cuenta; para contribuir y guardar favoritos hay que registrarse.

## Arrancarlo

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev        # http://localhost:5173
```

En Windows con PowerShell usa `npm.cmd` en lugar de `npm`. Para la versión publicable:
`npm run build` (carpeta `dist/`).

### Cuentas y gestión

Las cuentas, las aportaciones con foto y la gestión funcionan con [Supabase](https://supabase.com)
(gratis). Sigue [SUPABASE.md](SUPABASE.md). Para probarlo todo sin Supabase, crea un archivo
`.env` con `VITE_MODO_DEMO=1`: los datos se guardan en tu navegador y la primera cuenta que crees
es administradora. Sin ninguna de las dos cosas, el visor funciona igual pero sin cuentas.

### Antes de publicarlo

Pon la dirección de tu repositorio y tu correo en `src/lib/contribuir.js` (`PROYECTO.repo` y
`PROYECTO.correo`). De ahí salen todos los enlaces de *Contribuir*.

## Contribuir

Lee [CONTRIBUTING.md](CONTRIBUTING.md). Resumen: no hace falta programar; usa el botón
*Contribuir* de la app. Si programas, haz un fork, una rama y un pull request citando la fuente de
los datos.

## Todas las masas de agua de la península

La app trae masas de agua revisadas una a una. Para añadir **todas** las masas de agua dulce con
nombre (ríos, arroyos, embalses, lagos, lagunas, humedales y balsas) se descargan de la
hidrografía oficial del **Instituto Geográfico Nacional** ([api-features.idee.es](https://api-features.idee.es)):

```bash
npm run datos            # ríos (1ª a 4ª jerarquía), embalses, lagos, lagunas y balsas
npm run datos:arroyos    # opcional: además, todos los arroyos con nombre
npm run datos:construir  # regenera los archivos sin descargar nada
```

Si se corta, vuelve a ejecutar el mismo comando y continúa donde lo dejó. Las especies de estas
masas se **estiman automáticamente** (`src/lib/reglas.js`) según la cuenca, el río, la altitud y el
tipo de masa de agua.

## Zonas de pesca

Los refugios, tramos libres o sin muerte y zonas controladas (cotos, cupos, permisos) se descargan
de los servicios de datos abiertos de cada comunidad autónoma y se normalizan a tres categorías:

```bash
npm run zonas            # todas las comunidades con datos abiertos
npm run zonas -- CT MD   # solo algunas (las demás se conservan)
```

Se guardan en `public/data/zonas/` (`indice.json` con las normas de cada zona y un archivo con el
trazado de cada comunidad, que solo se descarga al verla en el mapa). Ahora mismo hay datos de:

| Comunidad | Servicio | Refugios | Libres / sin muerte | Controladas |
| --- | --- | --- | --- | --- |
| Cataluña | WFS del visor de pesca de la Generalitat | Refugios y reservas genéticas de trucha | Zonas libres sin muerte | Zonas de pesca controlada |
| Castilla y León | IDECyL · *Pesca CyL: tramos de pesca* | Refugios | Acceso libre y régimen especial | Cotos, escenarios deportivo-sociales y extracción controlada |
| Aragón | IDEAragon · *Pesca: clasificación de ríos* | Vedados | Captura y suelta, libre extractivo, aguas ciprinícolas | Cotos sociales y deportivos, pesca intensiva |
| Comunidad de Madrid | IDEM · *Zonas sujetas a ordenación* | Vedados y cuencas vedadas | Captura y suelta | Cotos, pesca controlada y experimental |
| Navarra | IDENA · *Tramos de pesca* | — | — | Cuencas salmonícolas de permiso y tramos salmoneros |

¿Tu comunidad publica sus zonas de pesca como datos abiertos? Añade su servicio en
`scripts/zonas/normalizar.mjs` (cada capa solo necesita una URL GeoJSON y una función que la
traduzca al esquema común) y abre un *pull request*.

## Estructura

```
src/
  data/especies.js     especies (origen, UICN, variedades…)
  data/masas.js        masas de agua revisadas y sus especies
  data/tecnicas.js     cómo se pesca cada especie y su calendario
  data/normativa.js    normativa de pesca por comunidad autónoma
  data/fotos*.js       fotos con autor y licencia
  lib/reglas.js        estimación de especies por cuenca, río, altitud y tipo
  lib/contribuir.js    repositorio, correo y plantillas de aportación
  components/          Navbar, PanelLateral, MapView, PanelInfo, FichaEspecie, Contribuir…
  lib/zonas.js         carga de las zonas de pesca y relación con cada masa de agua
  lib/api.js           cuentas y datos compartidos (Supabase, modo de prueba o sin cuentas)
  lib/remoto.js        aplica al visor los cambios hechos desde la gestión
  paginas/             portada, acceso, perfil y gestión
supabase/              esquema de la base de datos y función de avisos (correo y GitHub)
scripts/               descarga de masas de agua (IGN), zonas de pesca y fotos de cebos
```

## Sobre los datos

La asignación de especies es **orientativa**. Se basa en la distribución conocida por cuenca
(Doadrio, *Atlas y Libro Rojo de los Peces Continentales de España*; Enciclopedia Virtual de los
Vertebrados Españoles, MNCN-CSIC; y bibliografía posterior), el Catálogo Español de Especies
Exóticas Invasoras (RD 630/2013) y el Catálogo Español de Especies Amenazadas (RD 139/2011).
Antes de pescar, consulta siempre la normativa vigente de tu comunidad autónoma.

Fotos: Wikimedia Commons e iNaturalist (autor y licencia en cada ficha). Mapas: IGN, Natural
Earth, © colaboradores de OpenStreetMap y Esri.
