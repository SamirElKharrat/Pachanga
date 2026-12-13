import React from 'react';
import { Avatar, cx } from '../../ui';

/**
 * Piezas pequeñas que comparten la vista de estadísticas y su módulo compacto
 * (Clasificación y ficha de liga). Antes eran clases de stats.css con su propio
 * juego de colores por tema; ahora son utilidades sobre los tokens del tema.
 */

/** Avatar con la inicial marcada como decorativa: no debe leerse antes del nombre. */
export const Face = ({ user, getAvatarSrc, size = 26 }) => (
    <Avatar src={getAvatarSrc(user.logo_url)} size={size} aria-hidden="true" />
);

/**
 * Panel de una gráfica o una lista.
 * `nested`: dentro de otra tarjeta (módulo compacto) → caja de filete suave;
 * suelto en la página → tarjeta Pegatina.
 */
export function Panel({ nested = false, className, children }) {
    return (
        <div
            className={cx(
                'min-w-0',
                nested
                    ? 'rounded-[12px] border-2 border-line p-4'
                    : 'pg-card p-4 sm:p-5',
                className,
            )}
        >
            {children}
        </div>
    );
}

/** Título de panel, coletilla y, a la derecha, leyenda o acciones. */
export function PanelHead({ title, caption, extra, className }) {
    return (
        <div className={cx('mb-3.5 flex flex-wrap items-start justify-between gap-3.5', className)}>
            <div className="min-w-0">
                {title && <h3 className="m-0 text-sm font-bold text-ink">{title}</h3>}
                {caption && <Cap className="mt-0.5">{caption}</Cap>}
            </div>
            {extra}
        </div>
    );
}

/** Coletilla bajo un título. */
export const Cap = ({ className, children }) => (
    <p className={cx('m-0 text-xs text-ink-soft', className)}>{children}</p>
);

/** Nota al pie de un panel. */
export const Note = ({ className, children }) => (
    <p className={cx('mb-0 mt-3.5 text-xs leading-relaxed text-ink-soft [&_b]:font-semibold [&_b]:text-ink', className)}>
        {children}
    </p>
);

export const Legend = ({ className, children }) => (
    <div className={cx('flex flex-wrap items-center gap-x-4 gap-y-1.5', className)}>{children}</div>
);

const SWATCH = {
    square: 'size-[11px] rounded-[3px]',
    dot: 'size-[11px] rounded-full',
    line: 'h-0.5 w-3 rounded-[1px]',
    tick: 'h-3 w-0.5 rounded-[1px]',
};

/**
 * Elemento de leyenda. `color` es un valor CSS (var(--pg-…)); es dinámico porque
 * sale de la paleta de gráficas o del color de cada jugador.
 */
export const LegendItem = ({ color, shape = 'square', muted = false, children }) => (
    <span className={cx('inline-flex items-center gap-1.5 text-xs font-medium', muted ? 'text-ink-soft' : 'text-ink')}>
        <i aria-hidden="true" className={cx('shrink-0 bg-(--sw)', SWATCH[shape])} style={{ '--sw': color }} />
        {children}
    </span>
);

/** Píldora dorada (primer puesto, mejor dato): la etiqueta de puntos del tema. */
export const GOLD = 'inline-flex items-center whitespace-nowrap rounded-chip border-[1.5px] border-edge bg-tag px-2 text-xs font-extrabold leading-5 text-tag-ink tabular-nums';

/** Chip neutro de dato. */
export const CHIP = 'inline-flex items-center gap-1 whitespace-nowrap rounded-[6px] border border-line bg-raised px-2 py-0.5 text-[11px] font-semibold text-ink-soft';

/** Fila de «Líderes por métrica». La primera va destacada. */
export function LeaderRow({ user, label, value, top = false, getAvatarSrc }) {
    return (
        <div
            className={cx(
                'flex items-center gap-3 rounded-[11px] border-2 px-3 py-2.5',
                top ? 'border-rank-1/60 bg-rank-1/10' : 'border-line',
            )}
        >
            <Face user={user} getAvatarSrc={getAvatarSrc} />
            <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-semibold text-ink">{user.username}</div>
                <Cap>{label}</Cap>
            </div>
            <span className={top ? GOLD : 'shrink-0 text-[13.5px] font-extrabold tabular-nums text-ink'}>{value}</span>
        </div>
    );
}

/** Rejilla de cifras: 4 (o 3 con `tres`) en ancho, 2 en móvil. */
export function KpiGrid({ tres = false, dos = false, className, children }) {
    return (
        <div
            className={cx(
                'grid gap-3',
                dos ? 'grid-cols-2'
                    : tres ? 'grid-cols-2 min-[701px]:grid-cols-3 max-[700px]:[&>:last-child]:col-span-2'
                        : 'grid-cols-2 min-[901px]:grid-cols-4',
                className,
            )}
        >
            {children}
        </div>
    );
}

/** Tarjeta de «momento»: franja de color a la izquierda y rótulo del mismo tono. */
export function Moment({ mark, text, kind, main, foot }) {
    return (
        <div
            className="relative overflow-hidden rounded-[12px] border-2 border-line border-l-[5px] border-l-(color:--m-mark) px-4 py-3.5"
            style={{ '--m-mark': mark, '--m-text': text }}
        >
            <div className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-(color:--m-text)">{kind}</div>
            <div className="mt-1.5 text-[14.5px] font-bold leading-snug text-ink">{main}</div>
            <div className="mt-1.5 text-xs text-ink-soft">{foot}</div>
        </div>
    );
}

/** Columna de etiqueta de las filas con barra (nombre con avatar, truncado). */
export const ROW_LABEL = 'flex min-w-0 items-center gap-2 text-xs font-semibold text-ink [&>span]:truncate';
