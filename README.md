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
- **Dónde verlo:** la fuente solo informa TV de EE. UU. La plataforma de cada liga se define en Ajustes.
- **Ligas:** `src/catalog.json` tiene las 220 competiciones de ESPN; las principales y su orden están en `src/leagues.ts`.
- **Diseño:** TESSERA (`@tessera-system/tessera`). La versión 0.1.0 publica sus tokens como `--jl-*`.

## Pendiente
1. Equipos, jugadores e historial por temporada.
2. Probabilidades (Elo + Poisson), antes y durante el partido.
