import React from 'react';
import { cx } from './cx';

/**
 * Card — tarjeta Pegatina: borde claro de 2px y sombra dura.
 *
 * <Card title="Clasificación" extra={<Button size="sm">Ver</Button>}>…</Card>
 *
 * @param {React.ReactNode} [title]   cabecera (titular del tema)
 * @param {React.ReactNode} [extra]   a la derecha de la cabecera
 * @param {boolean} [hover]           se levanta al pasar (tarjetas clicables)
 * @param {'none'|'sm'|'md'} [padding='md']
 * @param {React.ElementType} [as='section']
 *
 */
export default function Card({
    title,
    extra,
    hover = false,
    padding = 'md',
    as = 'section',
    className,
    bodyClassName,
    children,
    ...rest
}) {
    const Tag = as;
    const pad = { none: '', sm: 'p-3', md: 'p-4 sm:p-5' }[padding];
    return (
        <Tag className={cx('pg-card', hover && 'pg-card-hover', 'min-w-0', className)} {...rest}>
            {(title || extra) && (
                <header className="flex items-center justify-between gap-3 border-b-2 border-line px-4 py-3 sm:px-5">
                    {title && <h3 className="pg-title text-base text-ink">{title}</h3>}
                    {extra && <div className="flex shrink-0 items-center gap-2">{extra}</div>}
                </header>
            )}
            <div className={cx(pad, bodyClassName)}>{children}</div>
        </Tag>
    );
}
