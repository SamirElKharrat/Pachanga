import React from 'react';
import { cx } from './cx';

/**
 * Tag / Chip — etiqueta de estado.
 *
 * <Tag tone="pleno">Pleno</Tag>  <Tag tone="live" dot>EN VIVO</Tag>  <Tag tone="legendario" solid>Legendaria</Tag>
 * <Tag color="var(--pg-chart-3)">Dinámico</Tag>   ← color dinámico (solo variables, nada de hex)
 *
 * @param {'pleno'|'acierto'|'fallo'|'pendiente'|'live'|'success'|'warning'|'danger'|'info'|'primary'|'accent'
 *        |'comun'|'poco'|'raro'|'epico'|'legendario'} [tone]  sin tono: neutro
 * @param {boolean} [solid]   relleno del color con borde de pegatina
 * @param {boolean} [dot]     punto que late («en vivo»); se apaga con movimiento reducido
 * @param {React.ReactNode} [icon]
 * @param {string} [color]    valor CSS para tonos dinámicos (`var(--…)`)
 *
 */
export default function Tag({ tone, solid = false, dot = false, icon, color, className, style, children, ...rest }) {
    return (
        <span
            className={cx('pg-chip', tone && `pg-tone-${tone}`, solid && 'pg-chip-solid', className)}
            style={color ? { '--tone': color, ...style } : style}
            {...rest}
        >
            {dot && <span className="pg-live-dot" aria-hidden="true" />}
            {icon && <span aria-hidden="true" className="inline-flex">{icon}</span>}
            {children}
        </span>
    );
}

/** Alias: en Pegatina «chip» y «tag» son lo mismo. */
export const Chip = Tag;
