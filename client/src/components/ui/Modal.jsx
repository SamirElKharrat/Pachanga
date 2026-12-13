import React from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { X } from 'lucide-react';
import { cx } from './cx';

/**
 * Modal — ventana Pegatina (Headless UI Dialog: foco atrapado, Escape, velo).
 *
 * <Modal open={abierto} onClose={() => setAbierto(false)} title="Configuración" icon={<Settings />}>
 *   …
 * </Modal>
 * <Modal open title="¿Seguro?" footer={<><Button>Cancelar</Button><Button variant="primary">Sí</Button></>} />
 *
 * @param {boolean} open
 * @param {Function} onClose
 * @param {React.ReactNode} [title]
 * @param {React.ReactNode} [icon]      junto al título
 * @param {React.ReactNode} [footer]    botones abajo a la derecha
 * @param {'sm'|'md'|'lg'|number} [width='md']  sm 420 · md 520 · lg 720 · número en px
 * @param {boolean} [closable=true]     botón X
 * @param {boolean} [scrollBody]        cuerpo con scroll propio (máx. 60vh)
 */
const WIDTH = { sm: 'max-w-[420px]', md: 'max-w-[520px]', lg: 'max-w-[720px]' };

export default function Modal({
    open,
    onClose,
    title,
    icon,
    footer,
    width = 'md',
    closable = true,
    scrollBody = false,
    className,
    children,
}) {
    const numeric = typeof width === 'number';
    return (
        <Dialog open={!!open} onClose={onClose} className="relative z-[1050]">
            <DialogBackdrop
                transition
                className="fixed inset-0 bg-scrim transition-opacity duration-150 data-closed:opacity-0 motion-reduce:transition-none"
            />
            <div className="fixed inset-0 flex w-screen items-center justify-center overflow-y-auto p-3 sm:p-6">
                <DialogPanel
                    transition
                    style={numeric ? { maxWidth: width } : undefined}
                    className={cx(
                        'pg-card w-full font-body transition duration-200 ease-out',
                        'data-closed:translate-y-2 data-closed:opacity-0 motion-reduce:transition-none',
                        !numeric && WIDTH[width],
                        className,
                    )}
                >
                    {(title || closable) && (
                        <div className="flex items-center justify-between gap-3 border-b-2 border-line px-5 py-3.5">
                            {title
                                ? (
                                    <DialogTitle className="pg-title flex items-center gap-2.5 text-lg text-ink">
                                        {icon && <span aria-hidden="true" className="inline-flex text-primary-ink">{icon}</span>}
                                        {title}
                                    </DialogTitle>
                                )
                                : <span />}
                            {closable && (
                                <button
                                    type="button"
                                    onClick={onClose}
                                    aria-label="Cerrar"
                                    className="pg-btn pg-btn-ghost pg-btn-icon pg-btn-sm -mr-2"
                                >
                                    <X size={18} aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    )}
                    <div className={cx('px-5 py-4', scrollBody && 'max-h-[60vh] overflow-y-auto')}>{children}</div>
                    {footer && <div className="flex flex-wrap justify-end gap-2.5 px-5 pb-5 pt-1">{footer}</div>}
                </DialogPanel>
            </div>
        </Dialog>
    );
}
