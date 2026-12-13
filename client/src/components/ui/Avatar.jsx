import React, { useState } from 'react';
import { User } from 'lucide-react';
import { cx } from './cx';

/**
 * Avatar — foto redonda con respaldo (iniciales o icono) si no hay o falla.
 *
 * <Avatar src={getAvatarSrc(user.logo_url)} name={user.username} size={36} />
 *
 * @param {string} [src]
 * @param {string} [name]       para el alt y las iniciales
 * @param {number} [size=32]    lado en px
 * @param {'circle'|'square'} [shape='circle']
 * @param {React.ReactNode} [icon]  respaldo si no hay nombre (por defecto, silueta)
 */
export default function Avatar({ src, name, size = 32, shape = 'circle', icon, className, style, ...rest }) {
    const [failedSrc, setFailedSrc] = useState(null);
    const showImg = src && failedSrc !== src;
    const initials = name ? name.trim().slice(0, 2).toUpperCase() : null;
    return (
        <span
            className={cx(
                'inline-grid shrink-0 place-items-center overflow-hidden bg-raised font-bold text-ink-soft',
                shape === 'circle' ? 'rounded-full' : 'rounded-[10px]',
                className,
            )}
            style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)), ...style }}
            {...rest}
        >
            {showImg
                ? <img src={src} alt={name || ''} className="size-full object-cover" onError={() => setFailedSrc(src)} />
                : (initials
                    ? <span aria-label={name}>{initials}</span>
                    : (icon || <User size={Math.round(size * 0.55)} aria-hidden="true" />))}
        </span>
    );
}
