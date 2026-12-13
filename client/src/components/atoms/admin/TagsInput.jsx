import React, { useState } from 'react';
import { Input as HInput } from '@headlessui/react';
import { X } from 'lucide-react';
import { cx } from '../../ui';

/**
 * Lista de textos libre: se escribe y se añade con Enter, con coma o al salir del campo.
 * Retroceso con el campo vacío quita el último. Sin repetidos.
 *
 * @param {Object} props
 * @param {Array<string>} [props.value]
 * @param {(v: Array<string>) => void} props.onChange
 * @param {string} [props.placeholder]
 * @param {boolean} [props.invalid]
 */
export default function TagsInput({ value, onChange, placeholder, invalid = false, className }) {
    const tags = Array.isArray(value) ? value : [];
    const [draft, setDraft] = useState('');

    const add = (pieces) => {
        const next = [...new Set([...tags, ...pieces.map(p => p.trim()).filter(Boolean)])];
        if (next.length !== tags.length) onChange(next);
    };
    const commit = () => { if (draft) { add([draft]); setDraft(''); } };

    return (
        <div aria-invalid={invalid || undefined} className={cx('pg-field flex h-auto flex-wrap items-center gap-1.5 py-1', className)}>
            {tags.map(t => (
                <span key={t} className="pg-chip max-w-full gap-1 pr-0.5">
                    <span className="truncate">{t}</span>
                    <button
                        type="button"
                        aria-label={`Quitar ${t}`}
                        onClick={() => onChange(tags.filter(x => x !== t))}
                        className="pg-focus grid size-6 shrink-0 place-items-center rounded-full border-0 bg-transparent p-0 text-ink-soft hover:text-ink pointer-coarse:size-9"
                    >
                        <X size={12} aria-hidden="true" />
                    </button>
                </span>
            ))}
            <HInput
                value={draft}
                invalid={invalid}
                placeholder={tags.length ? undefined : placeholder}
                onChange={(e) => {
                    const text = e.target.value;
                    if (text.includes(',')) { add(text.split(',')); setDraft(''); } else setDraft(text);
                }}
                onKeyDown={(e) => {
                    // Enter añade la opción; nunca envía el formulario desde aquí.
                    if (e.key === 'Enter') { e.preventDefault(); commit(); }
                    else if (e.key === 'Backspace' && !draft && tags.length) onChange(tags.slice(0, -1));
                }}
                onBlur={commit}
                className="h-7 min-w-24 flex-1 border-0 bg-transparent p-0 text-ink outline-none"
            />
        </div>
    );
}
