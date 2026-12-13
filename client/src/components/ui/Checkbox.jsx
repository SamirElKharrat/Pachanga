import React from 'react';
import { Checkbox as HCheckbox, Field, Label } from '@headlessui/react';
import { Check, Minus } from 'lucide-react';
import { cx } from './cx';

/**
 * Checkbox — casilla con su texto (Headless UI Checkbox).
 *
 * <Checkbox checked={recordar} onChange={setRecordar}>Mantener sesión iniciada</Checkbox>
 *
 * @param {boolean} checked
 * @param {(v: boolean) => void} onChange   recibe el booleano (antd daba el evento: e.target.checked)
 * @param {boolean} [indeterminate]
 * @param {boolean} [disabled]
 * @param {React.ReactNode} [children]      texto de la casilla (si falta, usa aria-label)
 */
export default function Checkbox({ checked, onChange, indeterminate = false, disabled = false, className, children, ...rest }) {
    const box = (
        <HCheckbox
            checked={!!checked}
            indeterminate={indeterminate}
            onChange={onChange}
            disabled={disabled}
            className={cx(
                'pg-focus group grid size-5 shrink-0 cursor-pointer place-items-center rounded-[6px] border-2 border-line bg-field text-on-accent',
                'data-checked:border-edge data-checked:bg-accent data-indeterminate:border-edge data-indeterminate:bg-accent',
                'data-disabled:cursor-not-allowed data-disabled:opacity-50',
            )}
            {...(children ? {} : rest)}
        >
            <Check size={14} strokeWidth={3} aria-hidden="true" className="hidden group-data-checked:block group-data-indeterminate:hidden" />
            <Minus size={14} strokeWidth={3} aria-hidden="true" className="hidden group-data-indeterminate:block" />
        </HCheckbox>
    );
    if (!children) return box;
    return (
        <Field disabled={disabled} className={cx('inline-flex min-h-10 items-center gap-2.5', className)} {...rest}>
            {box}
            <Label className="cursor-pointer text-sm text-ink data-disabled:cursor-not-allowed data-disabled:opacity-60">{children}</Label>
        </Field>
    );
}
