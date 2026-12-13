import React from 'react';
import { Input as HInput } from '@headlessui/react';
import { Minus, Plus } from 'lucide-react';
import { cx } from './cx';

/**
 * NumberInput — número con botones − / +.
 *
 * <NumberInput value={n} onChange={setN} min={0} max={5} step={1} aria-label="Goles" />
 *
 * @param {number|null} value
 * @param {(n: number|null) => void} onChange   recibe el NÚMERO (null si se vacía), no el evento
 * @param {number} [min] @param {number} [max] @param {number} [step=1]
 * @param {boolean} [disabled]
 */
export default function NumberInput({ value, onChange, min, max, step = 1, disabled = false, className, ...rest }) {
    const clamp = (n) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
    const set = (n) => onChange?.(n === null ? null : clamp(n));
    const cur = typeof value === 'number' ? value : null;
    const btn = 'grid size-8 shrink-0 place-items-center rounded-[8px] border-0 bg-transparent text-ink-soft hover:bg-raised hover:text-ink disabled:opacity-40 pg-focus';
    return (
        <div className={cx('pg-field flex items-center gap-1 px-1 py-0', className)}>
            <button type="button" className={btn} aria-label="Restar" disabled={disabled || (min !== undefined && cur !== null && cur <= min)}
                onClick={() => set((cur ?? min ?? 0) - step)}>
                <Minus size={16} aria-hidden="true" />
            </button>
            <HInput
                type="number"
                inputMode="decimal"
                value={cur ?? ''}
                min={min}
                max={max}
                step={step}
                disabled={disabled}
                onChange={(e) => set(e.target.value === '' ? null : Number(e.target.value))}
                className="w-full min-w-0 flex-1 border-0 bg-transparent text-center font-bold tabular-nums text-ink outline-none"
                {...rest}
            />
            <button type="button" className={btn} aria-label="Sumar" disabled={disabled || (max !== undefined && cur !== null && cur >= max)}
                onClick={() => set((cur ?? min ?? 0) + step)}>
                <Plus size={16} aria-hidden="true" />
            </button>
        </div>
    );
}
