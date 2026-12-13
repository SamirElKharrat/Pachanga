import React from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { X } from 'lucide-react';
import { cx } from './cx';

/**
 * Drawer — panel lateral (Headless UI Dialog).
 *
 * <Drawer open={menu} onClose={() => setMenu(false)} side="left" width={280} label="Menú">…</Drawer>
 *
 * @param {boolean} open
 * @param {Function} onClose
 * @param {'left'|'right'} [side='right']
 * @param {number} [width=360]           px (se limita al 90% de la pantalla)
 * @param {React.ReactNode} [title]      cabecera con botón cerrar
 * @param {string} [label]               nombre accesible si no hay título
 * @param {string} [panelClassName]      fondo/colores del panel (por defecto, tarjeta)
 */
export default function Drawer({ open, onClose, side = 'right', width = 360, title, label, panelClassName, children }) {
    const left = side === 'left';
    return (
        <Dialog open={!!open} onClose={onClose} className="relative z-[1040]" aria-label={title ? undefined : label}>
            <DialogBackdrop
                transition
                className="fixed inset-0 bg-scrim transition-opacity duration-200 data-closed:opacity-0 motion-reduce:transition-none"
            />
            <div className={cx('fixed inset-y-0 flex max-w-[90vw]', left ? 'left-0' : 'right-0')}>
                <DialogPanel
                    transition
                    style={{ width }}
                    className={cx(
                        'flex h-full max-w-full flex-col overflow-y-auto font-body transition-transform duration-200 ease-out motion-reduce:transition-none',
                        left ? 'border-r-2 data-closed:-translate-x-full' : 'border-l-2 data-closed:translate-x-full',
                        'border-edge',
                        panelClassName || 'bg-card text-ink',
                    )}
                >
                    {title && (
                        <div className="flex items-center justify-between gap-3 border-b-2 border-line px-5 py-3.5">
                            <DialogTitle className="pg-title text-lg">{title}</DialogTitle>
                            <button type="button" onClick={onClose} aria-label="Cerrar" className="pg-btn pg-btn-ghost pg-btn-icon pg-btn-sm">
                                <X size={18} aria-hidden="true" />
                            </button>
                        </div>
                    )}
                    {children}
                </DialogPanel>
            </div>
        </Dialog>
    );
}
