import React from 'react';
import { cx } from './cx';

/**
 * Progress — barra (o anillo) de progreso.
 *
 * <Progress value={62} label="Temporada" showValue />
 * <Progress value={100} tone="pleno" />      <Progress type="circle" value={40} size={64} />
 *
 * @param {number} value           0–100
 * @param {'accent'|'primary'|'pleno'|'acierto'|'fallo'|'success'|'warning'|'danger'|'info'} [tone='accent']
 * @param {string} [label]         nombre accesible (y texto visible encima si showValue)
 * @param {boolean} [showValue]    enseña el %
 * @param {'line'|'circle'} [type='line']
 * @param {number} [size=72]       lado del anillo en px
 * @param {(v:number) => React.ReactNode} [format]
 */
const FILL = {
    accent: 'bg-accent', primary: 'bg-primary', pleno: 'bg-pleno', acierto: 'bg-acierto', fallo: 'bg-fallo',
    success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', info: 'bg-info',
};
const STROKE = {
    accent: 'stroke-accent', primary: 'stroke-primary', pleno: 'stroke-pleno', acierto: 'stroke-acierto', fallo: 'stroke-fallo',
    success: 'stroke-success', warning: 'stroke-warning', danger: 'stroke-danger', info: 'stroke-info',
};

export default function Progress({ value = 0, tone = 'accent', label, showValue = false, type = 'line', size = 72, format, className }) {
    const v = Math.max(0, Math.min(100, Number(value) || 0));
    const text = format ? format(v) : `${Math.round(v)}%`;
    const aria = { role: 'progressbar', 'aria-valuenow': Math.round(v), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': label };

    if (type === 'circle') {
        const r = 42, c = 2 * Math.PI * r;
        return (
            <div {...aria} className={cx('relative inline-grid place-items-center', className)} style={{ width: size, height: size }}>
                <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
                    <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" className="stroke-raised" />
                    <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" strokeLinecap="round"
                        strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} className={STROKE[tone]} />
                </svg>
                <span className="absolute text-sm font-extrabold tabular-nums text-ink">{text}</span>
            </div>
        );
    }
    return (
        <div className={cx('flex flex-col gap-1', className)}>
            {(showValue && label) && (
                <div className="flex justify-between text-xs font-semibold text-ink-soft">
                    <span>{label}</span><span className="tabular-nums">{text}</span>
                </div>
            )}
            <div {...aria} className="flex items-center gap-2">
                <div className="h-3.5 flex-1 overflow-hidden rounded-full border-2 border-line bg-field">
                    <div className={cx('h-full rounded-full transition-[width] motion-reduce:transition-none', FILL[tone])} style={{ width: `${v}%` }} />
                </div>
                {(showValue && !label) && <span className="text-xs font-bold tabular-nums text-ink-soft">{text}</span>}
            </div>
        </div>
    );
}
