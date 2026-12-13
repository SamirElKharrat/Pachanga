import React from 'react';
import { Empty, cx } from '../ui';
import TeamCrest from './TeamCrest';

/** Un equipo de la apuesta: con borde el elegido, apagado el otro. */
const BetTeam = ({ team, picked }) => (
    <span
        title={team?.name}
        className={cx(
            'grid size-12 shrink-0 place-items-center rounded-[10px] border-2 bg-raised',
            picked ? 'border-accent' : 'border-transparent opacity-35',
        )}
    >
        <TeamCrest team={team} className="size-9" />
    </span>
);

/**
 * Component for displaying a table of user predictions for a set of matches.
 *
 * @param {Object} props - Component props.
 * @param {Array} props.result - User predictions array.
 * @param {Array} props.matches - List of matches involved.
 * @returns {React.ReactElement} The PredictionTable component.
 */
const PredictionTable = ({ result, matches }) => {
    if (matches.length === 0) return <Empty description="No hay predicciones para mostrar." />;

    return (
        <ul className="m-0 list-none divide-y divide-line p-0">
            {matches.map(match => {
                const prediction = result?.find(pred => pred.match_id === match.id);
                const [team1, team2] = match.Teams;
                const picked = match.Teams.find(t => t.id === prediction?.winner);

                return (
                    <li key={match.id} className="flex items-center gap-3 py-2.5">
                        <div className="flex flex-1 items-center justify-center gap-5">
                            <BetTeam team={team1} picked={Boolean(picked) && picked.id === team1?.id} />
                            <span className="w-8 text-center text-[13px] font-bold text-ink-soft">VS</span>
                            <BetTeam team={team2} picked={Boolean(picked) && picked.id === team2?.id} />
                        </div>
                        <div className="min-w-15 text-right">
                            {picked && <span className="sr-only">Elegiste {picked.name}</span>}
                            {prediction?.description && (
                                <span className="text-lg font-extrabold tracking-wide tabular-nums text-primary-ink">
                                    {prediction.description}
                                </span>
                            )}
                        </div>
                    </li>
                );
            })}
        </ul>
    );
};

export default PredictionTable;
