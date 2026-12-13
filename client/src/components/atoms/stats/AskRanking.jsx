import React, { useState } from 'react';
import { cx } from '../../ui';
import { Cap, Panel } from './parts';
import { LAST, nf } from './rounds';

const ROW = 42;

/** «Ana», «Ana y tú», «Ana, Bruno y tú». */
const join = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`);

/**
 * Las preguntas que se pueden hacer con los datos del ámbito. `of(p)` da el valor de un
 * jugador, o null si no entra en ese ranking.
 */
function questionsFor(rounds, matches) {
    const row = (p) => rounds.byId[p.user.id];
    const pct = (v) => `${nf(v * 100)} %`;
    const { units, unit } = rounds;
    const n = rounds.labels.length;
    const over = `de ${matches} partidos`;
    return [
        { key: 'marcador', ask: '¿Quién clava marcadores?', of: p => p.accuracy, show: pct, you: 'Tienes la mejor puntería', one: 'tiene la mejor puntería', how: `Ganador y marcador exactos, ${over}` },
        { key: 'ganador', ask: '¿Quién acierta más?', of: p => p.partialAccuracy, show: pct, you: 'Eres quien más ganadores acierta', one: 'es quien más ganadores acierta', how: `Ganadores acertados, ${over}` },
        { key: 'primero', ask: '¿Quién va primero?', of: p => p.pointsOfficial, show: v => nf(v), you: 'Vas en cabeza', one: 'va en cabeza', how: 'Puntos en total' },
        rounds.even && n > LAST && { key: 'racha', ask: '¿Quién está en racha?', of: p => row(p)?.last ?? null, show: v => nf(v, 1), you: 'Nadie suma más que tú ahora mismo', one: 'es quien más suma ahora mismo', how: `Puntos por ${unit} en las ${LAST} últimas` },
        n > 1 && { key: 'jornadas', ask: `¿Quién gana más ${units}?`, of: p => row(p)?.won ?? null, show: v => nf(v), you: `Eres quien más ${units} gana`, one: `es quien más ${units} gana`, how: `Veces que nadie hizo más puntos, de ${n}. Los empates cuentan para todos` },
        rounds.even && n >= LAST && { key: 'regular', ask: '¿Quién es más regular?', of: p => (p.participation >= 0.5 ? row(p)?.spread ?? null : null), show: v => `±${nf(v, 1)}`, low: true, you: 'Eres quien menos se mueve', one: 'es quien menos se mueve', how: `Cuánto se aparta de su media cada ${unit}: menos es más regular. Solo quien ha votado al menos la mitad` },
        { key: 'preguntas', ask: '¿Y en las preguntas?', of: p => p.questionAccuracy, show: pct, you: 'Eres el oráculo', one: 'es el oráculo', how: 'Preguntas acertadas, sobre todas las que hubo' },
    ].filter(Boolean);
}

/**
 * «Pregunta y te contesta»: se toca una pregunta y el ranking se recoloca. Quien mira
 * sale siempre en el color principal.
 */
export default function AskRanking({ players, rounds, matches, meId, onRival }) {
    const questions = questionsFor(rounds, matches).filter(q => players.some(p => q.of(p) !== null));
    const [key, setKey] = useState('marcador');
    const q = questions.find(x => x.key === key) || questions[0];

    const value = (p) => q.of(p);
    const list = players.filter(p => value(p) !== null).sort((a, b) => (q.low ? value(a) - value(b) : value(b) - value(a)));
    // Se compara lo que se lee: dos «67 %» son un empate aunque difieran en milésimas.
    const text = (p) => q.show(value(p));
    const places = {};
    list.forEach((p, i) => { places[p.user.id] = i && text(p) === text(list[i - 1]) ? places[list[i - 1].user.id] : i + 1; });
    const first = list.filter(p => places[p.user.id] === 1);
    const max = Math.max(...list.map(value)) || 1;

    const answer = first.length === list.length && list.length > 1 ? 'Empate entre todos'
        : first.length > 1 ? `Empate entre ${join([...first].sort((a, b) => Number(a.user.id === meId) - Number(b.user.id === meId)).map(p => (p.user.id === meId ? 'tú' : p.user.username)))}`
            : first[0].user.id === meId ? q.you : `${first[0].user.username} ${q.one}`;

    return (
        <Panel>
            <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Preguntas">
                {questions.map(x => (
                    <button
                        key={x.key}
                        type="button"
                        aria-pressed={x.key === q.key}
                        onClick={() => setKey(x.key)}
                        className={cx(
                            'pg-focus min-h-11 cursor-pointer rounded-[9px] border-2 px-3.5 py-1.5 font-body text-sm font-semibold',
                            x.key === q.key ? 'border-accent bg-accent text-on-accent' : 'border-line bg-raised text-ink hover:border-ink-soft',
                        )}
                    >
                        {x.ask}
                    </button>
                ))}
            </div>

            <p className="pg-title m-0 text-[clamp(20px,2.6vw,27px)] leading-tight text-ink" aria-live="polite">{answer}</p>
            <Cap className="mt-1 !text-sm">{q.how}</Cap>

            <ol className="relative m-0 mt-4 list-none p-0" style={{ height: list.length * ROW }}>
                {/* El orden del HTML no cambia: solo se mueve cada fila, y así se ve recolocarse. */}
                {players.filter(p => places[p.user.id]).map(p => {
                    const me = p.user.id === meId;
                    const at = list.indexOf(p);
                    const Row = me ? 'div' : 'button';
                    return (
                        <li
                            key={p.user.id}
                            className="absolute inset-x-0 top-0 transition-transform duration-450 ease-out motion-reduce:transition-none"
                            style={{ transform: `translateY(${at * ROW}px)`, height: ROW }}
                        >
                            <Row
                                {...(me ? {} : { type: 'button', onClick: () => onRival(p.user.id), title: `Cara a cara con ${p.user.username}` })}
                                className={cx(
                                    'grid h-10 w-full grid-cols-[22px_minmax(0,84px)_minmax(0,1fr)_56px] items-center gap-2.5 rounded-[7px] border-0 bg-transparent p-0 px-1 text-left font-body text-sm text-ink sm:grid-cols-[24px_minmax(0,130px)_minmax(0,1fr)_64px]',
                                    me ? 'font-extrabold' : 'pg-focus cursor-pointer hover:bg-raised',
                                )}
                            >
                                <span className="tabular-nums text-ink-soft">{places[p.user.id]}</span>
                                <span className="truncate">{p.user.username}</span>
                                <i
                                    aria-hidden="true"
                                    className={cx('block h-5 rounded-r-[4px] transition-[width] duration-450 motion-reduce:transition-none', me ? 'bg-primary' : 'bg-chart-ref')}
                                    style={{ width: `${(Math.max(0, value(p)) / max) * 100}%` }}
                                />
                                <b className="text-right tabular-nums">{text(p)}</b>
                            </Row>
                        </li>
                    );
                })}
            </ol>
        </Panel>
    );
}
