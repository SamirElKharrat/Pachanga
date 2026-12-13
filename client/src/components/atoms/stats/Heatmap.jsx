import React from 'react';
import { cx } from '../../ui';

/** Cinco pasos de un solo tono; `na` es «no había partidos». */
const TONE = {
    na: 'shadow-[inset_0_0_0_1px_var(--pg-line)]',
    0: 'bg-raised',
    1: 'bg-chart-1/30',
    2: 'bg-chart-1/50',
    3: 'bg-chart-1/75',
    4: 'bg-chart-1',
};
const CELL = 'block aspect-square min-h-[15px] rounded-[3px]';

/** Muestra de la leyenda. */
const Key = ({ v }) => <i aria-hidden="true" className={cx('block size-[13px] rounded-[3px]', TONE[v])} />;

/**
 * Mapa de aciertos por competición y jornada.
 *
 * Distingue tres estados y no dos, que es el error clásico de estos mapas:
 * «no había partidos» (hueco con contorno) no es lo mismo que «jugó y no acertó
 * ninguno» (celda gris).
 *
 * La escala es de un solo tono, de claro a oscuro, porque lo que codifica es una
 * magnitud. Un arcoíris aquí no significaría nada.
 *
 * @param {Object} props
 * @param {Array<{leagueId: number, name: string, weeks: Array}>} props.rows - Salida de /stats/player.
 * @param {string} [props.metric='exactScores'] - Qué campo pinta la intensidad.
 * @param {string} [props.metricName='aciertos']
 */
function Heatmap({ rows, metric = 'exactScores', metricName = 'aciertos' }) {
    if (!rows || rows.length === 0) return null;

    // Todas las jornadas que aparecen en cualquier competición, para que la rejilla
    // quede alineada aunque unas duren más que otras.
    const weeks = [...new Set(rows.flatMap(r => r.weeks.map(w => w.week)))].sort((a, b) => a - b);
    const top = Math.max(1, ...rows.flatMap(r => r.weeks.map(w => w[metric] || 0)));

    // Cinco pasos: 0 y cuatro intensidades. Más de eso y los tonos contiguos se
    // confunden entre sí.
    const step = (value) => (value <= 0 ? 0 : Math.min(4, Math.ceil((value / top) * 4)));

    return (
        <div>
            <div
                className="grid grid-cols-(--cols) items-center gap-[3px]"
                style={{ '--cols': `72px repeat(${weeks.length}, minmax(0, 1fr))` }}
            >
                <span />
                {weeks.map(w => <span key={`h${w}`} className="text-center text-[11px] tabular-nums text-ink-soft">{w}</span>)}

                {rows.map(row => (
                    <React.Fragment key={row.leagueId}>
                        <span className="truncate text-[11px] font-semibold text-ink" title={row.name}>{row.name}</span>
                        {weeks.map(w => {
                            const cell = row.weeks.find(x => x.week === w);
                            if (!cell || cell.matchesAvailable === 0) {
                                return <i key={`${row.leagueId}-${w}`} className={cx(CELL, TONE.na)} title={`${row.name} · J${w} — sin partidos`} />;
                            }
                            const value = cell[metric] || 0;
                            return (
                                <i
                                    key={`${row.leagueId}-${w}`}
                                    className={cx(CELL, TONE[step(value)])}
                                    title={
                                        `${row.name} · J${w} — ${value} ${metricName} ` +
                                        `de ${cell.predictions} predicciones sobre ${cell.matchesAvailable} partidos`
                                    }
                                />
                            );
                        })}
                    </React.Fragment>
                ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-soft">
                <span>0</span>
                {[0, 1, 2, 3, 4].map(v => <Key key={v} v={v} />)}
                <span>{top}</span>
                <span className="ml-3 inline-flex items-center gap-1.5">
                    <Key v="na" /> sin partidos
                </span>
            </div>
        </div>
    );
}

export default Heatmap;
