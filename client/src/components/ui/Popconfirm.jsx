import React from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { AlertTriangle } from 'lucide-react';
import Button from './Button';
import { cx } from './cx';

/**
 * Popconfirm — «¿Seguro?» pegado al botón que lo abre (Headless UI Popover).
 *
 * <Popconfirm title="¿Borrar la liga?" description="No se puede deshacer." danger onConfirm={borrar}>
 *   <Button variant="danger" icon={<Trash2 size={16} />}>Borrar</Button>
 * </Popconfirm>
 *
 * @param {React.ReactElement} children   el disparador: un Button del kit (o cualquier elemento que acepte ref)
 * @param {React.ReactNode} title
 * @param {React.ReactNode} [description]
 * @param {() => void|Promise} onConfirm  si devuelve promesa, el botón espera
 * @param {() => void} [onCancel]
 * @param {string} [okText='Sí'] @param {string} [cancelText='No']
 * @param {boolean} [danger]              botón de confirmar en rojo
 * @param {'top'|'bottom'|'left'|'right'} [placement='top']
 * @param {boolean} [disabled]            no abre: hace clic normal
 *
 */
export default function Popconfirm({
    children, title, description, onConfirm, onCancel, okText = 'Sí', cancelText = 'No',
    danger = false, placement = 'top', disabled = false,
}) {
    const [busy, setBusy] = React.useState(false);
    if (disabled) return children;
    return (
        <Popover className="relative inline-flex">
            <PopoverButton as={React.Fragment}>{children}</PopoverButton>
            <PopoverPanel
                anchor={{ to: placement, gap: 8 }}
                transition
                className="pg-card z-[1065] w-72 max-w-[calc(100vw-24px)] p-4 text-sm transition duration-100 data-closed:opacity-0 motion-reduce:transition-none"
            >
                {({ close }) => (
                    <div role="alertdialog" aria-label={typeof title === 'string' ? title : undefined}>
                        <div className="flex gap-2.5">
                            <AlertTriangle size={18} aria-hidden="true" className={cx('mt-0.5 shrink-0', danger ? 'text-danger' : 'text-warning')} />
                            <div className="min-w-0">
                                <p className="m-0 font-bold text-ink">{title}</p>
                                {description && <p className="m-0 mt-1 text-ink-soft">{description}</p>}
                            </div>
                        </div>
                        <div className="mt-3 flex justify-end gap-2">
                            <Button size="sm" variant="ghost" onClick={() => { onCancel?.(); close(); }}>{cancelText}</Button>
                            <Button
                                size="sm"
                                variant={danger ? 'danger' : 'primary'}
                                loading={busy}
                                onClick={async () => {
                                    try { setBusy(true); await onConfirm?.(); } finally { setBusy(false); close(); }
                                }}
                            >
                                {okText}
                            </Button>
                        </div>
                    </div>
                )}
            </PopoverPanel>
        </Popover>
    );
}
