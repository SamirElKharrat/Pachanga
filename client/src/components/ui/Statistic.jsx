import React from 'react';
import { cx } from './cx';

/**
 * Statistic — cifra destacada con su rótulo.
 *
 * <Statistic title="Puntos" value={128} />
 * <Statistic title="Acierto" value={0.6234} precision={1} format={v => `${(v * 100).toFixed(1)} %`} />
 *
 * @param {React.ReactNode} title
 * @param {number|string} value
 * @param {number} [precision]          decimales (solo si value es número)
 * @param {React.ReactNode} [prefix] @param {React.ReactNode} [suffix]
 * @param {(v) => React.ReactNode} [format]
 * @param {'ink'|'primary'|'pleno'|'fallo'|'accent'} [tone='ink']
 */
const TONE = { ink: 'text-ink', primary: 'text-primary-ink', pleno: 'text-pleno', fallo: 'text-fallo', accent: 'text-accent' };

export default function Statistic({ title, value, precision, prefix, suffix, format, tone = 'ink', className }) {
    const shown = format ? format(value)
        : (typeof value === 'number' && precision !== undefined
            ? value.toLocaleString('es-ES', { minimumFractionDigits: precision, maximumFractionDigits: precision })
            : (typeof value === 'number' ? value.toLocaleString('es-ES') : value));
    return (
        <div className={cx('flex flex-col gap-0.5', className)}>
            <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">{title}</span>
            <span className={cx('pg-title flex items-baseline gap-1 text-2xl tabular-nums', TONE[tone])}>
                {prefix && <span className="text-lg">{prefix}</span>}
                {shown}
                {suffix && <span className="font-body text-sm font-semibold text-ink-soft">{suffix}</span>}
            </span>
        </div>
    );
}
