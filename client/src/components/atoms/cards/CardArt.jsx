import React from 'react';
import { RARITY_LABEL } from '../../../utils/cards';
import { CARD_ART } from './cromos';
import '../css/cards.css';

/** El dibujo de una carta, del ancho de su caja (5:4). */
function CardDrawing({ cardKey }) {
    return <svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: CARD_ART[cardKey] || '' }} />;
}

/** El dibujo en pequeño, para filas y fichas. */
export function CardEmblem({ cardKey }) {
    return <span className="card-emb" aria-hidden="true"><CardDrawing cardKey={cardKey} /></span>;
}

/**
 * Una carta, como un cromo: dibujo arriba, nombre en su etiqueta, lo que hace y la
 * rareza. Con `as="button"` es la que se juega en la mano.
 *
 * @param {Object} props
 * @param {string} props.cardKey
 * @param {string} props.rarity - comun | poco | raro | epico | leg
 * @param {string} props.label
 * @param {React.ReactNode} [props.text] - Lo que pone debajo del nombre.
 * @param {React.ReactNode} [props.tag] - En vez del nombre de la rareza.
 * @param {number} [props.count] - Cuántas hay, si más de una.
 * @param {React.ReactNode} [props.look] - En vez del dibujo de la carta (los premios del cofre).
 * @param {'div'|'button'} [props.as]
 * @param {string} [props.className]
 */
export function CardFace({ cardKey, rarity, label, text, tag, count = 1, look, as = 'div', className = '', ...rest }) {
    const Tag = as;
    return (
        <Tag className={`card-tile cromo-${rarity} ${className}`} {...rest}>
            <span className="card-art">{look || <CardDrawing cardKey={cardKey} />}</span>
            {count > 1 && <span className="card-count">×{count}</span>}
            <b>{label}</b>
            <span className="card-text">{text}</span>
            <span className="card-rar">{tag ?? RARITY_LABEL[rarity]}</span>
        </Tag>
    );
}

/** El filo holográfico de una caja legendaria (la caja, con `relative isolate` y borde). */
export function HoloFrame() {
    return <span className="pg-holo-frame" aria-hidden="true" />;
}
