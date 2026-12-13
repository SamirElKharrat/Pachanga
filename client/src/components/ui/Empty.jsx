import React from 'react';
import { Inbox } from 'lucide-react';
import { cx } from './cx';

/**
 * Empty — estado vacío.
 *
 * <Empty description="Todavía no hay novedades." />
 * <Empty icon={<Trophy />} description="Sin ligas" action={<Button>Crear</Button>} />
 *
 * @param {React.ReactNode} [description='Sin datos']
 * @param {React.ReactNode} [icon]
 * @param {React.ReactNode} [action]
 * @param {boolean} [compact]   menos aire (dentro de tablas y selects)
 */
export default function Empty({ description = 'Sin datos', icon, action, compact = false, className }) {
    return (
        <div className={cx('flex flex-col items-center gap-2 text-center text-ink-soft', compact ? 'py-4' : 'py-10', className)}>
            <span aria-hidden="true" className="inline-flex opacity-70">{icon || <Inbox size={compact ? 24 : 36} />}</span>
            <p className="m-0 text-sm">{description}</p>
            {action && <div className="mt-2">{action}</div>}
        </div>
    );
}
