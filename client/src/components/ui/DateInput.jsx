import React from 'react';
import { Input as HInput } from '@headlessui/react';
import { cx } from './cx';

/**
 * DateInput — fecha u hora con el selector nativo del navegador (accesible y táctil gratis).
 *
 * <DateInput value={fecha} onChange={setFecha} />                         ← 'YYYY-MM-DD'
 * <DateInput type="datetime-local" value={inicio} onChange={setInicio} />  ← 'YYYY-MM-DDTHH:mm'
 *
 * @param {'date'|'datetime-local'|'time'|'month'} [type='date']
 * @param {string} value                 cadena en el formato del tipo (vacía = sin fecha)
 * @param {(v: string) => void} onChange recibe la cadena, no el evento
 * @param {string} [min] @param {string} [max]
 */
export default function DateInput({ type = 'date', value, onChange, className, ...rest }) {
    return (
        <HInput
            type={type}
            value={value ?? ''}
            onChange={(e) => onChange?.(e.target.value)}
            className={cx('pg-field', className)}
            {...rest}
        />
    );
}
