import React, { useState } from 'react';
import { cx } from '../ui';

/**
 * El escudo de un equipo, entero (los logos no son fotos: no se recortan). Si no hay
 * imagen o falla, sus siglas.
 *
 * Con `decorative` no se lee en voz alta: para cuando el nombre ya va al lado.
 *
 * @param {Object} props
 * @param {Object} props.team - Con `name`, `acronym` y `logo_url`.
 * @param {boolean} [props.decorative]
 * @param {string} [props.className] - El tamaño (`size-…`).
 */
export default function TeamCrest({ team, decorative = false, className = 'size-9' }) {
    const [failedSrc, setFailedSrc] = useState(null);
    const src = team?.logo_url;
    const short = team?.acronym || team?.name?.slice(0, 3).toUpperCase() || '?';

    if (src && failedSrc !== src) {
        return (
            <img
                src={src}
                alt={decorative ? '' : team?.name || ''}
                draggable={false}
                onError={() => setFailedSrc(src)}
                className={cx('pg-crest block shrink-0 object-contain', className)}
            />
        );
    }
    return (
        <span
            aria-hidden={decorative || undefined}
            className={cx('grid shrink-0 place-items-center rounded-[8px] bg-raised text-[11px] font-extrabold leading-none text-ink', className)}
        >
            {short}
        </span>
    );
}
