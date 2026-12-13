import React from 'react';
import { cx } from '../../ui';
import { ROW_LABEL } from './parts';

/**
 * Una barra horizontal con una marca vertical de referencia.
 *
 * La marca es lo que hace que la barra sirva: convierte cada fila en un «por encima
 * o por debajo de la media» sin obligar a comparar unas con otras. Sin ella, ocho
 * barras entre el 59 % y el 72 % se parecen todas.
 *
 * @param {Object} props
 * @param {React.ReactNode} props.label - Nombre de la fila (avatar + texto, o texto).
 * @param {number} props.value    - Valor a pintar.
 * @param {number} [props.max=1]  - Valor que llena la barra entera.
 * @param {number} [props.marker] - Dónde va la marca de referencia, en la misma escala.
 * @param {string} [props.display] - Texto de la derecha; si falta, se formatea el valor.
 * @param {string} [props.color]  - Color de la barra.
 * @param {string} [props.title]  - Tooltip nativo.
 * @param {string} [props.variant] - Modificador de la fila; 'con-puesto' ensancha la
 *   columna del valor para que quepa la chapita del puesto sin partirse en dos líneas.
 */
function BulletBar({ label, value, max = 1, marker, display, color, title, variant }) {
    const pct = (n) => `${Math.max(0, Math.min(100, (n / max) * 100))}%`;
    const hasMarker = typeof marker === 'number' && !Number.isNaN(marker);

    return (
        <div
            className={cx(
                'grid items-center gap-3 border-0 border-solid border-line py-2 [&+&]:border-t max-[520px]:gap-2',
                variant === 'con-puesto'
                    ? 'grid-cols-[104px_1fr_96px] max-[520px]:grid-cols-[84px_1fr_92px]'
                    : 'grid-cols-[104px_1fr_62px] max-[520px]:grid-cols-[88px_1fr_58px]',
            )}
        >
            <div className={ROW_LABEL}>{label}</div>
            <div className="relative h-5 rounded-[6px] bg-raised" title={title}>
                <span
                    className="absolute inset-y-0 left-0 w-(--w) rounded-[6px] bg-(--c)"
                    style={{ '--w': pct(value), '--c': color || 'var(--pg-chart-1)' }}
                />
                {hasMarker && (
                    <span
                        className="absolute -inset-y-[3px] left-(--x) w-[3px] rounded-[1px] bg-ink"
                        style={{ '--x': pct(marker) }}
                    />
                )}
            </div>
            <div className="flex items-center justify-end gap-1.5 whitespace-nowrap text-right text-[13px] font-extrabold tabular-nums text-ink">
                {display ?? value}
            </div>
        </div>
    );
}

export default BulletBar;
