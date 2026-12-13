import React from 'react';
import { ROW_LABEL } from './parts';

/**
 * Una barra apilada con el origen de los puntos de alguien.
 *
 * Se normaliza al 100 % de cada jugador y el total va aparte, a la derecha: la
 * pregunta aquí es en qué proporción puntúa cada uno, no cuánto, que eso ya lo
 * responde la tabla.
 *
 * Los segmentos se separan con 2 px de hueco en vez de con un borde, que engorda las
 * marcas pequeñas hasta hacerlas mentir.
 *
 * @param {Object} props
 * @param {React.ReactNode} props.label
 * @param {Array<{key: string, value: number, color: string, name: string}>} props.parts
 * @param {number|string} props.total - Lo que se enseña a la derecha.
 */
function StackedPointsBar({ label, parts, total }) {
    const sum = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
    if (sum <= 0) return null;

    return (
        <div className="grid grid-cols-[128px_1fr_52px] items-center gap-3 border-0 border-solid border-line py-1.5 [&+&]:border-t max-[900px]:grid-cols-[96px_1fr_46px]">
            <div className={ROW_LABEL}>{label}</div>
            <div className="flex h-5.5 gap-0.5 overflow-hidden rounded-[6px]">
                {parts.filter(p => p.value > 0).map(p => (
                    <i
                        key={p.key}
                        className="block h-full w-(--w) min-w-0.5 shrink bg-(--c)"
                        style={{ '--w': `${(p.value / sum) * 100}%`, '--c': p.color }}
                        title={`${p.name}: ${p.value} pts`}
                    />
                ))}
            </div>
            <div className="text-right text-[13px] font-extrabold tabular-nums text-ink">{total}</div>
        </div>
    );
}

export default StackedPointsBar;
