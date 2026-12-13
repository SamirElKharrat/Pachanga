/* ═══════════════════════════════════════════════════════════════════════════
   COLORES DE GRÁFICA
   ═══════════════════════════════════════════════════════════════════════════

   Los valores viven en pegatina.css (`--pg-chart-N`, `--pg-chart-text-N`,
   `--pg-chart-ref`, `--pg-chart-ref-text`), uno por tema. Aquí solo se dan las
   referencias `var(...)`: valen tal cual en `style`, en `fill`/`stroke` de SVG y
   en variables CSS en línea, y cambian solas con el tema sin volver a pintar.

   Validados con el comprobador de daltonismo contra #1e293b y #ffffff: banda de
   luminosidad, suelo de croma, ΔE bajo protanopía, deuteranopía y tritanopía, y
   contraste ≥ 3:1. Las superficies de Pegatina (#221f2d, #ffffff) caen en la
   misma banda. ⚠ El juego de Worlds sigue SIN validar contra #08080b.

   Dos juegos distintos y no intercambiables:

   - `series` pinta MARCAS (barras, segmentos, celdas, líneas).
   - `text` escribe. Un #3b82f6 da 2,5:1 sobre blanco: vale para una barra, no
     para una etiqueta de 10 px.

   ⚠ Son cadenas `var(--…)`, no hex: no se les puede concatenar un alfa
   (`${c}33`). Para transparencia, `color-mix(in srgb, ${c} 20%, transparent)`.

   El color sigue a la persona, no a su posición: se asigna por id de usuario
   ordenado, así que filtrar o cambiar de ámbito no repinta a nadie. Como el
   criterio validado es el del par adyacente, toda gráfica lleva además leyenda
   y etiquetas directas, que es la codificación secundaria que eso exige.
   ═══════════════════════════════════════════════════════════════════════════ */
const SLOTS = [1, 2, 3, 4, 5, 6];

export const chartPalette = {
  series: SLOTS.map(i => `var(--pg-chart-${i})`),
  text: SLOTS.map(i => `var(--pg-chart-text-${i})`),
  // La media no es una categoría, es la referencia contra la que se lee el resto.
  reference: { mark: 'var(--pg-chart-ref)', text: 'var(--pg-chart-ref-text)' },
};

/**
 * El juego de marcas y de texto que le toca a un tema.
 *
 * Devuelve referencias a variables CSS: el juego que se ve es el del tema que
 * marque `html[data-theme]`, sin importar el `variant` que se pase.
 *
 * @param {'dark'|'light'|'worlds'|string} [variant]
 * @returns {{series: string[], text: string[], reference: string}}
 */
// Quien llama aún pasa el nombre del tema; se ignora: lo resuelve el CSS.
export const paletteFor = () => ({
  series: chartPalette.series,
  text: chartPalette.text,
  reference: chartPalette.reference.text,
});

/**
 * Color preferido de una persona. Se ordena por id, así que dar de alta a alguien
 * nuevo no cambia el color de nadie.
 *
 * OJO: la paleta tiene 6 huecos y puede haber más jugadores. Esto NO garantiza que
 * dos personas tengan colores distintos — para eso está `distinctColorsFor`, que es
 * lo que hay que usar siempre que se pinten varias a la vez. Ampliar la paleta no es
 * la solución: pasando de ocho tonos hay pares que un daltónico ya no separa.
 *
 * @param {number} userId
 * @param {Array<number>} allUserIds - Todos los del ámbito.
 * @param {'dark'|'light'|'worlds'} [variant]
 * @returns {{mark: string, text: string, index: number}}
 */
export const colorForUser = (userId, allUserIds = [], variant = 'dark') => {
  const { series, text } = paletteFor(variant);
  const order = [...new Set(allUserIds)].sort((a, b) => a - b);
  const found = order.indexOf(userId);
  const i = (found < 0 ? 0 : found) % series.length;
  return { index: i, mark: series[i], text: text[i] };
};

/**
 * Colores para un grupo que se pinta a la vez, garantizando que ninguno se repite.
 *
 * Cada uno se queda con su color preferido mientras esté libre; si ya lo ha cogido
 * otro —pasa en cuanto hay más de seis jugadores y los índices dan la vuelta— coge el
 * primer hueco disponible. Así el color sigue siendo estable en el caso normal y
 * nunca hay dos líneas del mismo tono, que es lo que hacía indistinguibles a Samir y
 * a Fabri.
 *
 * @param {Array<number>} userIds - En el orden en que se van a pintar.
 * @param {Array<number>} allUserIds - Todos los del ámbito.
 * @param {'dark'|'light'|'worlds'} [variant]
 * @returns {Object} userId -> {mark, text, index}
 */
export const distinctColorsFor = (userIds, allUserIds = [], variant = 'dark') => {
  const { series, text: texts } = paletteFor(variant);
  const taken = new Set();
  const out = {};

  for (const id of userIds) {
    let i = colorForUser(id, allUserIds, variant).index;
    if (taken.has(i)) {
      const free = series.findIndex((_, k) => !taken.has(k));
      i = free === -1 ? i : free;   // con más de 6 a la vez ya no hay nada que hacer
    }
    taken.add(i);
    out[id] = { index: i, mark: series[i], text: texts[i] };
  }

  return out;
};
