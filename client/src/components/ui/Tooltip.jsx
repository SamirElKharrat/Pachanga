import React, { cloneElement, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './cx';

/**
 * Tooltip — globo con texto corto al pasar o enfocar. Escape lo cierra.
 * Va en un portal con posición fija: no lo recorta ningún contenedor con scroll.
 * El texto se enlaza al disparador con aria-describedby. Nada interactivo dentro
 * (para eso, Popconfirm o un Modal).
 *
 * <Tooltip title="Máximo 150"><button …>…</button></Tooltip>
 *
 * @param {React.ReactNode} title    sin título, pinta solo el hijo
 * @param {'top'|'bottom'|'left'|'right'} [placement='top']
 * @param {React.ReactElement} children  un elemento enfocable
 */
const GAP = 8;

export default function Tooltip({ title, placement = 'top', className, children }) {
    const id = useId();
    const anchor = useRef(null);
    const bubble = useRef(null);
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState(null);
    const side = String(placement).replace(/(Left|Right|Top|Bottom)$/, '');

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    useLayoutEffect(() => {
        if (!open || !anchor.current || !bubble.current) return;
        const a = anchor.current.getBoundingClientRect();
        const b = bubble.current.getBoundingClientRect();
        const vw = window.innerWidth, vh = window.innerHeight;
        let top, left;
        if (side === 'bottom' || side === 'top') {
            left = a.left + a.width / 2 - b.width / 2;
            top = side === 'bottom' ? a.bottom + GAP : a.top - b.height - GAP;
            if (top < GAP) top = a.bottom + GAP;
            if (top + b.height > vh - GAP) top = a.top - b.height - GAP;
        } else {
            top = a.top + a.height / 2 - b.height / 2;
            left = side === 'right' ? a.right + GAP : a.left - b.width - GAP;
            if (left + b.width > vw - GAP) left = a.left - b.width - GAP;
            if (left < GAP) left = a.right + GAP;
        }
        setPos({ top: Math.max(GAP, top), left: Math.max(GAP, Math.min(vw - b.width - GAP, left)) });
    }, [open, side, title]);

    if (!title) return children;
    const trigger = isValidElement(children) ? cloneElement(children, { 'aria-describedby': id }) : children;
    return (
        <span
            ref={anchor}
            className={cx('inline-flex', className)}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => { setOpen(false); setPos(null); }}
            onFocus={() => setOpen(true)}
            onBlur={() => { setOpen(false); setPos(null); }}
        >
            {trigger}
            {createPortal(
                <span
                    ref={bubble}
                    id={id}
                    role="tooltip"
                    style={pos || { top: 0, left: 0 }}
                    className={cx(
                        'pointer-events-none fixed z-[1070] w-max max-w-64 rounded-[8px] border-2 border-edge bg-ink px-2.5 py-1.5 text-xs font-semibold text-canvas shadow-hard-sm',
                        open && pos ? 'visible' : 'invisible',
                    )}
                >
                    {title}
                </span>,
                document.body,
            )}
        </span>
    );
}
