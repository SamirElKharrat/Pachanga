import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Table, cx } from '../../ui';

const FRIENDLY_DATE = /^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2})$/;

const isBlank = (v) => v === null || v === undefined || v === '' || (typeof v === 'object' && !Array.isArray(v));

/** Un texto o número que ordena bien: las fechas «DD-MM-YYYY HH:mm» se dan la vuelta. */
const sortable = (v) => {
    if (typeof v === 'number') return v;
    if (Array.isArray(v)) return v.map(x => x?.name ?? x?.label ?? x).join(', ');
    const s = String(v);
    const d = s.match(FRIENDLY_DATE);
    return d ? `${d[3]}${d[2]}${d[1]}${d[4]}${d[5]}` : s;
};

/** Compara dos celdas; lo vacío va siempre al final, se ordene como se ordene. */
const compare = (a, b, dir) => {
    if (isBlank(a) || isBlank(b)) return (isBlank(a) ? 1 : 0) - (isBlank(b) ? 1 : 0);
    const x = sortable(a), y = sortable(b);
    const r = typeof x === 'number' && typeof y === 'number'
        ? x - y
        : String(x).localeCompare(String(y), 'es', { numeric: true, sensitivity: 'base' });
    return dir === 'asc' ? r : -r;
};

/**
 * La tabla del kit con páginas y con el orden aplicado a TODAS las filas (la del kit solo
 * ordena las que recibe, que aquí serían las de la página). Al pulsar una cabecera:
 * ascendente → descendente → el orden del servidor.
 *
 * @param {Object} props - Lo mismo que Table del kit, más:
 * @param {Array<{sortValue?: Function|false}>} props.columns - `sortValue(fila)`: por qué
 *   se ordena la columna. Sin él va por `dataIndex`; con `false` no se puede ordenar.
 * @param {number} [props.pageSize] - Sin él, una sola página.
 */
export default function AdminTable({ columns, data, pageSize, className, ...rest }) {
    const [sort, setSort] = useState(null);
    const [page, setPage] = useState(1);

    const sorted = useMemo(() => {
        const col = sort && columns.find(c => c.key === sort.key);
        if (!col) return data;
        const valueOf = col.sortValue || (row => row[col.dataIndex]);
        return [...data].sort((a, b) => compare(valueOf(a), valueOf(b), sort.dir));
    }, [data, columns, sort]);

    const pages = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
    // Al buscar o borrar puede haber menos páginas que antes.
    const current = Math.min(page, pages);
    const rows = pageSize ? sorted.slice((current - 1) * pageSize, current * pageSize) : sorted;

    const toggle = (key) => {
        setPage(1);
        setSort(s => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null));
    };

    const head = columns.map(c => {
        if (c.sortValue === false || (!c.sortValue && !c.dataIndex)) return c;
        const dir = sort?.key === c.key ? sort.dir : null;
        return {
            ...c,
            title: (
                <button
                    type="button"
                    onClick={() => toggle(c.key)}
                    className="pg-focus inline-flex items-center gap-1 rounded-[6px] border-0 bg-transparent p-0 font-bold text-inherit hover:text-ink pointer-coarse:min-h-11"
                >
                    {c.title}
                    <span aria-hidden="true" className={cx(!dir && 'opacity-40')}>{dir === 'asc' ? '↑' : dir === 'desc' ? '↓' : '↕'}</span>
                    {dir && <span className="sr-only">{dir === 'asc' ? '(orden ascendente)' : '(orden descendente)'}</span>}
                </button>
            ),
        };
    });

    return (
        <div className={className}>
            <Table size="sm" className="bg-card" columns={head} data={rows} {...rest} />
            {pageSize && sorted.length > 0 && !rest.loading && (
                <nav aria-label="Páginas" className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
                    <span className="tabular-nums">{sorted.length} {sorted.length === 1 ? 'registro' : 'registros'}</span>
                    {pages > 1 && (
                        <span className="flex items-center gap-2">
                            <Button size="sm" variant="ghost" className="pg-btn-icon" icon={<ChevronLeft size={16} />} aria-label="Página anterior" disabled={current === 1} onClick={() => setPage(current - 1)} />
                            <span className="tabular-nums" aria-live="polite">Página {current} de {pages}</span>
                            <Button size="sm" variant="ghost" className="pg-btn-icon" icon={<ChevronRight size={16} />} aria-label="Página siguiente" disabled={current === pages} onClick={() => setPage(current + 1)} />
                        </span>
                    )}
                </nav>
            )}
        </div>
    );
}
