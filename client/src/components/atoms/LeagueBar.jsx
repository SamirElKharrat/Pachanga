import React, { useState } from 'react';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import { ChevronDown, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { Button, Dropdown, Segmented, SkeletonBlock, Tag, cx } from '../ui';

const LEAGUE_STATUS = { scheduled: 'Programada', live: 'En curso', finished: 'Finalizada' };

const ROUND_STATUS = {
    scheduled: { label: 'Programada' },
    live: { tone: 'success', label: 'En juego', dot: true },
    settled: { tone: 'info', label: 'Terminada' },
};

/** «10/10/2026 – 30/11/2026 · Finalizada» */
const leagueDetail = (l) => [
    [l.start_date, l.end_date].filter(Boolean).map(d => new Date(d).toLocaleDateString()).join(' – '),
    LEAGUE_STATUS[l.status] || LEAGUE_STATUS.scheduled,
].filter(Boolean).join(' · ');

/** Los años y las ligas de ese año. El año solo filtra la lista: la liga cambia al pulsarla. */
function LeagueList({ leagues, initialYear, league, onPick }) {
    const [year, setYear] = useState(initialYear);
    const years = [...new Set(leagues.filter(l => l.start_date).map(l => new Date(l.start_date).getFullYear()))].sort((a, b) => b - a);
    const shown = year ? leagues.filter(l => new Date(l.start_date).getFullYear() === year) : leagues;

    return (
        <>
            {years.length > 0 && (
                <Segmented
                    aria-label="Año"
                    className="self-start"
                    value={year}
                    onChange={setYear}
                    options={[{ value: null, label: 'Todas' }, ...years.map(y => ({ value: y, label: String(y) }))]}
                />
            )}
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label="Ligas">
                {shown.map(l => (
                    <li key={l.id}>
                        <button
                            type="button"
                            aria-current={l.id === league?.id || undefined}
                            onClick={() => onPick(l.id, year)}
                            className={cx(
                                'pg-focus flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[9px] border-0 px-2.5 py-1.5 text-left text-ink hover:bg-raised',
                                l.id === league?.id ? 'bg-raised' : 'bg-transparent',
                            )}
                        >
                            <span className="grid size-7 shrink-0 place-items-center">
                                {l.logo_url && (
                                    <img
                                        src={l.logo_url}
                                        alt=""
                                        className="size-7 object-contain pg-logo"
                                        onError={(e) => { e.currentTarget.hidden = true; }}
                                    />
                                )}
                            </span>
                            <span className="min-w-0">
                                <span className="block truncate text-sm font-bold">{l.name}</span>
                                <span className="block text-xs tabular-nums text-ink-soft">{leagueDetail(l)}</span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        </>
    );
}

/** El botón con el nombre de la liga, que abre la lista. */
function LeagueMenu({ leagues, year, league, onLeague }) {
    return (
        <Popover className="min-w-0 max-sm:w-full">
            <PopoverButton as={Button} className="max-w-full max-sm:w-full max-sm:justify-between" iconRight={<ChevronDown size={16} />}>
                <span className="truncate leading-normal">{league?.name || 'Elige liga'}</span>
            </PopoverButton>
            <PopoverPanel
                anchor={{ to: 'bottom start', gap: 8, padding: 12 }}
                className="pg-card z-[1060] flex w-80 max-w-[calc(100vw-24px)] flex-col gap-2 p-2.5 shadow-hard-sm outline-none"
            >
                {({ close }) => (
                    <LeagueList leagues={leagues} initialYear={year} league={league} onPick={(id, y) => { onLeague(id, y); close(); }} />
                )}
            </PopoverPanel>
        </Popover>
    );
}

/**
 * El icono pequeño del estado de una jornada, dentro de su opción.
 *
 * En juego lleva un punto verde y programada un reloj apagado. Una resuelta va sin
 * icono: es lo normal en una jornada pasada y no hace falta marcarlo. No hay
 * «cerrada»: por ahora las jornadas no tienen cierre.
 */
function RoundStatusIcon({ status }) {
    if (status === 'settled') return null;
    if (status === 'live') {
        return (
            <span
                aria-label="En juego"
                role="img"
                className="inline-block size-1.5 shrink-0 rounded-full bg-live shadow-[0_0_0_3px_color-mix(in_srgb,var(--pg-live)_22%,transparent)]"
            />
        );
    }
    return <Clock size={11} role="img" aria-label="Programada" className="shrink-0 text-ink-soft" />;
}

/** Flechas para la jornada anterior y la siguiente; el nombre abre la lista entera. */
function RoundStepper({ rounds, round, onRound }) {
    const i = rounds.indexOf(round);

    return (
        <div className="flex items-center gap-1">
            <Button icon={<ChevronLeft size={18} />} aria-label="Jornada anterior" disabled={i <= 0} onClick={() => onRound(rounds[i - 1].id)} />
            <Dropdown
                anchor="bottom"
                className="max-h-80! overflow-y-auto"
                items={rounds.map(r => ({
                    key: r.id,
                    label: `${r.name}${r.current ? ' (Actual)' : ''}`,
                    icon: <RoundStatusIcon status={r.status} />,
                    onClick: () => onRound(r.id),
                }))}
            >
                <Button variant="ghost" className="min-w-24 px-2! text-ink" title={round.stageLabel}>{round.name}</Button>
            </Dropdown>
            <Button icon={<ChevronRight size={18} />} aria-label="Jornada siguiente" disabled={i >= rounds.length - 1} onClick={() => onRound(rounds[i + 1].id)} />
        </div>
    );
}

/**
 * Qué liga y qué jornada estás mirando, en una línea. La usan Inicio y Predicciones.
 *
 * @param {Object} props
 * @param {Array<Object>} props.leagues - Todas tus ligas.
 * @param {number|null} props.year - Año elegido; `null`, todos.
 * @param {Object} [props.league] - La elegida.
 * @param {Function} props.onLeague - Recibe el `id` y el año que se estaba mirando (o `null`).
 * @param {Array<Object>} props.rounds - De utils/rounds.js, fetchLeagueRounds.
 * @param {Object} [props.round] - La elegida.
 * @param {Function} props.onRound - Recibe el `id`.
 * @param {React.ReactNode} [props.children] - Lo que va a la derecha, propio de cada pantalla.
 */
export default function LeagueBar({ leagues, year, league, onLeague, rounds, round, onRound, children }) {
    if (leagues.length === 0) return <SkeletonBlock className="m-3 h-10" />;

    const status = round && (ROUND_STATUS[round.status] || ROUND_STATUS.scheduled);

    return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 px-4 pb-3.5 pt-3">
            <LeagueMenu leagues={leagues} year={year} league={league} onLeague={onLeague} />
            {round && <RoundStepper rounds={rounds} round={round} onRound={onRound} />}
            {round && <Tag tone={status.tone} dot={status.dot}>{status.label}</Tag>}
            {children && <div className="ml-auto flex flex-wrap items-center">{children}</div>}
        </div>
    );
}
