import React from 'react';
import { cx } from './cx';

/**
 * Skeleton — bloques de carga que laten (quietos con movimiento reducido).
 *
 * <Skeleton />                       ← título + 3 líneas
 * <Skeleton avatar lines={2} />
 * <SkeletonBlock className="h-16 w-full" />   ← forma libre (antd Skeleton.Button/Input/Image)
 * <Skeleton loading={cargando}>{contenido}</Skeleton>  ← como antd: enseña hijos al terminar
 *
 * @param {number} [lines=3]
 * @param {boolean} [title=true]
 * @param {boolean} [avatar]
 * @param {boolean} [loading=true]
 */
export function SkeletonBlock({ className, ...rest }) {
    return (
        <span
            aria-hidden="true"
            className={cx('block animate-pulse rounded-[8px] bg-raised motion-reduce:animate-none', className)}
            {...rest}
        />
    );
}

export default function Skeleton({ lines = 3, title = true, avatar = false, loading = true, className, children }) {
    if (!loading) return children ?? null;
    return (
        <div role="status" aria-label="Cargando" className={cx('flex gap-3', className)}>
            {avatar && <SkeletonBlock className="size-10 shrink-0 rounded-full" />}
            <div className="flex flex-1 flex-col gap-2.5">
                {title && <SkeletonBlock className="h-5 w-2/5" />}
                {Array.from({ length: lines }, (_, i) => (
                    <SkeletonBlock key={i} className={cx('h-3.5', i === lines - 1 ? 'w-3/5' : 'w-full')} />
                ))}
            </div>
        </div>
    );
}
