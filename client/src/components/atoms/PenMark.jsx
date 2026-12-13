import React from 'react';
import './css/prediction.css';

/** Trazos a mano alzada, en una caja de 40×40 que se estira con la casilla. */
const STROKES = {
    circle: ['M23 4.6c8.6.8 14 7.2 13 15.4-1 8.6-8.4 14.8-17.4 14C10.2 33.2 4.2 26.6 5.2 18.4 6 11.2 12.4 5 21.6 5.4c3 .1 5.4 1 7 2.2'],
    cross: [
        'M8.5 7.2C13 12 18.6 18.6 24 24.4c3 3.2 5.6 6.1 8.4 8.6',
        'M31.6 6.4c-3.4 3.2-7.6 8.4-12 13.3-3.6 4-7.2 8.6-11 12.6',
    ],
};

/**
 * Una marca de boli que se dibuja sola al aparecer: el círculo del marcador elegido o
 * la X del lado que pierde. Es solo dibujo: el estado lo dice el radio de la casilla.
 *
 * Va dentro de un contenedor con `position: relative`. Con movimiento reducido sale ya
 * dibujada.
 *
 * @param {Object} props
 * @param {'circle'|'cross'} props.kind
 */
export default function PenMark({ kind }) {
    return (
        <svg className="pg-pen" viewBox="0 0 40 40" preserveAspectRatio="none" aria-hidden="true">
            {STROKES[kind].map(d => <path key={d} d={d} pathLength="1" />)}
        </svg>
    );
}
