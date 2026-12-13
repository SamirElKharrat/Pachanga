import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import Button from './Button';
import { cx } from './cx';

/**
 * Tour — recorrido guiado sobre la pantalla real: ilumina un elemento y explica.
 *
 * <Tour open={abierto} onClose={cerrar} onFinish={cerrar} steps={[
 *   { target: () => document.querySelector('[data-tour="x"]'), title: 'Próximos partidos', description: '…', placement: 'bottom' },
 * ]} />
 *
 * steps[]: target (función que devuelve el elemento, o selector CSS), title, description,
 *   placement 'top'|'bottom'|'left'|'right' (si no cabe, se coloca donde quepa).
 * @param {boolean} open
 * @param {Function} onClose        Escape, la X o el velo
 * @param {Function} [onFinish]     botón del último paso (por defecto, onClose)
 * @param {{prev?:string, next?:string, finish?:string}} [labels]
 *
 * Es un diálogo no modal (role="dialog"): el foco va al globo en cada paso.
 * Con movimiento reducido no hay desplazamiento animado.
 */
const GAP = 12;
const W = 320;

const resolve = (t) => (typeof t === 'function' ? t() : (typeof t === 'string' ? document.querySelector(t) : t));

export default function Tour({ open, steps = [], onClose, onFinish, labels = {} }) {
    const [i, setI] = useState(0);
    const [rect, setRect] = useState(null);
    const panel = useRef(null);
    const step = steps[i];
    const last = i === steps.length - 1;

    useEffect(() => { if (open) setI(0); }, [open]);

    useLayoutEffect(() => {
        if (!open || !step) return;
        const el = resolve(step.target);
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el?.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
        const measure = () => {
            const r = el?.getBoundingClientRect();
            setRect(r ? { top: r.top, left: r.left, width: r.width, height: r.height } : null);
        };
        measure();
        const t = setTimeout(measure, 350);
        window.addEventListener('resize', measure);
        window.addEventListener('scroll', measure, true);
        panel.current?.focus();
        return () => { clearTimeout(t); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
    }, [open, step]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
            if (e.key === 'Escape') onClose?.();
            if (e.key === 'ArrowRight' && !last) setI(n => n + 1);
            if (e.key === 'ArrowLeft' && i > 0) setI(n => n - 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onClose, last, i]);

    if (!open || !step) return null;

    // Dónde va el globo: donde pide el paso si cabe; si no, debajo o encima.
    const vw = window.innerWidth, vh = window.innerHeight;
    let pos = { top: vh / 2 - 90, left: vw / 2 - W / 2 };
    if (rect) {
        const want = step.placement || 'bottom';
        const fits = {
            bottom: rect.top + rect.height + GAP + 180 < vh,
            top: rect.top - GAP - 180 > 0,
            right: rect.left + rect.width + GAP + W < vw,
            left: rect.left - GAP - W > 0,
        };
        const side = fits[want] ? want : (fits.bottom ? 'bottom' : fits.top ? 'top' : fits.right ? 'right' : 'left');
        const clampX = (x) => Math.max(GAP, Math.min(vw - W - GAP, x));
        const clampY = (y) => Math.max(GAP, Math.min(vh - 200, y));
        pos = {
            bottom: { top: rect.top + rect.height + GAP, left: clampX(rect.left + rect.width / 2 - W / 2) },
            top: { top: rect.top - GAP - 170, left: clampX(rect.left + rect.width / 2 - W / 2) },
            right: { top: clampY(rect.top), left: rect.left + rect.width + GAP },
            left: { top: clampY(rect.top), left: rect.left - GAP - W },
        }[side];
    }

    return (
        <div className="fixed inset-0 z-[1100]">
            {/* Velo con hueco: una sombra enorme alrededor del recuadro iluminado */}
            <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
            {rect && (
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute rounded-[14px] outline-2 outline-accent outline-offset-2 shadow-[0_0_0_9999px_var(--pg-scrim)]"
                    style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
                />
            )}
            <div
                ref={panel}
                role="dialog"
                aria-modal="false"
                aria-labelledby="pg-tour-title"
                aria-describedby="pg-tour-desc"
                tabIndex={-1}
                className="pg-card absolute p-4 outline-none"
                style={{ top: pos.top, left: pos.left, width: Math.min(W, vw - 2 * GAP) }}
            >
                <div className="flex items-start justify-between gap-2">
                    <h2 id="pg-tour-title" className="pg-title text-base text-ink">{step.title}</h2>
                    <button type="button" onClick={onClose} aria-label="Cerrar tutorial" className="pg-btn pg-btn-ghost pg-btn-icon pg-btn-sm -mr-2 -mt-1">
                        <X size={16} aria-hidden="true" />
                    </button>
                </div>
                <p id="pg-tour-desc" className="mb-0 mt-1.5 text-sm text-ink-soft">{step.description}</p>
                <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tabular-nums text-ink-soft">{i + 1} / {steps.length}</span>
                    <div className="flex gap-2">
                        {i > 0 && <Button size="sm" variant="ghost" onClick={() => setI(n => n - 1)}>{labels.prev || 'Anterior'}</Button>}
                        <Button
                            size="sm"
                            variant="primary"
                            onClick={() => (last ? (onFinish || onClose)?.() : setI(n => n + 1))}
                            className={cx(last && 'font-extrabold')}
                        >
                            {last ? (labels.finish || 'Terminar') : (labels.next || 'Siguiente')}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
