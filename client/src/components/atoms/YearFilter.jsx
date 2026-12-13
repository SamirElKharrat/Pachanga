import React, { useMemo } from 'react';
import { Segmented, Select } from '../ui';

/**
 * YearFilter – el filtro de año: segmentado en pantallas anchas y desplegable en el
 * móvil (≤ 576px). Sin años en las ligas no pinta nada.
 *
 * @param {Object} props
 * @param {Array<Object>} props.leagues - Ligas con `start_date`.
 * @param {number|null} props.selectedYear - `null` = todas.
 * @param {(year: number|null) => void} props.onYearChange
 */
export default function YearFilter({ leagues = [], selectedYear, onYearChange }) {
    const years = useMemo(() => {
        const set = new Set();
        leagues.forEach(l => {
            if (l.start_date) {
                set.add(new Date(l.start_date).getFullYear());
            }
        });
        return Array.from(set).sort((a, b) => b - a); // newest first
    }, [leagues]);

    // Don't render anything if there are no years
    if (years.length === 0) return null;

    return (
        <div className="mb-4 min-w-0">
            <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-ink-soft">Año</span>

            <div className="hidden max-w-full overflow-x-auto min-[577px]:block">
                <Segmented
                    aria-label="Año"
                    className="w-max"
                    value={selectedYear}
                    onChange={onYearChange}
                    options={[{ value: null, label: 'Todas' }, ...years.map(y => ({ value: y, label: String(y) }))]}
                />
            </div>

            <div className="min-[577px]:hidden">
                <Select
                    aria-label="Año"
                    className="w-full"
                    value={selectedYear}
                    onChange={onYearChange}
                    placeholder="Elige un año"
                    options={[
                        { label: 'Todas las ligas (Todos los años)', value: null },
                        ...years.map(y => ({ label: `Año ${y}`, value: y })),
                    ]}
                />
            </div>
        </div>
    );
}
