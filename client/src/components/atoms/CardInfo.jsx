import React from 'react';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { Button, Card, Tag, Text, Title } from '../ui';

/** Estado de la liga → tono y texto de la etiqueta. */
const STATUS = {
    finished: { tone: 'warning', label: 'Finalizada' },
    live: { tone: 'success', label: 'En curso', dot: true },
    scheduled: { label: 'Programada' },
};

/**
 * A reusable card component for displaying entity information (e.g., Leagues).
 * 
 * @param {Object} props - Component props.
 * @param {string} props.title - The title of the card.
 * @param {string} [props.type] - Optional subtitle or type.
 * @param {string} [props.description] - Optional description text.
 * @param {string} [props.image] - URL for the thumbnail image.
 * @param {Object} [props.date] - Date information object.
 * @param {string[]} [props.date.dates] - Array of ISO date strings.
 * @param {string} [props.status] - Status of the league ('finished', 'live', 'scheduled').
 * @param {Function} [props.onAction] - Callback for the primary button.
 * @param {string} [props.actionText] - Label for the primary button.
 * @returns {React.ReactElement} The rendered CardInfo component.
 */
const CardInfo = ({
    title,
    type,
    description,
    image,
    date,
    status,
    onAction,
    actionText
}) => {
    const st = status && (STATUS[status] || STATUS.scheduled);

    return (
        <Card as="article" hover className="flex flex-col" bodyClassName="flex flex-1 flex-col gap-4">
            {image && (
                <div className="grid h-30 place-items-center rounded-[12px] border-2 border-line bg-raised p-4">
                    <img
                        src={image}
                        alt=""
                        className="max-h-22 max-w-full object-contain pg-logo"
                    />
                </div>
            )}

            <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                    <Title level={4} as="h2" className="min-w-0 flex-1 break-words">{title}</Title>
                    {st && <Tag tone={st.tone} dot={st.dot} className="shrink-0">{st.label}</Tag>}
                </div>

                {type && <Text tone="soft" size="sm">{type}</Text>}

                {date?.dates?.length > 0 && (
                    <div className="flex items-center gap-2 text-[13px] tabular-nums text-ink-soft">
                        <CalendarDays size={16} aria-hidden="true" className="shrink-0 text-primary-ink" />
                        <span>
                            {date.dates.map(d => new Date(d).toLocaleDateString('es-ES', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric'
                            })).join(' – ')}
                        </span>
                    </div>
                )}

                {description && <p className="m-0 line-clamp-3 text-[13px] text-ink-soft">{description}</p>}
            </div>

            {onAction && (
                <Button variant="primary" block className="mt-auto" icon={<ArrowRight size={16} />} onClick={onAction}>
                    {actionText}
                </Button>
            )}
        </Card>
    );
};

export default CardInfo;
