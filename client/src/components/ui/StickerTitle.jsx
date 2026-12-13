import React from 'react';
import { cx } from './cx';

/**
 * StickerTitle — cabecera de sección como pegatina amarilla inclinada con estrella.
 *
 * <StickerTitle>Próximos partidos</StickerTitle>
 * <StickerTitle as="h1" size="lg">Tienda</StickerTitle>
 *
 * @param {'h1'|'h2'|'h3'|'span'} [as='h2']
 * @param {'sm'|'md'|'lg'} [size='md']
 * @param {React.ReactNode} [extra]  a la derecha, fuera de la pegatina
 */
export default function StickerTitle({ as = 'h2', size = 'md', extra, className, children, ...rest }) {
    const Tag = as;
    const fs = { sm: 'text-sm', md: 'text-lg', lg: 'text-2xl sm:text-3xl' }[size];
    const title = <Tag className={cx('pg-sticker', 'm-0', fs, !extra && className)} {...rest}>{children}</Tag>;
    if (!extra) return title;
    return (
        <div className={cx('flex flex-wrap items-center justify-between gap-3', className)}>
            {title}
            <div className="flex items-center gap-2">{extra}</div>
        </div>
    );
}
