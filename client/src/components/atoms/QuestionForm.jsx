import React, { useState, useEffect } from 'react';
import { Empty, Input, Tag, cx } from '../ui';
import { QUESTION_POINTS, TEXT_ANSWER_MAX } from '../../constants/pachanga';

/** Si se contesta escribiendo. Las de antes de existir el tipo son todas de opciones. */
const isText = (question) => question.answer_type === 'text';

/** Lo escrito, listo para enviar: sin espacios en los bordes. */
const clean = (value) => (typeof value === 'string' ? value.trim() : value);

/**
 * El estado en que está una pregunta para quien la mira.
 *
 * - `open`      todavía se puede responder
 * - `sent`      respondida, esperando a que acabe la jornada
 * - `settled`   corregida: ya se sabe si se acertó
 *
 * @param {Object} question
 * @returns {'open'|'sent'|'settled'}
 */
const stateOf = (question) => {
    // `settled` lo manda el servidor (mira `closed_at`). Una de texto puede quedar
    // corregida sin ninguna respuesta buena, así que `correct_option` no sirve.
    if (question.settled) return 'settled';
    return question.myAnswer ? 'sent' : 'open';
};

/** La línea gris bajo el enunciado, ya corregida. */
const solutionOf = (question) => {
    if (!isText(question)) return `Respuesta correcta: ${question.correct_option}`;
    const accepted = question.accepted_answers || [];
    return accepted.length
        ? `${accepted.length > 1 ? 'Valían' : 'Valía'}: ${accepted.join(', ')}`
        : 'Nadie la acertó';
};

/** Los colores de una respuesta ya bloqueada. */
const LOCKED_TONE = {
    picked: 'border-info bg-info/12 text-info',
    correct: 'border-pleno bg-pleno/12 text-pleno',
    wrong: 'border-fallo bg-fallo/12 text-fallo',
};

/**
 * Lo que escribió alguien en una pregunta de texto, ya enviado. Mismos colores que
 * LockedOption: azul mientras no se corrige, verde o rojo después.
 */
function LockedText({ answer, settled, correct }) {
    return (
        <div
            className={cx(
                'flex min-h-11 items-center gap-1.5 rounded-[10px] border-2 px-3 py-1.5 text-[13px] font-semibold wrap-anywhere',
                LOCKED_TONE[!settled ? 'picked' : correct ? 'correct' : 'wrong'],
            )}
        >
            {answer}
            {settled && correct && <span aria-hidden="true">✓</span>}
        </div>
    );
}

/** La caja de una opción, elegible o ya bloqueada. */
const OPTION = 'grid min-h-11 w-full place-items-center rounded-[10px] border-2 px-2.5 py-1 text-center text-[13px]';

/** Reparte el ancho con las demás y baja de línea si no cabe. */
const OPTION_CELL = 'relative m-0 flex min-w-20 flex-1';

/** Una opción ya bloqueada. No es un control, es un resultado: por eso no es un radio. */
function LockedOption({ label, picked, correct, settled }) {
    // El acierto y el fallo solo existen cuando la pregunta está corregida. Antes,
    // lo elegido se marca en azul y lo demás se apaga.
    const tone = !settled
        ? (picked && 'picked')
        : correct ? 'correct' : picked && 'wrong';

    return (
        <div className={OPTION_CELL}>
            <div className={cx(OPTION, tone ? `font-semibold ${LOCKED_TONE[tone]}` : 'border-dashed border-line text-ink-soft')}>
                <span>
                    {label}
                    {picked && <span className="sr-only"> (tu respuesta)</span>}
                    {settled && correct && <span role="img" aria-label="correcta"> ✓</span>}
                </span>
            </div>
        </div>
    );
}

/**
 * Las preguntas de la jornada.
 *
 * Un solo componente para los tres estados, porque son la misma información en
 * distinto momento: separarlos en dos componentes acaba con dos maquetaciones que
 * se van pareciendo cada vez menos.
 *
 * Las respuestas no se pueden cambiar, y no se mandan solas: la jornada se envía
 * entera, partidos y preguntas a la vez. Por eso aquí no hay ninguna llamada al
 * servidor — solo se recoge lo elegido y se informa hacia arriba, que es quien ve
 * las dos mitades.
 *
 * @param {Object} props
 * @param {Array} props.questions - Las de la jornada, con `myAnswer` si ya se envió.
 * @param {Function} props.onChange - Recibe { done, total, payload } al cambiar algo.
 *   `payload` es lo que hay que mandar a /questions/answer.
 */
