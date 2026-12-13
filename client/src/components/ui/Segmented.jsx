import React from 'react';
import { RadioGroup, Radio } from '@headlessui/react';
import { cx } from './cx';

/**
 * Segmented — selector de pocas opciones en línea (radiogroup accesible).
 *
 * <Segmented aria-label="Ámbito" value={ambito} onChange={setAmbito}
 *            options={['Liga', 'Año']} />
 * <Segmented options={[{ value: 'dark', label: 'Oscuro', icon: <Moon size={16} /> }]} … block />
 *
 * @param {Array<string|{value:any, label:React.ReactNode, icon?:React.ReactNode, disabled?:boolean}>} options
 * @param {any} value
 * @param {(v:any) => void} onChange
 * @param {'sm'|'md'} [size='md']
 * @param {boolean} [block]       ocupa todo el ancho, opciones a partes iguales
 * @param {boolean} [disabled]
 */
export default function Segmented({ options = [], value, onChange, size = 'md', block = false, disabled = false, className, ...rest }) {
    const opts = options.map(o => (typeof o === 'object' && o !== null ? o : { value: o, label: String(o) }));
    return (
        <RadioGroup
            value={value ?? null}
            onChange={onChange}
            disabled={disabled}
            className={cx(
                'inline-flex flex-wrap gap-1 rounded-[12px] border-2 border-line bg-field p-[3px]',
                block && 'flex w-full',
                disabled && 'opacity-55',
                className,
            )}
            {...rest}
        >
            {opts.map(o => (
                <Radio
                    key={String(o.value)}
                    value={o.value}
                    disabled={o.disabled}
                    className={cx(
                        'pg-focus inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[9px] px-3 font-semibold text-ink-soft transition-colors',
                        size === 'sm' ? 'min-h-7 text-xs' : 'min-h-9 text-sm',
                        block && 'flex-1',
                        'hover:text-ink data-checked:bg-accent data-checked:font-bold data-checked:text-on-accent',
                        'data-disabled:cursor-not-allowed data-disabled:opacity-50',
                    )}
                >
                    {o.icon && <span aria-hidden="true" className="inline-flex">{o.icon}</span>}
                    {o.label}
                </Radio>
            ))}
        </RadioGroup>
    );
}
