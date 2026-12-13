import React from 'react';
import { RadioGroup as HRadioGroup, Radio, Field, Label, Description } from '@headlessui/react';
import { cx } from './cx';

/**
 * RadioGroup — elegir una opción de una lista (Headless UI RadioGroup).
 * Para pocas opciones en línea, mejor <Segmented>.
 *
 * <RadioGroup aria-label="Fase" value={fase} onChange={setFase}
 *   options={[{ value: 'regular', label: 'Fase regular', description: '…' }]} />
 *
 * @param {Array<{value:any, label:React.ReactNode, description?:React.ReactNode, disabled?:boolean}>} options
 * @param {any} value
 * @param {(v:any) => void} onChange   recibe el valor (antd daba el evento: e.target.value)
 * @param {'list'|'cards'} [variant='list']  cards: cada opción es una tarjeta seleccionable
 * @param {boolean} [disabled]
 */
export default function RadioGroup({ options = [], value, onChange, variant = 'list', disabled = false, className, ...rest }) {
    const cards = variant === 'cards';
    return (
        <HRadioGroup value={value ?? null} onChange={onChange} disabled={disabled} className={cx('flex flex-col gap-2', className)} {...rest}>
            {options.map(o => (
                <Field key={String(o.value)} disabled={o.disabled} className={cx(
                    'flex items-start gap-3',
                    cards && 'rounded-[12px] border-2 border-line bg-field p-3 has-data-checked:border-edge has-data-checked:shadow-hard-sm-alt',
                )}>
                    <Radio
                        value={o.value}
                        className="pg-focus group mt-0.5 grid size-5 shrink-0 cursor-pointer place-items-center rounded-full border-2 border-line bg-field data-checked:border-edge data-checked:bg-accent data-disabled:opacity-50"
                    >
                        <span className="invisible size-2 rounded-full bg-on-accent group-data-checked:visible" />
                    </Radio>
                    <div className="min-w-0">
                        <Label className="cursor-pointer text-sm font-semibold text-ink data-disabled:opacity-60">{o.label}</Label>
                        {o.description && <Description className="m-0 text-xs text-ink-soft">{o.description}</Description>}
                    </div>
                </Field>
            ))}
        </HRadioGroup>
    );
}