export default function QuestionForm({ questions, onChange }) {
    const [picked, setPicked] = useState({});

    const pending = questions.filter(q => stateOf(q) === 'open');

    /** Informa hacia arriba de lo respondido y de lo que habría que enviar. */
    useEffect(() => {
        if (!onChange) return;
        // Un texto solo de espacios no cuenta como respondido.
        const answered = pending.filter(q => clean(picked[q.id]));
        onChange({
            done: answered.length,
            total: pending.length,
            payload: answered.map(q => ({ question_id: q.id, answer: clean(picked[q.id]) })),
        });
    }, [picked, questions, onChange]);

    if (questions.length === 0) {
        return <Empty description="No hay preguntas para esta jornada." />;
    }

    return (
        <div>
            {questions.map((question, i) => {
                const state = stateOf(question);
                const settled = state === 'settled';
                // El acierto lo decide el servidor (mismo cálculo que reparte los puntos).
                const hit = settled && question.myCorrect === true;

                return (
                    <div key={question.id} className={cx('py-3.5', i > 0 && 'border-t border-line')}>
                        <div className="mb-2.5 flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <b id={`question-${question.id}-text`} className="block text-sm leading-snug font-bold">{question.text}</b>
                                <span className="text-xs text-ink-soft">
                                    {state === 'open' && (isText(question)
                                        ? 'Respuesta libre · se corrige al acabar la jornada'
                                        : 'Se corrige al acabar la jornada')}
                                    {state === 'sent' && 'Enviada · pendiente de corregir'}
                                    {settled && solutionOf(question)}
                                </span>
                            </div>

                            {settled ? (
                                <Tag tone={hit ? 'pleno' : 'fallo'}>{hit ? `+${QUESTION_POINTS} pts` : '0 pts'}</Tag>
                            ) : (
                                <Tag tone={state === 'sent' ? undefined : 'info'}>+{QUESTION_POINTS} pts</Tag>
                            )}
                        </div>

                        {isText(question) ? (
                            state === 'open' ? (
                                <Input
                                    id={`question-${question.id}`}
                                    aria-label={question.text}
                                    value={picked[question.id] || ''}
                                    onChange={e => setPicked(prev => ({ ...prev, [question.id]: e.target.value }))}
                                    maxLength={TEXT_ANSWER_MAX}
                                    suffix={(
                                        <span className="text-xs tabular-nums">
                                            {(picked[question.id] || '').length} / {TEXT_ANSWER_MAX}
                                        </span>
                                    )}
                                    placeholder="Escribe tu respuesta"
                                    autoComplete="off"
                                />
                            ) : question.myAnswer ? (
                                <LockedText answer={question.myAnswer} settled={settled} correct={hit} />
                            ) : (
                                <em className="text-[13px] text-ink-soft">No la respondiste</em>
                            )
                        ) : state === 'open' ? (
                            <div role="radiogroup" aria-labelledby={`question-${question.id}-text`} className="flex flex-wrap gap-2">
                                {question.options.map(option => (
                                    <label key={option} className={OPTION_CELL}>
                                        <input
                                            type="radio"
                                            name={`question-${question.id}`}
                                            value={option}
                                            checked={picked[question.id] === option}
                                            onChange={() => setPicked(prev => ({ ...prev, [question.id]: option }))}
                                            className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0"
                                        />
                                        <span
                                            className={cx(
                                                OPTION,
                                                'border-line bg-field font-semibold text-ink transition-colors motion-reduce:transition-none peer-hover:border-edge',
                                                'peer-checked:border-edge peer-checked:bg-accent peer-checked:text-on-accent',
                                                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-ink',
                                            )}
                                        >
                                            {option}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        ) : (
                            <div className="flex flex-wrap gap-2">
                                {question.options.map(option => (
                                    <LockedOption
                                        key={option}
                                        label={option}
                                        picked={question.myAnswer === option}
                                        correct={question.correct_option === option}
                                        settled={settled}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
