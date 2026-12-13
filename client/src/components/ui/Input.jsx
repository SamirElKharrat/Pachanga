import React, { useState } from 'react';
import { Input as HInput, Textarea as HTextarea } from '@headlessui/react';
import { cx } from './cx';

/**
 * Input / TextArea — campos de texto Pegatina (Headless UI: se enlazan solos con <Field>).
 *
 * <Input value={v} onChange={e => setV(e.target.value)} placeholder="Ej: Faker123" />
 * <Input prefix={<Search size={16} />} suffix="€" invalid />
 * <TextArea rows={4} maxLength={280} showCount value={t} onChange={e => setT(e.target.value)} />
 *
 * Input: todas las props del <input> nativo + prefix, suffix, invalid.
 * TextArea: props del <textarea> + showCount (necesita maxLength), invalid.
 * onChange recibe el evento nativo, como en antd.
 */
export function Input({ prefix, suffix, invalid = false, className, ...rest }) {
    if (!prefix && !suffix) {
        return <HInput invalid={invalid} aria-invalid={invalid || undefined} className={cx('pg-field', className)} {...rest} />;
    }
    return (
        <div className={cx('pg-field flex items-center gap-2 py-0', className)} aria-invalid={invalid || undefined}>
            {prefix && <span aria-hidden="true" className="inline-flex shrink-0 text-ink-soft">{prefix}</span>}
            <HInput
                invalid={invalid}
                aria-invalid={invalid || undefined}
                className="min-w-0 flex-1 self-stretch border-0 bg-transparent p-0 text-ink outline-none"
                {...rest}
            />
            {suffix && <span className="inline-flex shrink-0 text-ink-soft">{suffix}</span>}
        </div>
    );
}

export function TextArea({ showCount = false, maxLength, invalid = false, rows = 3, className, value, defaultValue, onChange, ...rest }) {
    const [len, setLen] = useState(() => String(value ?? defaultValue ?? '').length);
    const count = value !== undefined ? String(value ?? '').length : len;
    return (
        <div className={cx('flex flex-col gap-1', className)}>
            <HTextarea
                rows={rows}
                maxLength={maxLength}
                invalid={invalid}
                aria-invalid={invalid || undefined}
                value={value}
                defaultValue={defaultValue}
                onChange={(e) => { setLen(e.target.value.length); onChange?.(e); }}
                className="pg-field resize-y"
                {...rest}
            />
            {showCount && (
                <span className="self-end text-xs tabular-nums text-ink-soft" aria-live="polite">
                    {count}{maxLength ? ` / ${maxLength}` : ''}
                </span>
            )}
        </div>
    );
}

export default Input;
