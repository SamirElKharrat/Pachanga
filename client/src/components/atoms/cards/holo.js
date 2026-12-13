/**
 * Lo legendario y su lámina holográfica (estilos en css/cards.css).
 */

/**
 * Si algo de la tienda es legendario. Las cartas traen su rareza; los cosméticos no,
 * así que se aplica la regla con la que los reparte el cofre (server/utils/chests.js,
 * grupo `animated`): marcos y colores de 50 o más, que son los animados.
 */
export const isLegendary = (item) => (item.kind === 'card'
    ? item.rarity === 'leg'
    : (item.kind === 'frame' || item.kind === 'color') && (item.basePrice ?? item.price) >= 50);

/** Para una carta legendaria: el brillo sigue al ratón y la carta se inclina hacia él. */
export const holoPointer = {
    'data-tilt': '',
    onPointerMove: (e) => {
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', `${x * 100}%`);
        el.style.setProperty('--my', `${y * 100}%`);
        el.style.setProperty('--ry', `${(x - 0.5) * 18}deg`);
        el.style.setProperty('--rx', `${(0.5 - y) * 18}deg`);
    },
    onPointerLeave: (e) => ['--mx', '--my', '--ry', '--rx'].forEach(p => e.currentTarget.style.removeProperty(p)),
};
