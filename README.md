# ZonaFut

PWA para seguir partidos, estadísticas en vivo, tablas y goleadores. Se usa en https://futbol-kohl.vercel.app

Proyecto personal, no oficial y sin relación con ESPN, los clubes ni los torneos. Los datos, escudos y marcas son de sus dueños; la licencia cubre solo el código.

```sh
npm install
npm run dev      # desarrollo
npm test         # tests
npm run build    # sitio estático en dist/
```

- **Datos:** API no oficial de ESPN, llamada desde el navegador. Puede cambiar sin aviso; todo su formato está aislado en `src/espn.ts`.
- **No usar `lang=es`** en esas llamadas: omite ligas y llega atrasado en los partidos en vivo. Los textos se traducen en la app.
- **Dónde verlo:** la fuente solo informa TV de EE. UU. La plataforma de cada liga se cambia desde cualquiera de sus partidos.
- **Ligas:** `src/catalog.json` tiene las 220 competiciones de ESPN; las principales y su orden están en `src/leagues.ts`.
- **Entre temporadas:** la fuente ya anuncia la siguiente y algunas listas llegan vacías si no se pide el año; `fetchTeam` y `parseStandings` lo resuelven.
- **Sin conexión:** `src/offline.ts` guarda cada respuesta con su hora y la app avisa cuando muestra una copia vieja. Las temporadas terminadas se piden una sola vez.
- **Tabla anual y promedios de Argentina** (`argentina.ts`): ESPN no los da, se calculan con las tablas de cada torneo. Las reglas y los lugares en copas son los de 2026; revisarlas cuando salga el reglamento 2027.
- **Noticias:** de ESPN, tres por club y por jugador. Ahí sí se usa `lang=es`. Si no tiene de un club manda generales de otros, por eso se filtran por etiqueta; por jugador no hay, se buscan entre las de su club.
- **Menú:** fijo abajo en el celular y a la izquierda en pantallas anchas. Los cinco partidos se ordenan con los pesos de `src/importance.ts`, que son un criterio propio.
- **Navegación:** `src/nav.ts` conserva el lugar y las pestañas al volver atrás.
- **Mapa de remates:** no todas las ligas traen la ubicación (Bolivia, por ejemplo); en esas no aparece.
- **Pronósticos:** `src/forecast.ts`, Poisson con el ataque y la defensa de cada equipo en la tabla. En 5.410 partidos de seis ligas (2023 a 2025) acertó el 48,8 % (log-loss 1,021 contra 1,075 de usar siempre los promedios). El efecto de las rojas es una suposición sin medir.
- **Tus datos:** quedan en el dispositivo (`src/settings.ts`); en Ajustes se guarda o se abre una copia.
- **Diseño:** TESSERA (`@tessera-system/tessera`). La versión 0.1.0 publica sus tokens como `--jl-*`; la paleta Albiceleste los redefine al principio de `src/app.css`.

## Seguridad y privacidad

- No hay servidor, cuentas, claves ni variables de entorno: es un sitio estático que llama a una API pública. No subas secretos al repo.
- `vercel.json` limita con una CSP a qué dominios puede conectarse la app. Si agregas una fuente, súmala ahí.
- Cada cambio pasa por `.github/workflows/ci.yml`: tests, compilación y auditoría de dependencias, con permisos de solo lectura y acciones fijadas a un commit.
- No hay analítica. Tus favoritos y ajustes no salen del dispositivo; ESPN sí recibe los pedidos de datos e imágenes, como cualquier sitio que visitas.
- ¿Encontraste una vulnerabilidad? Repórtala en privado desde la pestaña *Security* del repo, no en un issue.

## Licencia

[MIT](LICENSE)
