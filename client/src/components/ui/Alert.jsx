import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cx } from './cx';

/**
 * Alert — aviso en línea.
 *
 * <Alert tone="warning" title="Los registros están cerrados" />
 * <Alert tone="danger" title="No se pudo guardar" description={error.message} closable onClose={…} />
 *
 * @param {'info'|'success'|'warning'|'danger'} [tone='info']
 * @param {React.ReactNode} title
 * @param {React.ReactNode} [description]
 * @param {React.ReactNode|false} [icon]   false para quitarlo
 * @param {React.ReactNode} [action]       botón a la derecha
 * @param {boolean} [closable] @param {Function} [onClose]
 */
const ICON = { info: Info, success: CheckCircle2, warning: AlertTriangle, danger: XCircle };
const TONE = { info: 'pg-tone-info', success: 'pg-tone-success', warning: 'pg-tone-warning', danger: 'pg-tone-danger' };

export default function Alert({ tone = 'info', title, description, icon, action, closable = false, onClose, className }) {
    const Icon = ICON[tone] || Info;
    return (
        <div
            role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
            className={cx(
                TONE[tone],
                'flex items-start gap-3 rounded-[12px] border-2 border-(--tone) bg-[color-mix(in_srgb,var(--tone)_12%,transparent)] p-3 text-sm text-ink',
                className,
            )}
        >
            {icon !== false && <span aria-hidden="true" className="mt-0.5 inline-flex shrink-0 text-(--tone)">{icon || <Icon size={18} />}</span>}
            <div className="min-w-0 flex-1">
                {title && <p className="m-0 font-bold">{title}</p>}
                {description && <div className="mt-0.5 text-ink-soft">{description}</div>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
            {closable && (
                <button type="button" onClick={onClose} aria-label="Cerrar aviso" className="pg-btn pg-btn-ghost pg-btn-icon pg-btn-sm -my-1">
                    <X size={16} aria-hidden="true" />
                </button>
            )}
        </div>
    );
}
