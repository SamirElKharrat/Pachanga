import React from 'react';
import { ROW_LABEL } from './parts';

/**
 * Recorrido de un valor entre el peor y el mejor, con la media marcada.
 *
 * Sirve para comparar competiciones: no solo dónde está la media de cada una, sino
 * cuánto separa a la gente. Una liga con recorrido corto es una liga en la que todos
 * andáis parecido.
 *
 * @param {Object} props
 * @param {Array<{label: string, min: number, avg: number, max: number, note: string}>} props.rows
 * @param {number} props.from - Extremo izquierdo de la escala.
 * @param {number} props.to   - Extremo derecho.
 * @param {Function} [props.format] - Cómo se escribe un valor.
 */
function DotPlot({ rows, from, to, format = (v) => v }) {
    if (!rows || rows.length === 0) return null;
    const span = (to - from) || 1;
    const at = (v) => `${Math.max(0, Math.min(100, ((v - from) / span) * 100))}%`;

    const DOT = 'absolute top-1/2 left-(--x) -translate-1/2 rounded-full shadow-[0_0_0_2px_var(--pg-card)]';

    return (
        <div>
            {rows.map(r => (
                <div className="grid grid-cols-[118px_1fr_auto] items-center gap-3.5 border-0 border-solid border-line py-2.5 [&+&]:border-t max-[700px]:grid-cols-[minmax(0,1fr)_auto] max-[700px]:gap-x-3 max-[700px]:gap-y-1.5" key={r.label}>
                    <span className={ROW_LABEL} title={r.label}>
                        <span>{r.label}</span>
                    </span>
                    <div className="relative h-5.5 before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-line max-[700px]:order-last max-[700px]:col-span-2">
                        <span
                            className="absolute top-1/2 left-(--x) h-1 w-(--w) -translate-y-1/2 rounded-[2px] bg-chart-1/40"
                            style={{ '--x': at(r.min), '--w': `calc(${at(r.max)} - ${at(r.min)})` }}
                        />
                        <span className={`${DOT} size-2.5 bg-ink-soft`} style={{ '--x': at(r.min) }} title={`peor: ${format(r.min)}`} />
                        <span className={`${DOT} size-2.5 bg-ink-soft`} style={{ '--x': at(r.max) }} title={`mejor: ${format(r.max)}`} />
                        <span className={`${DOT} size-3 bg-chart-1`} style={{ '--x': at(r.avg) }} title={`media: ${format(r.avg)}`} />
                    </div>
                    <span className="whitespace-nowrap text-right text-xs tabular-nums text-ink-soft">
                        {format(r.min)} – <b className="font-extrabold text-ink">{format(r.avg)}</b> – {format(r.max)}
                    </span>
                </div>
            ))}
            <div className="mt-2.5 flex justify-between text-[11px] tabular-nums text-ink-soft">
                <span>{format(from)}</span>
                <span>{format((from + to) / 2)}</span>
                <span>{format(to)}</span>
            </div>
        </div>
    );
}

export default DotPlot;
