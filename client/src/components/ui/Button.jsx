import React from 'react';
import { Loader2 } from 'lucide-react';
import { cx } from './cx';

/**
 * Button — botón Pegatina: se levanta al pasar y se hunde al pulsar.
 *
 * <Button variant="primary" icon={<Plus />} onClick={…}>Crear</Button>
 * <Button as={Link} to="/tienda" variant="secondary">Tienda</Button>
 * <Button variant="ghost" icon={<X />} aria-label="Cerrar" />   ← solo icono: aria-label obligatorio
 *
 * @param {'primary'|'secondary'|'ghost'|'danger'} [variant='secondary']
 * @param {'sm'|'md'|'lg'} [size='md']
 * @param {React.ReactNode} [icon]      icono a la izquierda (lucide-react, size 16)
 * @param {React.ReactNode} [iconRight] icono a la derecha
 * @param {boolean} [loading]           desactiva y pone un spinner en lugar del icono
 * @param {boolean} [block]             ancho completo
 * @param {React.ElementType} [as='button']  p. ej. Link de react-router
 * @param {'button'|'submit'|'reset'} [type='button']
 *
 */
export default function Button({
    variant = 'secondary',
    size = 'md',
    icon,
    iconRight,
    loading = false,
    block = false,
    disabled = false,
    as = 'button',
    type = 'button',
    className,
    children,
    ...rest
}) {
    const Tag = as;
    const iconOnly = !children && (icon || loading);
    const isButton = Tag === 'button';
    return (
        <Tag
            {...(isButton ? { type, disabled: disabled || loading } : { 'aria-disabled': disabled || loading || undefined })}
            aria-busy={loading || undefined}
            className={cx(
                'pg-btn',
                `pg-btn-${variant}`,
                size !== 'md' && `pg-btn-${size}`,
                iconOnly && 'pg-btn-icon',
                block && 'w-full',
                className,
            )}
            {...rest}
        >
            {loading
                ? <Loader2 size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
                : icon && <span aria-hidden="true" className="inline-flex shrink-0">{icon}</span>}
            {children}
            {iconRight && <span aria-hidden="true" className="inline-flex shrink-0">{iconRight}</span>}
        </Tag>
    );
}
