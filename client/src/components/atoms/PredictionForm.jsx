import React, { useState, useEffect } from 'react';
import { Skeleton, cx } from '../ui';
import Coin from './Coin';
import PenMark from './PenMark';
import TeamCrest from './TeamCrest';

/**
 * Los marcadores de cada formato, con los mapas del ganador delante. Se enseñan igual
 * debajo de los dos equipos: son los de quien gana, esté a la izquierda o a la derecha.
 */
const SCORES = {
    BO3: ['2-0', '2-1'],
    BO5: ['3-0', '3-1', '3-2'],
};

/** El radio nativo que hay debajo de cada casilla: ocupa toda su superficie. */
const RADIO = 'peer absolute inset-0 m-0 size-full cursor-pointer opacity-0';

/** Lo común a las casillas: borde, hover y foco del radio de debajo. */
const BOX = cx(
    'rounded-[10px] border-2 transition-colors motion-reduce:transition-none peer-hover:border-edge',
    'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-ink',
);

/** Un marcador: su casilla y, si es el elegido, el círculo de boli. */
function ScoreCell({ name, text, label, checked, onPick }) {
    return (
        <label className="relative m-0 block min-w-0 flex-1 cursor-pointer">
            <input type="radio" name={name} checked={checked} onChange={onPick} aria-label={label} className={RADIO} />
            <span
                aria-hidden="true"
                className={cx(BOX, 'grid h-11 place-items-center border-line bg-field text-sm font-extrabold tabular-nums text-ink @md:text-[15px]')}
            >
                {text}
            </span>
            {checked && <PenMark kind="circle" />}
        </label>
    );
}

/**
 * Un equipo: pulsarlo es decir que gana. El elegido se pone amarillo; el otro se
 * apaga, con la X de boli sobre el escudo.
 */
function TeamPick({ team, name, picked, lost, onPick, end = false }) {
    return (
        <label title={team.name} className="relative m-0 block min-w-0 cursor-pointer">
            <input type="radio" name={name} checked={picked} onChange={onPick} aria-label={`Gana ${team.name}`} className={RADIO} />
            <span
                aria-hidden="true"
                className={cx(
                    BOX,
                    'flex h-14 items-center justify-center gap-2 px-2 @md:gap-2.5 @md:px-3',
                    end && 'flex-row-reverse',
                    picked ? 'border-edge bg-accent text-on-accent' : 'border-line bg-field',
                    !picked && (lost ? 'text-ink-soft' : 'text-ink'),
                )}
            >
                <span className="relative shrink-0">
                    <TeamCrest team={team} decorative className={cx('size-8 @md:size-9', lost && 'opacity-45')} />
                    {lost && <PenMark kind="cross" />}
                </span>
                <span className="line-clamp-2 min-w-0 text-sm font-extrabold leading-tight">
                    {/* En estrecho no cabe el nombre entero sin partirlo: van las siglas. */}
                    <span className="@md:hidden">{team.acronym || team.name}</span>
                    <span className="hidden @md:inline">{team.name}</span>
                </span>
            </span>
        </label>
    );
}

/**
 * Un partido: los dos equipos enfrentados, los marcadores de cada uno debajo y la moneda.
 *
 * Un marcador dice también quién gana, así que elegirlo marca a su equipo. Pulsar el
 * equipo elige solo ganador.
 */
