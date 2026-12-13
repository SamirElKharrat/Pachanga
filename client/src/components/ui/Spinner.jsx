import React from 'react';
import { Loader2 } from 'lucide-react';
import { cx } from './cx';

/**
 * Spinner — indicador de carga. Con hijos, los tapa con un velo mientras `spinning`.
 *
 * <Spinner />                          <Spinner size="lg" label="Abriendo cofre" />
 * <Spinner spinning={guardando}><Formulario /></Spinner>   ← antd <Spin spinning>
 *
 * @param {'sm'|'md'|'lg'} [size='md']
 * @param {string} [label='Cargando']   texto para lectores de pantalla
 * @param {boolean} [spinning=true]
 */
export default function Spinner({ size = 'md', label = 'Cargando', spinning = true, className, children }) {
    const px = { sm: 16, md: 24, lg: 40 }[size];
    const icon = (
        <span role="status" className={cx('inline-flex items-center justify-center text-primary-ink', !children && className)}>
            <Loader2 size={px} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
            <span className="sr-only">{label}</span>
        </span>
    );
    if (!children) return icon;
    return (
        <div className={cx('relative', className)} aria-busy={spinning || undefined}>
            {children}
            {spinning && (
                <div className="absolute inset-0 z-10 grid place-items-center rounded-[inherit] bg-canvas/60">{icon}</div>
            )}
        </div>
    );
}
