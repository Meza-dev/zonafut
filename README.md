# Fútbol

PWA personal para seguir partidos, estadísticas en vivo, tablas y goleadores.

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
- **Navegación:** `src/nav.ts` conserva el lugar y las pestañas al volver atrás.
- **Mapa de remates:** no todas las ligas traen la ubicación (Bolivia, por ejemplo); en esas no aparece.
- **Pronósticos:** `src/forecast.ts`, Poisson con el ataque y la defensa de cada equipo en la tabla. En 5.410 partidos de seis ligas (2023 a 2025) acertó el 48,8 % (log-loss 1,021 contra 1,075 de usar siempre los promedios). El efecto de las rojas es una suposición sin medir.
- **Tus datos:** quedan en el dispositivo (`src/settings.ts`); en Ajustes se guarda o se abre una copia.
- **Diseño:** TESSERA (`@tessera-system/tessera`). La versión 0.1.0 publica sus tokens como `--jl-*`; la paleta Albiceleste los redefine al principio de `src/app.css`.
