import React from 'react';
import { cx } from '../../ui';

/**
 * Una cifra grande con su etiqueta y un pie.
 *
 * Cuando un número es la respuesta, la respuesta es el número: no hay gráfica que
 * mejore un dato suelto.
 *
 * @param {Object} props
 * @param {string} props.label   - Etiqueta de arriba.
 * @param {string|number} props.value - La cifra.
 * @param {string} [props.unit]  - Sufijo pequeño pegado a la cifra ('%', 'pts'...).
 * @param {React.ReactNode} [props.foot] - Pie explicativo.
 * @param {number} [props.delta] - Diferencia contra una referencia; pinta signo y color.
 * @param {string} [props.deltaLabel] - Qué es esa referencia.
 * @param {boolean} [props.hero] - Destaca la primera de la fila.
 */
function KpiTile({ label, value, unit, foot, delta, deltaLabel, hero = false }) {
    const hasDelta = typeof delta === 'number' && !Number.isNaN(delta);

    return (
        <div
            className={cx(
                'min-w-0 rounded-[12px] border-2 bg-card p-4 max-[520px]:p-3',
                hero ? 'border-edge shadow-hard-sm' : 'border-line',
            )}
        >
            <span className="block text-xs font-semibold text-ink-soft">{label}</span>
            <div className="pg-title mt-1.5 whitespace-nowrap text-[26px] normal-case text-ink max-[520px]:text-[22px]">
                {value}
                {unit && <small className="text-sm text-ink-soft">&thinsp;{unit}</small>}
            </div>
            {(foot || hasDelta) && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1 text-xs text-ink-soft">
                    {hasDelta && (
                        <span className={cx('font-bold tabular-nums', delta >= 0 ? 'text-success' : 'text-danger')}>
                            {delta >= 0 ? '+' : '−'}{Math.abs(delta)}
                        </span>
                    )}
                    {hasDelta && deltaLabel ? <span>{deltaLabel}</span> : null}
                    {/* En un solo hijo: suelto en el flex, cada trozo de texto sería una pieza. */}
                    {foot && <span>{foot}</span>}
                </div>
            )}
        </div>
    );
}

export default KpiTile;
