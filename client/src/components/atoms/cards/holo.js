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
