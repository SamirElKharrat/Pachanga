import React, { useState, useEffect } from 'react';
import { Segmented, Select } from '../ui';

/**
 * A sleek Segmented Control component with responsive mobile fallback.
 * On mobile (<768px) it renders a Select dropdown instead.
 *
 * @param {Object[]} options - Array of options { value, label, logo (optional), badge (optional), icon (optional ReactNode, before the label) }
 * @param {string|number} value - Currently selected value
 * @param {Function} onChange - Callback on change
 * @param {boolean} disabled - Whether the control is disabled/loading
 * @param {string} [aria-label] - Nombre accesible del grupo (opcional).
 */
/**
 * El punto de aviso de una opción. Existe para que lo que vive detrás de una pestaña
 * no pase desapercibido: sin él, media liga no se enteraría de que hay preguntas.
 */
const Badge = () => (
    <span
        aria-hidden="true"
        className="inline-block size-1.5 shrink-0 rounded-full bg-acierto in-data-checked:bg-current shadow-[0_0_0_3px_color-mix(in_srgb,var(--pg-acierto)_22%,transparent)]"
    />
);

/** El contenido de una opción: logo (si es una URL), icono, texto y aviso. */
const OptionLabel = ({ opt }) => (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
        {opt.logo && typeof opt.logo === 'string' && opt.logo.startsWith('http') && (
            <img src={opt.logo} alt="" className="size-4 shrink-0 rounded-[3px] object-contain" />
        )}
        {opt.icon}
        <span>{opt.label}</span>
        {opt.badge && <Badge />}
    </span>
);

export default function SegmentedControl({ options, value, onChange, disabled, 'aria-label': ariaLabel }) {
    const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);

    useEffect(() => {
        const handler = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handler);
        return () => window.removeEventListener('resize', handler);
    }, []);

    if (!options || options.length === 0) return null;

    const items = options.map(opt => ({
        value: opt.value,
        label: <OptionLabel opt={opt} />,
        search: typeof opt.label === 'string' ? opt.label : String(opt.value),
    }));

    // ── Móvil: desplegable ──────────────────────────────────────────────────
    if (isMobile) {
        return (
            <Select
                className="w-full"
                value={value}
                onChange={onChange}
                disabled={disabled}
                aria-label={ariaLabel}
                options={items}
            />
        );
    }

    // ── Escritorio: segmentado en una línea; si no cabe, se desplaza ────────
    return (
        <div className="flex max-w-full overflow-x-auto pb-2">
            <Segmented
                className="w-max"
                disabled={disabled}
                value={value}
                onChange={onChange}
                aria-label={ariaLabel}
                options={items}
            />
        </div>
    );
}
