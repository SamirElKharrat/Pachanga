import React, { useMemo } from 'react';
import { Table, cx } from '../../ui';

/**
 * La tabla de jugadores con todas las métricas.
 *
 * Además de tabla es la versión accesible de las gráficas: cualquier número que se
 * dibuje arriba se puede leer aquí, que es lo que salva a quien no distinga los
 * colores. Por eso vale la pena que esté completa aunque ocupe.
 *
 * @param {Object} props
 * @param {Array<Object>} props.columns - {key, label, align, render, sortable, title}
 * @param {Array<Object>} props.rows
 * @param {string} [props.initialSort] - Columna por la que arranca ordenada.
 * @param {Function} props.rowKey
 */
function SortableStatsTable({ columns, rows, initialSort, rowKey }) {
    const cols = useMemo(() => columns.map(c => {
        const value = c.sortValue || ((r) => r[c.key]);
        return {
            key: c.key,
            title: c.title ? <span title={c.title}>{c.label}</span> : c.label,
            align: c.align === 'left' ? 'left' : 'right',
            className: cx('whitespace-nowrap', c.className),
            // Ascendente; el sentido lo invierte la tabla. Arranca en descendente, como siempre.
            sorter: c.sortable === false ? undefined : (x, y) => {
                const a = value(x);
                const b = value(y);
                if (typeof a === 'string' || typeof b === 'string') return String(a).localeCompare(String(b), 'es');
                return (a || 0) - (b || 0);
            },
            render: c.render ? (_, row, i) => c.render(row, i) : (_, row) => row[c.key],
        };
    }), [columns]);

    return (
        <>
            {/* En un móvil se ven cuatro de once columnas y nada indica que haya más. */}
            <p className="mb-2 mt-0 text-xs text-ink-soft min-[701px]:hidden" aria-hidden="true">
                Desliza la tabla para ver el resto de columnas →
            </p>
            <Table
                columns={cols}
                data={rows}
                rowKey={rowKey}
                size="sm"
                defaultSort={{ key: initialSort || columns[0].key, dir: 'desc' }}
            />
        </>
    );
}

export default SortableStatsTable;
