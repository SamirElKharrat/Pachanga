import React from 'react';
import { Button, Empty } from '../../ui';

/**
 * Un hueco vacío explicado.
 *
 * Un cero no es un estado vacío: «0 % de acierto» y «esta liga no ha empezado» se ven
 * igual en pantalla y significan cosas opuestas. Cada sitio donde no hay nada que
 * enseñar dice por qué no lo hay, y cuando hay algo que hacer al respecto lleva el
 * botón para hacerlo.
 *
 * @param {Object} props
 * @param {string} props.title - Qué pasa, en una línea.
 * @param {string} [props.detail] - Por qué pasa.
 * @param {string} [props.actionLabel]
 * @param {Function} [props.onAction]
 */
function EmptyState({ title, detail, actionLabel, onAction }) {
    return (
        <Empty
            description={
                <>
                    <span className="block font-bold text-ink">{title}</span>
                    {detail && <span className="mx-auto mt-1.5 block max-w-[46ch] text-[13px] leading-relaxed">{detail}</span>}
                </>
            }
            action={actionLabel && onAction && <Button onClick={onAction}>{actionLabel}</Button>}
        />
    );
}

export default EmptyState;
