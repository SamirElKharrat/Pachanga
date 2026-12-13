import React, { useMemo, useState } from 'react';
import {
    Listbox, ListboxButton, ListboxOptions, ListboxOption,
    Combobox, ComboboxInput, ComboboxButton, ComboboxOptions, ComboboxOption,
} from '@headlessui/react';
import { Check, ChevronDown } from 'lucide-react';
import { cx } from './cx';

/**
 * Select — desplegable (Headless UI Listbox; con `searchable`, Combobox con búsqueda).
 *
 * <Select value={liga} onChange={setLiga} options={[{ value: 1, label: 'LEC' }]} placeholder="Liga" aria-label="Liga" />
 * <Select searchable value={id} onChange={setId} options={jugadores} />
 * <Select multiple value={ids} onChange={setIds} options={…} />
 *
 * @param {any} value                 (array si `multiple`)
 * @param {(v: any) => void} onChange recibe el VALOR, no el evento
 * @param {Array<{value:any, label:React.ReactNode, icon?:React.ReactNode, disabled?:boolean, search?:string}>} options
 *        `search`: texto con el que filtrar si `label` no es texto
 * @param {string} [placeholder='Selecciona…']
 * @param {boolean} [searchable]   escribe para filtrar (no compatible con multiple)
 * @param {boolean} [multiple]
 * @param {boolean} [disabled]
 * @param {string} [emptyText='Sin resultados']
 * @param {string} [className]    del botón
 * Para nombre accesible: dentro de <Field label> o con aria-label.
 *
 */
const PANEL = 'pg-card z-[1060] mt-1 w-(--button-width) min-w-40 overflow-y-auto p-1 text-sm shadow-hard-sm outline-none [--anchor-gap:4px] [--anchor-max-height:18rem] empty:invisible';
const OPTION = 'flex cursor-pointer select-none items-center gap-2 rounded-[8px] px-2.5 py-2 text-ink data-focus:bg-raised data-disabled:cursor-not-allowed data-disabled:opacity-50';

const textOf = (o) => (o.search ?? (typeof o.label === 'string' || typeof o.label === 'number' ? String(o.label) : String(o.value))).toLowerCase();

/** Texto que se ve en el campo de búsqueda cuando ya hay algo elegido. */
const labelText = (o) => {
    if (!o) return '';
    if (typeof o.label === 'string' || typeof o.label === 'number') return String(o.label);
    return o.search ?? String(o.value);
};

function OptionRow({ o, selected }) {
    return (
        <>
            {o.icon && <span aria-hidden="true" className="inline-flex shrink-0">{o.icon}</span>}
            <span className="min-w-0 flex-1 truncate">{o.label}</span>
            <Check size={16} aria-hidden="true" className={cx('shrink-0 text-primary-ink', !selected && 'invisible')} />
        </>
    );
}

export default function Select({
    value,
    onChange,
    options = [],
    placeholder = 'Selecciona…',
    searchable = false,
    multiple = false,
    disabled = false,
    emptyText = 'Sin resultados',
    className,
    ...rest
}) {
    const [query, setQuery] = useState('');
    const byValue = useMemo(() => new Map(options.map(o => [o.value, o])), [options]);

    if (searchable && !multiple) {
        const q = query.trim().toLowerCase();
        const filtered = q ? options.filter(o => textOf(o).includes(q)) : options;
        return (
            <Combobox value={value ?? null} onChange={onChange} disabled={disabled} onClose={() => setQuery('')} immediate>
                <div className={cx('pg-field relative flex items-center py-0 pr-1', className)}>
                    <ComboboxInput
                        className="min-w-0 flex-1 self-stretch border-0 bg-transparent p-0 text-ink outline-none"
                        displayValue={(v) => labelText(byValue.get(v))}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={placeholder}
                        {...rest}
                    />
                    <ComboboxButton className="grid size-8 place-items-center border-0 bg-transparent text-ink-soft" aria-label="Abrir opciones">
                        <ChevronDown size={16} aria-hidden="true" />
                    </ComboboxButton>
                </div>
                <ComboboxOptions anchor="bottom start" transition className={cx(PANEL, 'transition duration-100 data-closed:opacity-0')}>
                    {filtered.length === 0
                        ? <div className="px-2.5 py-2 text-ink-soft">{emptyText}</div>
                        : filtered.map(o => (
                            <ComboboxOption key={String(o.value)} value={o.value} disabled={o.disabled} className={OPTION}>
                                {({ selected }) => <OptionRow o={o} selected={selected} />}
                            </ComboboxOption>
                        ))}
                </ComboboxOptions>
            </Combobox>
        );
    }

    const shown = multiple
        ? (Array.isArray(value) && value.length ? value.map(v => byValue.get(v)?.label ?? v) : null)
        : byValue.get(value)?.label;
    const current = !multiple ? byValue.get(value) : null;

    return (
        <Listbox value={value ?? (multiple ? [] : null)} onChange={onChange} disabled={disabled} multiple={multiple}>
            <ListboxButton className={cx('pg-field flex items-center gap-2 text-left', className)} {...rest}>
                {current?.icon && <span aria-hidden="true" className="inline-flex shrink-0">{current.icon}</span>}
                <span className={cx('min-w-0 flex-1 truncate', !shown && 'text-ink-soft')}>
                    {shown ? (multiple ? shown.map((s, i) => <React.Fragment key={i}>{i > 0 && ', '}{s}</React.Fragment>) : shown) : placeholder}
                </span>
                <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-ink-soft" />
            </ListboxButton>
            <ListboxOptions anchor="bottom start" transition className={cx(PANEL, 'transition duration-100 data-closed:opacity-0')}>
                {options.length === 0
                    ? <div className="px-2.5 py-2 text-ink-soft">{emptyText}</div>
                    : options.map(o => (
                        <ListboxOption key={String(o.value)} value={o.value} disabled={o.disabled} className={OPTION}>
                            {({ selected }) => <OptionRow o={o} selected={selected} />}
                        </ListboxOption>
                    ))}
            </ListboxOptions>
        </Listbox>
    );
}
