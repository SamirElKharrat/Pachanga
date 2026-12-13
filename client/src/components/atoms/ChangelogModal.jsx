import React from 'react';
import { FileText } from 'lucide-react';
import { Modal, Skeleton, Empty, Tag } from '../ui';

/**
 * Cómo se pinta cada clase de cambio.
 *
 * Los tonos son los semánticos de la casa —el verde del acierto, el ámbar del
 * aviso, el azul de la información— y no una paleta nueva: la etiqueta tiene que
 * significar lo mismo aquí que en el resto de la web.
 */
const KINDS = {
    new:    { label: 'Nuevo',   tone: 'success' },
    fix:    { label: 'Arreglo', tone: 'warning' },
    change: { label: 'Cambio',  tone: 'info' },
};

/**
 * Agrupa las líneas por versión, conservando el orden en que llegan.
 *
 * El servidor ya las manda ordenadas —lo más reciente primero, y dentro de una
 * versión el orden en que se escribieron—, así que aquí no se reordena nada: hacerlo
 * sería tener dos criterios que se pueden contradecir.
 *
 * @param {Array} entries
 * @returns {Array<{version: string, date: string, changes: Array}>}
 */
const groupByVersion = (entries) => {
    const out = [];
    // No basta con el valor por defecto del parámetro: ese solo salta con `undefined`.
    // Si la petición trae otra cosa —un objeto de error, null—, iterarla tumbaría la
    // página entera por no poder pintar una ventana de novedades.
    if (!Array.isArray(entries)) return out;

    for (const entry of entries) {
        let group = out.find(g => g.version === entry.version);
        if (!group) {
            group = { version: entry.version, date: entry.release_date, changes: [] };
            out.push(group);
        }
        group.changes.push(entry);
    }
    return out;
};

/** «agosto 2026». En minúscula, que es como se escribe en castellano. */
const monthYear = (value) => {
    const d = new Date(value);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
};

/**
 * Las novedades de la web.
 *
 * No sabe nada de versiones por su cuenta: pinta lo que le den. Lo que se enseña se
 * escribe desde el panel de administración, en Novedades.
 *
 * @param {Object} props
 * @param {boolean} props.open
 * @param {Function} props.onClose
 * @param {Array} props.entries - Las líneas, ya ordenadas por el servidor.
 * @param {boolean} props.loading
 */
export default function ChangelogModal({ open, onClose, entries = [], loading = false }) {
    const releases = groupByVersion(entries);

    return (
        <Modal open={open} onClose={onClose} title="Novedades" icon={<FileText size={18} />} width="md" scrollBody>
            {loading ? <Skeleton lines={4} /> : releases.length === 0 ? (
                <Empty description="Todavía no hay novedades que contar." />
            ) : releases.map((release, i) => (
                <section key={release.version} className={i === 0 ? 'pb-5 pt-1' : 'border-t-2 border-line py-5'}>
                    <div className="mb-3 flex items-baseline gap-2.5">
                        <h3 className="pg-title text-base text-primary-ink">{release.version}</h3>
                        <span className="text-xs text-ink-soft">
                            {i === 0 ? 'versión actual' : monthYear(release.date)}
                        </span>
                    </div>
                    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                        {release.changes.map(change => {
                            const kind = KINDS[change.kind] ?? KINDS.change;
                            return (
                                <li key={change.id} className="flex items-start gap-2.5">
                                    <Tag tone={kind.tone} className="mt-px shrink-0 text-[10px] leading-4">{kind.label}</Tag>
                                    <span className="text-[13px] leading-normal text-ink">{change.text}</span>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            ))}
        </Modal>
    );
}
