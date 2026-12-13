import React from 'react';
import { cx } from '../ui';

/** Donde se ven los partidos en directo. */
const LIVE_URL = 'https://www.twitch.tv/caedrel';

/**
 * Formats match date into friendly labels like 'HOY', 'MAÑANA' or day/month string.
 *
 * @param {string} dateStr - ISO date string of the match.
 * @returns {{label: string, time: string, soon: boolean}} `soon`: hoy o mañana, va en color.
 */
const getMatchTimeInfo = (dateStr) => {
    const matchDate = new Date(dateStr);
    const now = new Date();

    const isToday = matchDate.getDate() === now.getDate() &&
        matchDate.getMonth() === now.getMonth() &&
        matchDate.getFullYear() === now.getFullYear();

    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    const isTomorrow = matchDate.getDate() === tomorrow.getDate() &&
        matchDate.getMonth() === tomorrow.getMonth() &&
        matchDate.getFullYear() === tomorrow.getFullYear();

    const time = matchDate.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

    if (isToday) return { label: 'HOY', time, soon: true };
    if (isTomorrow) return { label: 'MAÑANA', time, soon: true };
    const label = matchDate.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }).toUpperCase();
    return { label, time, soon: false };
};

/** El logo de un equipo; si no tiene o no carga, nada (el nombre va siempre al lado). */
const TeamLogo = ({ team, className }) => (team?.logo_url
    ? (
        <img
            src={team.logo_url}
            alt=""
            className={cx('pg-crest shrink-0 object-contain', className)}
            onError={(e) => { e.currentTarget.hidden = true; }}
        />
    )
    : null);

/** Un equipo del partido: escudo y siglas. */
function MatchTeam({ team, right = false }) {
    return (
        <span className={cx('flex min-w-0 flex-1 items-center gap-1.5', right && 'flex-row-reverse')} title={team?.name}>
            <TeamLogo team={team} className="size-[22px]" />
            <span className="pg-title truncate text-base leading-none">{team?.acronym || team?.name}</span>
        </span>
    );
}

/**
 * La tarjeta de un partido de la fila de Próximos Partidos: lisa, con una pegatina
 * torcida asomando por arriba. Amarilla si se está jugando («EN VIVO»); si no, con el
 * día y la hora, en crema los de hoy y mañana y apagada los demás. La pegatina
 * sobresale unos 12px: la fila que la contenga tiene que dejarle ese hueco.
 *
 * El partido no trae marcador en directo (el resultado se guarda al acabar): en el
 * centro va «VS», donde iría el marcador si algún día llega.
 *
 * Vive aparte de NextGames porque también la usa la portada, que no tiene sesión:
 * misma tarjeta, distinto destino al pulsarla. Por eso el `onClick` lo decide
 * quien la pinta. Menos en los que se están jugando: esos llevan siempre al directo.
 *
 * @param {Object} props
 * @param {Object} props.match - Partido con `date`, `status` y `Teams`.
 * @param {Function} [props.onClick]
 * @param {number} [props.tabIndex] - -1 en la copia de la marquesina.
 */
export default function MatchCard({ match, onClick, tabIndex }) {
    const isLive = match.status === 'live';
    const { label, time, soon } = getMatchTimeInfo(match.date);
    const [a, b] = match.Teams || [];
    const Tag = isLive ? 'a' : onClick ? 'button' : 'div';
    const props = isLive
        ? { href: LIVE_URL, target: '_blank', rel: 'noopener noreferrer', title: 'Ver en Twitch', tabIndex }
        : onClick ? { type: 'button', onClick, tabIndex } : {};

    return (
        <Tag
            {...props}
            className={cx(
                'pg-card pg-focus relative flex min-h-[54px] w-[220px] shrink-0 p-0 text-left font-body text-ink no-underline shadow-hard-sm',
                (isLive || onClick) && 'pg-card-hover cursor-pointer',
            )}
        >
            <span
                className={cx(
                    'absolute -top-3 left-1/2 flex -translate-x-1/2 -rotate-3 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 py-1 text-[11px] font-extrabold leading-none tabular-nums',
                    isLive && 'bg-accent text-on-accent shadow-[2px_2px_0_var(--pg-shadow-b)]',
                    !isLive && (soon ? 'bg-ink text-card' : 'bg-line text-ink'),
                )}
            >
                {isLive
                    ? <><span className="pg-live-dot size-1.5 bg-current" aria-hidden="true" />EN VIVO</>
                    : `${label} · ${time}`}
            </span>
            <span className="flex min-w-0 flex-1 items-center justify-between gap-1.5 px-2.5">
                <MatchTeam team={a} />
                <span className="pg-title shrink-0 text-[13px] leading-none text-primary-ink">VS</span>
                <MatchTeam team={b} right />
            </span>
        </Tag>
    );
}
