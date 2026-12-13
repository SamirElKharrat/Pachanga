import React from 'react';
import { Field as HField, Label, Description } from '@headlessui/react';
import { cx } from './cx';

/**
 * Field — etiqueta + control + ayuda/error, enlazados solos (Headless UI Field).
 * Funciona con Input, TextArea, NumberInput, DateInput, Select, Switch, Checkbox del kit.
 *
 * <Field label="Nombre de usuario" help="Como te verán los demás" error={errores.nombre}>
 *   <Input value={v} onChange={e => setV(e.target.value)} />
 * </Field>
 *
 * @param {React.ReactNode} label
 * @param {React.ReactNode} [help]
 * @param {React.ReactNode} [error]   en rojo, y marca el control como inválido (aria-invalid lo pones en el control)
 * @param {boolean} [required]        añade «*» visual
 * @param {boolean} [disabled]
 */
export default function Field({ label, help, error, required = false, disabled = false, className, children }) {
    return (
        <HField disabled={disabled} className={cx('flex flex-col gap-1.5', className)}>
            {label && (
                <Label className="text-xs font-bold text-ink-soft">
                    {label}{required && <span aria-hidden="true" className="text-danger"> *</span>}
                </Label>
            )}
            {children}
            {error
                ? <Description className="m-0 text-xs font-semibold text-danger" role="alert">{error}</Description>
                : help && <Description className="m-0 text-xs text-ink-soft">{help}</Description>}
        </HField>
    );
}
