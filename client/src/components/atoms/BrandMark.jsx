import React from 'react';
import { useTheme } from '../../context/ThemeContext';
import { cx } from '../ui';

/** Cómo se lee el escudo de cada evento. */
const EVENT_NAMES = {
    worlds: 'Campeonato Mundial',
    'first-stand': 'First Stand',
    msi: 'Mid-Season Invitational',
};

/**
 * La marca de la web, en un solo sitio.
 *
 * Durante un evento es su escudo (Worlds, First Stand o MSI); el resto del año, el logo
 * de La Pachanga de siempre. El logo no cambia con Pegatina.
 *
 * El escudo NO se sirve como imagen: es una silueta negra con transparencia, así
 * que se usa de máscara sobre su tinta (`.event-crest`, en
 * styles/events.css). El logo de La Pachanga es blanco: en el tema claro se
 * invierte (`light:invert`) para que se vea sobre papel.
 *
 * No tienen la misma forma —el de La Pachanga es apaisado, los escudos son cuadrados y el
 * del MSI es un rótulo—, así que cada uno lleva su medida.
 *
 * Con `onClick` la marca es un botón (enfocable, con su nombre); sin él, una imagen.
 *
 * @param {Object} props
 * @param {number} props.logoWidth  - Ancho del logo de La Pachanga.
 * @param {number} props.crestSize  - Lado del escudo del evento.
 * @param {boolean} [props.wordmark] - Añade «La Pachanga» bajo el escudo.
 * @param {Function} [props.onClick]
 * @param {string} [props.className]
 * @param {Object} [props.style]
 */
export default function BrandMark({ logoWidth = 120, crestSize = 54, wordmark = false, onClick, className, style }) {
    const { event } = useTheme();

    const mark = event ? (
        <span className="inline-flex flex-col items-center">
            <span
                className="event-crest block shrink-0"
                role="img"
                aria-label={EVENT_NAMES[event]}
                style={event === 'msi'
                    ? { width: crestSize * 2.7, height: crestSize * 0.45 }
                    : { width: crestSize, height: crestSize }}
            />
            {wordmark && <span className="event-wordmark">La Pachanga</span>}
        </span>
    ) : (
        <img
            src="/pachanga_logo_blanco.webp"
            alt="La Pachanga"
            className="pachanga-logo-img block h-auto light:invert"
            style={{ width: logoWidth }}
        />
    );

    if (!onClick) return <span className={cx('inline-flex', className)} style={style}>{mark}</span>;
    return (
        <button
            type="button"
            onClick={onClick}
            className={cx('pg-focus inline-flex cursor-pointer rounded-[10px] border-0 bg-transparent p-1', className)}
            style={style}
        >
            {mark}
        </button>
    );
}