function MatchPick({ match, winner, score, onWinner, onScore }) {
    const [first, second] = match.Teams;
    const needsScore = match.format !== 'BO1';
    const done = Boolean(winner) && (!needsScore || Boolean(score));

    let status = needsScore ? 'Elige ganador y marcador' : 'Elige ganador';
    if (done) status = 'Listo, sin enviar';
    else if (winner) status = 'Falta el marcador';

    return (
        <fieldset className="@container m-0 min-w-0 rounded-[12px] border-2 border-line p-3">
            <legend className="sr-only">{first.name} contra {second.name}, {match.format}</legend>

            <div role="radiogroup" aria-label="Ganador" className="relative grid grid-cols-2 gap-6">
                {[first, second].map((team, i) => (
                    <TeamPick
                        key={team.id}
                        team={team}
                        name={`winner-${match.id}`}
                        picked={winner === team.id}
                        lost={Boolean(winner) && winner !== team.id}
                        onPick={() => onWinner(team.id)}
                        end={i === 1}
                    />
                ))}
                <span aria-hidden="true" className="pg-title absolute left-1/2 top-1/2 -translate-1/2 text-[11px] leading-none text-ink-soft [[data-event=msi]_&]:text-[9px]">VS</span>
            </div>

            {needsScore && (
                <div role="radiogroup" aria-label="Marcador" className="mt-2.5 grid grid-cols-2 gap-6">
                    {[first, second].map(team => (
                        <div key={team.id} className="flex min-w-0 gap-1.5 @md:gap-2">
                            {SCORES[match.format].map(option => (
                                <ScoreCell
                                    key={option}
                                    name={`score-${match.id}`}
                                    text={option}
                                    label={`${team.name} gana ${option}`}
                                    checked={winner === team.id && score === option}
                                    onPick={() => onScore(team.id, option)}
                                />
                            ))}
                        </div>
                    ))}
                </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <Coin
                    teams={match.Teams}
                    onSuccess={(sideName) => {
                        const team = match.Teams.find(t => t.name === sideName);
                        if (team) onWinner(team.id);
                    }}
                />
                <span className={cx('text-xs font-semibold', done ? 'text-pleno' : 'text-ink-soft')}>
                    {match.format} · {status}
                </span>
            </div>
        </fieldset>
    );
}

/**
 * Los partidos de la jornada, para rellenar.
 *
 * Solo recoge lo que se elige: no envía nada. La jornada se manda entera —partidos y
 * preguntas a la vez— y eso solo puede orquestarlo quien ve las dos cosas, que es
 * Prediction.jsx. Si el envío viviera aquí, «todo junto» sería imposible de
 * garantizar.
 *
 * @param {Object} props - Component props.
 * @param {Array} props.data - The list of matches to predict.
 * @param {Function} props.onChange - Recibe { done, total, payload } cada vez que
 *   cambia algo. `payload` es lo que hay que mandar a /predictions/set.
 * @returns {React.ReactElement} The PredictionForm component.
 */
export default function PredictionForm({ data, onChange }) {
    const [selectedTeams, setSelectedTeams] = useState({});
    const [selectedResults, setSelectedResults] = useState({});

    /**
     * Handles selecting a team for a specific match. El marcador que hubiera se queda
     * (se guarda visto desde el ganador), así que su círculo pasa al otro lado.
     * @param {number} teamId - The selected team's ID.
     * @param {number} matchId - The match ID.
     */
    const handleTeamSelect = (teamId, matchId) => {
        setSelectedTeams(prev => ({
            ...prev,
            [matchId]: teamId
        }));
    };

    /** Elegir un marcador elige también a quien lo gana. */
    const handleScoreSelect = (teamId, score, matchId) => {
        handleTeamSelect(teamId, matchId);
        setSelectedResults(prev => ({ ...prev, [matchId]: score }));
    };

    /**
     * Informa hacia arriba de lo que hay relleno y de lo que habría que enviar.
     *
     * Un partido está completo cuando tiene ganador y —salvo en BO1, que no lo
     * lleva— marcador.
     */
    useEffect(() => {
        if (!onChange) return;

        const complete = data.filter(match =>
            selectedTeams[match.id] && (match.format === 'BO1' || selectedResults[match.id])
        );

        onChange({
            done: complete.length,
            total: data.length,
            payload: complete.map(match => ({
                match_id: match.id,
                winner: selectedTeams[match.id],
                description: match.format === 'BO1' ? '1-0' : selectedResults[match.id],
                type: 'score'
            }))
        });
    }, [selectedTeams, selectedResults, data, onChange]);

    return (
        <Skeleton loading={data.length === 0}>
            <div className="flex flex-col gap-3">
                {data.map((match) => (
                    <MatchPick
                        key={match.id}
                        match={match}
                        winner={selectedTeams[match.id]}
                        score={selectedResults[match.id]}
                        onWinner={(teamId) => handleTeamSelect(teamId, match.id)}
                        onScore={(teamId, score) => handleScoreSelect(teamId, score, match.id)}
                    />
                ))}
            </div>
        </Skeleton>
    );
}
