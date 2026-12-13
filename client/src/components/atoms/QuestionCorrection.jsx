import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Undo2 } from 'lucide-react';
import { Alert, Button, Checkbox, Empty, Select, Skeleton, Tag, Text, Tooltip, cx } from '../ui';
import { API } from '../../services/api';
import { showAlert } from './AlertInfo';

/**
 * Corregir las preguntas de texto libre.
 *
 * Las respuestas llegan agrupadas por cómo se escriben normalizadas: «Faker», «FAKER»
 * y «faker!!» son un solo grupo. Se marcan los grupos que valen y se guarda; eso
 * cierra la pregunta y reparte los puntos, igual que marcar la opción correcta en las
 * de opciones. Se puede volver a corregir cuantas veces haga falta: el servidor mueve
 * los puntos por diferencia.
 *
 * Si un grupo está a una letra de otro mayor o ya aceptado, se avisa («¿parecida
 * a…?»): casi siempre es una falta de ortografía, pero lo decide quien corrige.
 */
export default function QuestionCorrection() {
    const [questions, setQuestions] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    /** @type {[{status: 'idle'|'loading'|'ready'|'error', question?: object, groups?: object[]}, Function]} */
    const [detail, setDetail] = useState({ status: 'idle' });
    const [checked, setChecked] = useState(() => new Set());
    const [saving, setSaving] = useState(false);

    const loadQuestions = useCallback(async () => {
        try {
            const all = await API.get('/questions/get');
            const text = all.filter(q => q.answer_type === 'text');
            setQuestions(text);
            // Por defecto, la primera sin corregir (el servidor las devuelve primero).
            setSelectedId(prev => prev ?? (text[0] ? text[0].id : null));
        } catch (error) {
            console.error('No se pudieron cargar las preguntas:', error);
            showAlert('error', 'No se pudieron cargar las preguntas');
        }
    }, []);

    useEffect(() => { loadQuestions(); }, [loadQuestions]);

    const loadGroups = useCallback(async (id) => {
        setDetail({ status: 'loading' });
        try {
            const r = await API.get(`/questions/groups/${id}`);
            setDetail({ status: 'ready', question: r.question, groups: r.groups });
            setChecked(new Set(r.groups.filter(g => g.accepted).map(g => g.key)));
        } catch (error) {
            console.error('No se pudieron cargar las respuestas:', error);
            setDetail({ status: 'error' });
        }
    }, []);

    useEffect(() => {
        if (selectedId) loadGroups(selectedId);
        else setDetail({ status: 'idle' });
    }, [selectedId, loadGroups]);

    const toggle = (key) => setChecked(prev => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key); else next.add(key);
        return next;
    });

    const save = async (body, okText) => {
        setSaving(true);
        try {
            await API.put(`/questions/settle/${selectedId}`, body);
            showAlert('success', okText);
            await Promise.all([loadQuestions(), loadGroups(selectedId)]);
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo guardar la corrección');
        } finally {
            setSaving(false);
        }
    };

    const options = useMemo(() => questions.map(q => ({
        value: q.id,
        label: `${q.closed_at ? '✓' : '•'} ${q.League ? q.League.name : `Liga ${q.league_id}`} · J${q.week} · ${q.text}`,
    })), [questions]);

    if (questions.length === 0) {
        return (
            <Empty
                description="No hay preguntas de texto libre. Créalas en la pestaña Preguntas eligiendo «Texto libre»."
            />
        );
    }

    const { question, groups = [] } = detail;
    const settled = !!(question && question.closed_at);
    const acceptedLabels = groups.filter(g => checked.has(g.key)).map(g => g.label);
    const totalAnswers = groups.reduce((n, g) => n + g.count, 0);
    const winners = groups.filter(g => checked.has(g.key)).reduce((n, g) => n + g.count, 0);

    return (
        <div className="flex max-w-[820px] flex-col gap-4">
            <Select
                searchable
                id="question-correction-select"
                aria-label="Pregunta que corregir"
                value={selectedId}
                // Al borrar lo escrito llega null: se sigue con la que había.
                onChange={id => { if (id !== null) setSelectedId(id); }}
                options={options}
            />

            {detail.status === 'loading' && <Skeleton lines={5} />}

            {detail.status === 'error' && (
                <Alert
                    tone="danger"
                    title="No se pudieron cargar las respuestas"
                    action={<Button size="sm" className="pointer-coarse:min-h-11" onClick={() => loadGroups(selectedId)}>Reintentar</Button>}
                />
            )}

            {detail.status === 'ready' && (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <Text strong className="text-[15px]">{question.text}</Text>
                        <Tag tone={settled ? 'success' : 'info'}>{settled ? 'Corregida' : 'Sin corregir'}</Tag>
                    </div>

                    {groups.length === 0 ? (
                        <Empty description="Nadie ha respondido todavía." />
                    ) : (
                        <div className="flex flex-col gap-2">
                            <Text tone="soft" size="xs">
                                {totalAnswers} respuestas en {groups.length} grupos. Marca las que valen.
                            </Text>
                            {groups.map(g => (
                                <div
                                    key={g.key}
                                    className={cx(
                                        'flex flex-wrap items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2 pointer-coarse:min-h-12',
                                        checked.has(g.key) ? 'border-success bg-success/10' : 'border-line',
                                    )}
                                >
                                    <Checkbox
                                        checked={checked.has(g.key)}
                                        onChange={() => toggle(g.key)}
                                        disabled={saving}
                                    >
                                        <Text strong>{g.label}</Text>
                                        {g.variants.length > 1 && (
                                            <Text tone="soft" size="xs" className="ml-2">
                                                también: {g.variants.slice(1).join(' · ')}
                                            </Text>
                                        )}
                                    </Checkbox>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {g.similarTo && !checked.has(g.key) && (
                                            <Tag tone="warning">¿parecida a «{g.similarTo}»?</Tag>
                                        )}
                                        <Tooltip title={g.users.join(', ')}>
                                            <span tabIndex={0} className="pg-focus rounded-[6px] text-xs text-ink-soft">
                                                {g.count} {g.count === 1 ? 'persona' : 'personas'}
                                            </span>
                                        </Tooltip>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Text tone="soft" size="xs">
                            {acceptedLabels.length
                                ? `Aciertan ${winners} de ${totalAnswers}.`
                                : 'Sin ninguna marcada, la pregunta se cierra como «nadie la acertó».'}
                        </Text>
                        <div className="flex flex-wrap gap-3">
                            {settled && (
                                <Button
                                    icon={<Undo2 size={16} />}
                                    disabled={saving}
                                    onClick={() => save({ reopen: true }, 'Pregunta reabierta: puntos devueltos')}
                                >
                                    Reabrir
                                </Button>
                            )}
                            <Button
                                variant="primary"
                                icon={<Check size={16} />}
                                loading={saving}
                                onClick={() => save(
                                    { accepted_answers: acceptedLabels },
                                    settled ? 'Corrección actualizada' : 'Pregunta corregida: puntos repartidos'
                                )}
                            >
                                {settled ? 'Guardar corrección' : 'Corregir y repartir puntos'}
                            </Button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
