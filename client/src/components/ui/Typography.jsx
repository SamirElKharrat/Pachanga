import React from 'react';
import { cx } from './cx';

/**
 * Title / Text / Divider — sustitutos de antd Typography y Divider.
 *
 * <Title level={2}>Ligas</Title>           ← titular del tema (Archivo Black / Oswald)
 * <Text tone="soft" size="sm">Jugador</Text>   <Text strong truncate>Samir</Text>
 * <Divider />
 *
 * Title: level 1–5 (h1–h5), `as` para cambiar la etiqueta sin cambiar el tamaño.
 * Text: tone 'ink'|'soft'|'danger'|'success'|'warning'|'primary'; size 'xs'|'sm'|'md';
 *       strong; truncate (una línea con «…»); as='span'.
 *
 */
const TITLE_SIZE = { 1: 'text-3xl sm:text-4xl', 2: 'text-2xl sm:text-3xl', 3: 'text-xl', 4: 'text-lg', 5: 'text-base' };

export function Title({ level = 2, as, className, children, ...rest }) {
    const Tag = as || `h${level}`;
    return <Tag className={cx('pg-title text-ink', TITLE_SIZE[level], className)} {...rest}>{children}</Tag>;
}

const TEXT_TONE = {
    ink: 'text-ink', soft: 'text-ink-soft', danger: 'text-danger', success: 'text-success',
    warning: 'text-warning', primary: 'text-primary-ink',
};
const TEXT_SIZE = { xs: 'text-xs', sm: 'text-sm', md: 'text-base' };

export function Text({ as = 'span', tone = 'ink', size, strong = false, truncate = false, className, children, ...rest }) {
    const Tag = as;
    return (
        <Tag
            className={cx(TEXT_TONE[tone], size && TEXT_SIZE[size], strong && 'font-bold', truncate && 'block truncate', className)}
            {...rest}
        >
            {children}
        </Tag>
    );
}

export function Divider({ className }) {
    return <hr className={cx('my-0 border-0 border-t-2 border-line opacity-100', className)} />;
}
