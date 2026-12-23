/** Colores de los clubes: llegan de la fuente y no siempre se distinguen o se leen. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
export const INK = '#0d2745';
export const ink = (background: string) => (contrast(background, '#ffffff') >= contrast(background, INK) ? '#ffffff' : INK);

const visible = (c?: string): c is string => !!c && contrast(c, '#eaf4fc') >= 1.7;
const apart = (a: string, b: string) => {
  const [x, y] = [rgb(a), rgb(b)];
  return Math.hypot(...x.map((v, i) => v - y[i])) > 110;
};
type Club = { color?: string; alt?: string };
/** Un color por equipo, visible sobre el fondo claro y distinto del rival. */
export function pair(home: Club, away: Club): [string, string] {
  const h = [home.color, home.alt].find(visible) ?? '#1d3fb8';
  const a = [away.color, away.alt, '#4ba6d9', '#b06a00'].find((c): c is string => visible(c) && apart(h, c))!;
  return [h, a];
}
