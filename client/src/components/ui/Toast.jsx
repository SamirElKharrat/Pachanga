import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cx } from './cx';

/**
 * Toast — avisos efímeros. Sustituye a `message` / `App.useApp()` de antd.
 *
 * Una vez, cerca de la raíz:   <ToastProvider>…</ToastProvider>
 * En componentes:              const toast = useToast(); toast.success('Guardado');
 * Fuera de React (servicios):  import { toast } from '…/ui'; toast.error('Sesión expirada');
 *
 * toast.success|error|warning|info(texto, { description, duration })
 * toast.show({ tone, title, description, duration })   duration en ms (0 = hasta cerrar); por defecto 3500
 *
 * Región aria-live: los lectores de pantalla los leen sin robar el foco.
 */
const ToastContext = createContext(null);
const ICON = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: XCircle };

let external = null;
const queue = [];
/** Para llamar desde fuera de React. Si aún no hay proveedor montado, se guarda y sale al montarse. */
export const toast = {
    show: (t) => (external ? external.show(t) : queue.push(t)),
    success: (title, o) => toast.show({ ...o, tone: 'success', title }),
    error: (title, o) => toast.show({ ...o, tone: 'danger', title }),
    warning: (title, o) => toast.show({ ...o, tone: 'warning', title }),
    info: (title, o) => toast.show({ ...o, tone: 'info', title }),
};

export function ToastProvider({ children }) {
    const [items, setItems] = useState([]);
    const seq = useRef(0);
    const dismiss = useCallback((id) => setItems(list => list.filter(t => t.id !== id)), []);
    const show = useCallback(({ tone = 'info', title, description, duration = 3500 }) => {
        const id = ++seq.current;
        setItems(list => [...list.slice(-4), { id, tone, title, description }]);
        if (duration > 0) setTimeout(() => dismiss(id), duration);
        return id;
    }, [dismiss]);

    const api = useMemo(() => ({
        show,
        dismiss,
        success: (title, o) => show({ ...o, tone: 'success', title }),
        error: (title, o) => show({ ...o, tone: 'danger', title }),
        warning: (title, o) => show({ ...o, tone: 'warning', title }),
        info: (title, o) => show({ ...o, tone: 'info', title }),
    }), [show, dismiss]);

    useEffect(() => {
        external = api;
        while (queue.length) api.show(queue.shift());
        return () => { if (external === api) external = null; };
    }, [api]);

    return (
        <ToastContext.Provider value={api}>
            {children}
            <div
                aria-live="polite"
                role="status"
                className="pointer-events-none fixed inset-x-0 top-3 z-[1200] flex flex-col items-center gap-2 px-3"
            >
                {items.map(t => {
                    const Icon = ICON[t.tone] || Info;
                    return (
                        <div
                            key={t.id}
                            className={cx(
                                `pg-tone-${t.tone}`,
                                'pg-card pointer-events-auto flex w-full max-w-sm items-start gap-2.5 p-3 text-sm shadow-hard-sm',
                            )}
                        >
                            <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-(--tone)" />
                            <div className="min-w-0 flex-1">
                                <p className="m-0 font-bold text-ink">{t.title}</p>
                                {t.description && <p className="m-0 mt-0.5 text-ink-soft">{t.description}</p>}
                            </div>
                            <button type="button" onClick={() => dismiss(t.id)} aria-label="Cerrar aviso" className="pg-btn pg-btn-ghost pg-btn-icon pg-btn-sm -my-1 -mr-1 min-h-7">
                                <X size={14} aria-hidden="true" />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error('useToast necesita un <ToastProvider> por encima');
    return ctx;
}
