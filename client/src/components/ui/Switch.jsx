import React from 'react';
import { Switch as HSwitch } from '@headlessui/react';
import { cx } from './cx';

/**
 * Switch — interruptor (Headless UI Switch, role="switch").
 *
 * <Switch checked={gifs} onChange={toggleGifs} aria-label="Habilitar gifs" />
 * <Field label="Modo Worlds"><Switch checked={on} onChange={setOn} /></Field>
 *
 * @param {boolean} checked
 * @param {(v: boolean) => void} onChange   recibe el booleano
 * @param {boolean} [disabled]
 * @param {'sm'|'md'} [size='md']
 * Nombre accesible: aria-label o dentro de <Field label>.
 */
export default function Switch({ checked, onChange, disabled = false, size = 'md', className, ...rest }) {
    const md = size === 'md';
    return (
        <HSwitch
            checked={!!checked}
            onChange={onChange}
            disabled={disabled}
            className={cx(
                'pg-focus group relative inline-flex shrink-0 cursor-pointer items-center rounded-full border-2 border-line bg-field p-0 transition-colors',
                md ? 'h-[26px] w-[46px]' : 'h-5 w-9',
                'data-checked:border-edge data-checked:bg-accent data-disabled:cursor-not-allowed data-disabled:opacity-50',
                className,
            )}
            {...rest}
        >
            <span
                aria-hidden="true"
                className={cx(
                    'pointer-events-none block rounded-full bg-ink-soft transition-transform motion-reduce:transition-none',
                    md ? 'size-[18px] translate-x-[2px] group-data-checked:translate-x-[22px]' : 'size-3 translate-x-[2px] group-data-checked:translate-x-[18px]',
                    'group-data-checked:bg-on-accent',
                )}
            />
        </HSwitch>
    );
}
