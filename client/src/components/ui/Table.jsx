import React, { useMemo, useState } from 'react';
import Empty from './Empty';
import Skeleton from './Skeleton';
import { cx } from './cx';

/**
 * Table — tabla simple: ordenar por columna, render por celda, vacía → Empty,
 * y scroll horizontal propio (la página nunca se desborda).
 *
 * <Table
 *   rowKey="id"
 *   data={filas}
 *   columns={[
 *     { key: 'pos', title: '#', render: (_, row, i) => i + 1, width: 48 },
 *     { key: 'user', title: 'Jugador', render: (_, row) => <Jugador u={row.user} /> },
 *     { key: 'points', title: 'Puntos', dataIndex: 'points', align: 'right', sorter: (a, b) => a.points - b.points },
 *   ]}
 *   defaultSort={{ key: 'points', dir: 'desc' }}
 * />
 *
 * columns[]: key, title, dataIndex (string o ruta 'a.b'), render(value, row, index),
 *   align 'left'|'center'|'right', sorter (fn de comparar o true = por value), width (px),
 *   className (td), headerClassName (th).
 * @param {Array} data
 * @param {string|(row) => any} [rowKey='id']
 * @param {{key:string, dir:'asc'|'desc'}} [defaultSort]
 * @param {boolean} [loading]          esqueleto en lugar de filas
 * @param {React.ReactNode} [empty]    texto de Empty
 * @param {(row) => void} [onRowClick]  (la fila se vuelve enfocable y responde a Enter)
 * @param {(row, i) => string} [rowClassName]   p. ej. resaltar al usuario actual
 * @param {'sm'|'md'} [size='md']
 * @param {string} [caption]           título accesible (oculto)
 */
const get = (row, path) => (path == null ? undefined : String(path).split('.').reduce((v, k) => (v == null ? v : v[k]), row));
const ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right' };

export default function Table({
    columns = [], data = [], rowKey = 'id', defaultSort, loading = false, empty = 'Sin datos',
    onRowClick, rowClassName, size = 'md', caption, className,
}) {
    const [sort, setSort] = useState(defaultSort || null);
    const keyOf = (row, i) => (typeof rowKey === 'function' ? rowKey(row) : (row?.[rowKey] ?? i));

    const rows = useMemo(() => {
        const list = Array.isArray(data) ? [...data] : [];
        const col = sort && columns.find(c => c.key === sort.key);
        if (!col?.sorter) return list;
        const cmp = typeof col.sorter === 'function'
            ? col.sorter
            : (a, b) => { const x = get(a, col.dataIndex), y = get(b, col.dataIndex); return x > y ? 1 : x < y ? -1 : 0; };
        list.sort((a, b) => (sort.dir === 'asc' ? cmp(a, b) : -cmp(a, b)));
        return list;
    }, [data, sort, columns]);

    const pad = size === 'sm' ? 'px-2.5 py-1.5' : 'px-3 py-2.5';
    const toggle = (key) => setSort(s => (s?.key === key ? { key, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key, dir: 'desc' }));

    return (
        <div className={cx('relative w-full overflow-x-auto rounded-[12px] border-2 border-line', className)}>
            <table className="w-full border-collapse text-sm text-ink">
                {caption && <caption className="sr-only">{caption}</caption>}
                <thead>
                    <tr className="bg-raised">
                        {columns.map(c => {
                            const active = sort?.key === c.key;
                            return (
                                <th
                                    key={c.key}
                                    scope="col"
                                    style={c.width ? { width: c.width } : undefined}
                                    aria-sort={c.sorter ? (active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
                                    className={cx(pad, ALIGN[c.align || 'left'], 'whitespace-nowrap border-b-2 border-line text-xs font-bold text-ink-soft', c.headerClassName)}
                                >
                                    {c.sorter ? (
                                        <button type="button" onClick={() => toggle(c.key)} className="pg-focus inline-flex items-center gap-1 rounded border-0 bg-transparent p-0 font-bold text-inherit">
                                            {c.title}
                                            <span aria-hidden="true" className={cx(!active && 'opacity-30')}>{active && sort.dir === 'asc' ? '↑' : '↓'}</span>
                                        </button>
                                    ) : c.title}
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {loading ? (
                        <tr><td colSpan={columns.length} className="p-4"><Skeleton title={false} lines={4} /></td></tr>
                    ) : rows.length === 0 ? (
                        <tr><td colSpan={columns.length}><Empty compact description={empty} /></td></tr>
                    ) : rows.map((row, i) => (
                        <tr
                            key={keyOf(row, i)}
                            onClick={onRowClick ? () => onRowClick(row) : undefined}
                            onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter') onRowClick(row); } : undefined}
                            tabIndex={onRowClick ? 0 : undefined}
                            className={cx(
                                'border-b border-line/60 last:border-b-0 hover:bg-raised/50',
                                onRowClick && 'pg-focus cursor-pointer',
                                rowClassName?.(row, i),
                            )}
                        >
                            {columns.map(c => (
                                <td key={c.key} className={cx(pad, ALIGN[c.align || 'left'], c.align === 'right' && 'tabular-nums', c.className)}>
                                    {c.render ? c.render(get(row, c.dataIndex), row, i) : get(row, c.dataIndex)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
