/**
 * Qué tema toca. Función pura, sin React y sin `window`, para que la regla de
 * precedencia se pueda leer de un vistazo y probar sin montar la aplicación.
 *
 * Precedencia, de más fuerte a más débil:
 *
 *   1. vista previa  un admin está probando un evento desde Opciones
 *   2. Worlds        hay mundial en curso y no lo ha apagado
 *   3. su preferencia claro / oscuro / sistema, como siempre
 *
 * Worlds va por encima de la preferencia y no al revés a propósito: es un tema
 * de temporada que debe aparecer solo, sin que nadie tenga que ir a Opciones.
 * Por eso mismo `worldsOptOut` existe — para poder salirse.
 *
 * Worlds es su propio tema, siempre oscuro. First Stand y MSI no: tienen versión clara
 * y oscura, así que siguen la preferencia y solo añaden su `data-event` (events.css).
 *
 * El resultado va tal cual a `<html data-theme>`, que es de lo que cuelgan los
 * bloques de variables de styles/pegatina.css. El script en línea de
 * index.html repite esta regla para pintar bien antes de que cargue React:
 * si se cambia aquí, se cambia allí.
 *
 * @param {Object}  s
 * @param {boolean} s.hayWorlds        el servidor dice que el mundial está vivo
 * @param {boolean} s.worldsOptOut     el usuario lo ha apagado en Opciones
 * @param {'worlds'|'first-stand'|'msi'|null} s.vistaPrevia  el evento que prueba un admin
 * @param {'system'|'light'|'dark'} s.themePreference
 * @param {boolean} s.prefiereOscuro   lo que dice el sistema operativo
 * @returns {'worlds'|'light'|'dark'}
 */
/** Los eventos con tema propio. */
export const EVENTS = ['worlds', 'first-stand', 'msi'];

/** Los temas que existen. Cada uno tiene su bloque `[data-theme="…"]` en pegatina.css. */
export const THEMES = ['dark', 'light', 'worlds'];

export function resolveTheme({
    hayWorlds = false,
    worldsOptOut = false,
    vistaPrevia = null,
    themePreference = 'system',
    prefiereOscuro = true,
} = {}) {
    if (vistaPrevia ? vistaPrevia === 'worlds' : hayWorlds && !worldsOptOut) return 'worlds';
    if (themePreference === 'light') return 'light';
    if (themePreference === 'dark') return 'dark';
    return prefiereOscuro ? 'dark' : 'light';
}
