import React from 'react';
import { cx } from '../../ui';

/**
 * Una métrica de dos jugadores, enfrentada.
 *
 * Con valores tan pegados como suelen estar (68,5 frente a 67,1) la longitud de las
 * barras no dice nada, así que quien gana se marca con un triángulo y la barra del
 * otro se atenúa. Los números exactos van a los lados: son ellos los que llevan la
 * magnitud.
 *
 * @param {Object} props
 * @param {string} props.label
 * @param {number} props.a
 * @param {number} props.b
 * @param {string} props.colorA
 * @param {string} props.colorB
 * @param {Function} [props.format]
 * @param {boolean} [props.lowerIsBetter]
 */
function CompareRow({ label, a, b, colorA, colorB, format = (v) => v, lowerIsBetter = false }) {
    const top = Math.max(Math.abs(a), Math.abs(b)) || 1;
    const aWins = lowerIsBetter ? a < b : a > b;
    const bWins = lowerIsBetter ? b < a : b > a;

    const NUM = 'whitespace-nowrap text-[13.5px] font-extrabold tabular-nums text-ink';

    return (
        <div className="grid grid-cols-[62px_1fr_116px_1fr_62px] items-center gap-2 border-0 border-solid border-line py-2.5 [&+&]:border-t max-[900px]:grid-cols-[auto_minmax(0,1fr)_88px_minmax(0,1fr)_auto] max-[900px]:gap-1.5">
            <span className={cx(NUM, 'text-right')}>{format(a)}</span>
            <Bar share={Math.abs(a) / top} color={colorA} wins={aWins} right />
            <span className="text-center text-[11px] font-bold uppercase tracking-[0.04em] text-ink-soft">{label}</span>
            <Bar share={Math.abs(b) / top} color={colorB} wins={bWins} />
            <span className={NUM}>{format(b)}</span>
        </div>
    );
}

/** Media barra; `right` la hace crecer desde el centro hacia la izquierda. */
const Bar = ({ share, color, wins, right = false }) => (
    <div className={cx('flex h-2.5 rounded-[5px] bg-raised', right && 'justify-end')}>
        {/* Con valores tan pegados la longitud no dice nada: se marca quien gana. */}
        <i
            className={cx('relative block h-full w-(--w) rounded-[5px] bg-(--c)', !wins && 'opacity-40')}
            style={{ '--w': `${share * 100}%`, '--c': color }}
        >
            {wins && (
                <span aria-hidden="true" className="absolute -top-3 left-1/2 -translate-x-1/2 text-[8px] not-italic leading-none text-ink">▲</span>
            )}
        </i>
    </div>
);

export default CompareRow;
