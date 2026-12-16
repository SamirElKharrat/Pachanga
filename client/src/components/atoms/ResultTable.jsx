import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react';
import { Button, Empty, Tag, Tooltip, cx } from '../ui';
import TeamCrest from './TeamCrest';

const PAGE_SIZE = 5;

const OUTCOME_CONFIG = {
    correct: { label: 'Acertado', tone: 'pleno', box: 'border-pleno/45 bg-pleno/8' },
    partial: { label: 'Parcial', tone: 'acierto', box: 'border-acierto/45 bg-acierto/8' },
    wrong: { label: 'Fallido', tone: 'fallo', box: 'border-fallo/40 bg-fallo/6' },
    nopred: { label: 'Sin predicción', tone: undefined, box: 'border-line' },
};

/**
 * Helper to format result based on winner and original team ordering.
 * If the winner is Team 1, score shows as "Winner-Loser" (e.g. 3-0).
 * If the winner is Team 2, score shows as "Loser-Winner" (e.g. 0-3).
 */
const getFormattedResult = (resultStr, isTeam1Winner) => {
    if (!resultStr || !resultStr.includes('-')) return resultStr || '–';
    return isTeam1Winner ? resultStr : resultStr.split('-').reverse().join('-');
};

/**
 * Reusable helper component to render team avatar and trophy.
 */
const TeamAvatar = ({ team, isWinner }) => (
    <Tooltip title={team?.name}>
        <span className="relative inline-flex shrink-0">
            <TeamCrest team={team} className={isWinner ? 'size-9' : 'size-[30px] opacity-40'} />
            {isWinner && (
                <span className="absolute -top-1.5 -right-1.5 grid size-[18px] place-items-center rounded-full border border-edge bg-accent text-on-accent">
                    <Trophy size={10} role="img" aria-label="Ganador" />
                </span>
            )}
        </span>
    </Tooltip>
);

/**
 * Shows the user's prediction history for matches that already have results.
 *
 * Props:
 *  - results: Array of result objects { match_id, winner, result (score string) }
 *  - matches: Array of match objects that have a result, each with Teams[] populated
 *  - userPredictions: Array of the current user's predictions { match_id, winner, description }
 */
const ResultTable = ({ results, matches, userPredictions = [] }) => {
    const [page, setPage] = useState(0);

    const rows = useMemo(() => {
        return matches
            .map(match => {
                const result = results.find(r => r.match_id === match.id);
                if (!result) return null;

                const pred = userPredictions.find(p => p.match_id === match.id);

                let outcome = 'nopred';
                if (pred) {
                    const correctWinner = result.winner === pred.winner;
                    const correctScore = result.result === pred.description;
                    if (correctWinner && correctScore) outcome = 'correct';
                    else if (correctWinner) outcome = 'partial';
                    else outcome = 'wrong';
                }

                const predictedTeam = pred?.winner
                    ? match.Teams.find(t => t.id === pred.winner)
                    : null;

                const team1 = match.Teams?.[0] || null;
                const team2 = match.Teams?.[1] || null;
                const isTeam1Winner = team1?.id === result.winner;

                return { key: match.id, match, result, pred, predictedTeam, outcome, team1, team2, isTeam1Winner };
            })
            .filter(Boolean)
            .reverse();
    }, [results, matches, userPredictions]);

    const totalPages = Math.ceil(rows.length / PAGE_SIZE);
    const pageRows = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    if (rows.length === 0) {
        return <Empty description="Aún no hay resultados disponibles para esta liga." />;
    }

    return (
        <div>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {pageRows.map(row => {
                    const cfg = OUTCOME_CONFIG[row.outcome];
                    return (
                        <li
                            key={row.key}
                            className={cx('flex items-center justify-between gap-3 rounded-[12px] border-2 px-3 py-2.5', cfg.box)}
                        >
                            <div className="flex min-w-0 items-center gap-2">
                                <TeamAvatar team={row.team1} isWinner={row.isTeam1Winner} />
                                <b className="min-w-12 text-center text-[15px] font-extrabold tracking-wide tabular-nums">
                                    {getFormattedResult(row.result.result, row.isTeam1Winner)}
                                </b>
                                <TeamAvatar team={row.team2} isWinner={!row.isTeam1Winner} />
                                <span className="min-w-0 flex-1 truncate text-xs text-ink-soft">
                                    {row.team1?.name} vs {row.team2?.name}
                                </span>
                            </div>

                            <div className="flex shrink-0 flex-col items-end gap-1">
                                <Tag tone={cfg.tone}>{cfg.label}</Tag>
                                <span className="text-xs font-semibold tabular-nums text-ink-soft">
                                    {row.outcome === 'nopred' ? '—' : `+${row.pred?.points || 0} pts`}
                                </span>
                            </div>
                        </li>
                    );
                })}
            </ul>

            {totalPages > 1 && (
                <nav aria-label="Páginas del historial" className="mt-3.5 flex items-center justify-between border-t border-line pt-3">
                    <Button
                        variant="ghost"
                        icon={<ChevronLeft size={18} />}
                        aria-label="Página anterior"
                        disabled={page === 0}
                        onClick={() => setPage(p => p - 1)}
                    />

                    <div className="flex flex-wrap items-center justify-center">
                        {Array.from({ length: totalPages }).map((_, i) => (
                            <button
                                key={i}
                                type="button"
                                aria-label={`Página ${i + 1}`}
                                aria-current={i === page ? 'page' : undefined}
                                onClick={() => setPage(i)}
                                className="pg-focus grid h-11 min-w-6 cursor-pointer place-items-center rounded-[8px] border-0 bg-transparent p-0"
                            >
                                <span
                                    className={cx(
                                        'block h-2 rounded-full transition-[width,background-color] motion-reduce:transition-none',
                                        i === page ? 'w-5 bg-primary' : 'w-2 bg-pendiente',
                                    )}
                                />
                            </button>
                        ))}
                    </div>

                    <Button
                        variant="ghost"
                        icon={<ChevronRight size={18} />}
                        aria-label="Página siguiente"
                        disabled={page >= totalPages - 1}
                        onClick={() => setPage(p => p + 1)}
                    />
                </nav>
            )}
        </div>
    );
};

export default ResultTable;
