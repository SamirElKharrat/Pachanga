import React, { useState, useEffect, useCallback } from 'react';
import { History, SquarePen, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Empty, Skeleton, Tag } from '../ui';
import PredictionForm from '../atoms/PredictionForm';
import QuestionForm from '../atoms/QuestionForm';
import PredictionTable from '../atoms/PredictionTable';
import ResultTable from '../atoms/ResultTable';
import SegmentedControl from '../atoms/SegmentedControl';
import LeagueBar from '../atoms/LeagueBar';
import { defaultRound } from '../../utils/rounds';
import { usePredictionData } from '../../hooks/usePredictionData';
import { API } from '../../services/api';
import { showAlert } from '../atoms/AlertInfo';
import ModalInfo from '../atoms/ModalInfo';
import { refreshCoins } from '../../hooks/useCoins';
import { announceFreeCards } from '../../utils/cards';
import CardHand from '../atoms/cards/CardHand';

/** El título de una tarjeta, con su icono delante. */
const CardTitle = ({ icon, children }) => (
    <span className="inline-flex items-center gap-2">
        {icon}
        {children}
    </span>
);

/** Pantalla entera para cuando no hay nada que enseñar: el aviso y qué hacer. */
const Notice = ({ title, text, action }) => (
    <div className="grid min-h-[60vh] place-items-center p-6">
        <Empty
            description={
                <>
                    <b className="block text-base text-ink">{title}</b>
                    {text}
                </>
            }
            action={action}
        />
    </div>
);

const Prediction = () => {
    const nav = useNavigate();

    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [selectedLeague, setSelectedLeague] = useState(null);
    const [selectedWeek, setSelectedWeek]     = useState(null);
    // Qué pestaña se está mirando dentro de la tarjeta izquierda.
    const [tab, setTab] = useState('matches');

    // ── Lo que hay relleno en cada mitad ──────────────────────────────────────
    //
    // La jornada se envía ENTERA: ni los partidos sin las preguntas ni al revés. Eso
    // obliga a que el envío viva aquí, que es lo único que ve las dos mitades a la
    // vez; los formularios solo recogen y avisan.
    //
    // useCallback en los dos manejadores porque son dependencia de un efecto de los
    // hijos: sin él, cada render sería una función nueva y el efecto no pararía.
    const [matchDraft, setMatchDraft] = useState({ done: 0, total: 0, payload: [] });
    const [questionDraft, setQuestionDraft] = useState({ done: 0, total: 0, payload: [] });
    const handleMatchChange = useCallback((d) => setMatchDraft(d), []);
    const handleQuestionChange = useCallback((d) => setQuestionDraft(d), []);

    const [confirmOpen, setConfirmOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const {
        leagues,
        weeks,
        userPoints,
        currentMatches,
        hasPredicted,
        userCurrentPredictions,
        historyMatches,
        allResults,
        allUserPredictions,
        questions,
        reload,
        leaguesStatus,
        reloadLeagues,
        loading,
    } = usePredictionData(selectedLeague, selectedWeek);

    // ── Estado de las preguntas de la jornada ─────────────────────────────────
    const unanswered = questions.filter(q => !q.myAnswer && !q.settled).length;
    const hasQuestions = questions.length > 0;

    // Una pestaña que no tiene nada detrás no se enseña, y si estabas en ella al
    // cambiar de semana hay que devolverte a los partidos.
    useEffect(() => {
        if (!hasQuestions && tab === 'questions') setTab('matches');
    }, [hasQuestions, tab]);

    // Al cambiar de liga o de semana, lo relleno de la anterior no vale. Importa de
    // verdad: si la nueva jornada ya tiene los partidos enviados, su formulario no se
    // pinta, nadie vuelve a avisar, y sin esto se enviaría el borrador de la semana
    // pasada. Los formularios llevan además `key` para que se vacíen ellos también.
    useEffect(() => {
        setMatchDraft({ done: 0, total: 0, payload: [] });
        setQuestionDraft({ done: 0, total: 0, payload: [] });
    }, [selectedLeague, selectedWeek]);

    // ── Envío de la jornada ───────────────────────────────────────────────────
    const matchesPending = !hasPredicted && currentMatches.length > 0;
    const questionsPending = unanswered > 0;
    const anythingPending = matchesPending || questionsPending;

    /**
     * Comprueba que está TODO relleno y abre la confirmación.
     *
     * Si falta algo, además de avisar te lleva a la pestaña donde está lo que falta:
     * decir «te faltan 2 preguntas» sin enseñarlas sería mandar a buscar a ciegas.
     */
    const handleSubmitAll = () => {
        if (matchesPending && matchDraft.done < matchDraft.total) {
            setTab('matches');
            showAlert('error', 'Completa todos los partidos antes de enviar.');
            return;
        }
        if (questionsPending && questionDraft.done < questionDraft.total) {
            setTab('questions');
            showAlert('error', 'Responde a todas las preguntas antes de enviar.');
            return;
        }
        setConfirmOpen(true);
    };

    /**
     * Manda las dos mitades.
     *
     * Las respuestas primero, y a propósito: son una sola llamada atómica, mientras
     * que las predicciones son una por partido. Si algo se cae a medias, es mucho
     * mejor quedarse con las respuestas dentro y los partidos fuera —se reintenta y
     * ya está— que al revés, que es justamente el estado que este cambio quiere
     * evitar: partidos enviados y preguntas colgando.
     */
    const submitAll = async () => {
        setSubmitting(true);
        try {
            if (questionsPending && questionDraft.payload.length > 0) {
                await API.post('/questions/answer', { answers: questionDraft.payload });
            }

            if (matchesPending && matchDraft.payload.length > 0) {
                const user = await API.getUserByToken();
                await Promise.all(matchDraft.payload.map(p =>
                    API.post('/predictions/set', { ...p, user_id: user.id })
                ));
            }

            showAlert('success', '¡Jornada enviada con éxito!');
            // Enviar la jornada paga monedas (jornada completa, preguntas, racha):
            // así salen sus avisos y el saldo del menú se pone al día.
            refreshCoins();
            // Y, si la liga juega cartas, la carta gratis de la jornada completa.
            announceFreeCards(selectedLeague);
            setConfirmOpen(false);
            nav('/', { state: { leagueId: selectedLeague } });
        } catch (error) {
            const motivo = error?.response?.data?.error;
            showAlert('error', motivo || 'No se pudo enviar la jornada');
            console.error('Error submitting week:', error);
            setConfirmOpen(false);
            // Recarga para que se vea qué entró y qué no, en vez de dejar la
            // pantalla enseñando un estado que ya no es cierto.
            reload();
            refreshCoins();
        } finally {
            setSubmitting(false);
        }
    };

    const filteredLeagues = selectedYear
        ? leagues.filter(l => new Date(l.start_date).getFullYear() === selectedYear)
        : leagues;

    // ── Auto-select first league once leagues load ─────────────────────────────
    useEffect(() => {
        if (filteredLeagues.length > 0 && (selectedLeague === null || !filteredLeagues.find(l => l.id === selectedLeague))) {
            setSelectedLeague(filteredLeagues[0].id);
        }
    }, [filteredLeagues]);

    // ── Elegir la jornada actual en cuanto llegan las de la liga ───────────────
    // Las jornadas dicen de qué liga son: unas que aún sean de la anterior no cuelan.
    useEffect(() => {
        if (weeks.length === 0 || weeks[0].league_id !== selectedLeague) return;
        if (selectedWeek !== null && weeks.some(w => w.id === selectedWeek)) return;
        const target = defaultRound(weeks);
        if (target) setSelectedWeek(target.id);
    }, [weeks, selectedLeague, selectedWeek]);

    const selectedRound = weeks.find(w => w.id === selectedWeek);

    // ── Reset week when league changes ─────────────────────────────────────────
    const handleLeagueChange = (val, year) => {
        setSelectedYear(year);
        if (val === selectedLeague) return;
        setSelectedLeague(val);
        setSelectedWeek(null);
    };

    // ── Error state ────────────────────────────────────────────────────────────
    // Sin esto, un fallo de red se pintaba como «No tienes ligas activas».
    if (leaguesStatus === 'error') {
        return (
            <Notice
                title="No se pudieron cargar tus ligas"
                text="Puede ser un corte momentáneo del servidor."
                action={<Button variant="primary" size="lg" onClick={reloadLeagues}>Reintentar</Button>}
            />
        );
    }

    // ── Empty state ────────────────────────────────────────────────────────────
    if (!loading && leagues.length === 0) {
        return (
            <Notice
                title="No tienes ligas activas"
                text="Únete a una liga para empezar a participar en las predicciones."
                action={<Button variant="primary" size="lg" onClick={() => nav('/leagues/')}>Explorar Ligas</Button>}
            />
        );
    }

    return (
        <div className="flex flex-col gap-4 px-3 pt-3 pb-10">

            {/* ── Liga y jornada ── */}
            <Card padding="none">
                <LeagueBar
                    leagues={leagues}
                    year={selectedYear}
                    league={leagues.find(l => l.id === selectedLeague)}
                    onLeague={handleLeagueChange}
                    rounds={weeks}
                    round={selectedRound}
                    onRound={setSelectedWeek}
                >
                    {selectedLeague && !loading && (
                        <Tag solid tone="accent" icon={<Trophy size={14} />}>Puntos Totales = {userPoints ?? 0}</Tag>
                    )}
                </LeagueBar>
            </Card>

            {/* ── Main cards ── */}
            <div className="grid items-start gap-4 lg:grid-cols-2">

                {/* Predicciones de la semana seleccionada */}
                <div className="flex min-w-0 flex-col gap-4">
                    <Card
                        // Con preguntas, el título deja su sitio al segmentado. Sin
                        // ellas la tarjeta es exactamente la de siempre.
                        title={
                            hasQuestions ? (
                                <SegmentedControl
                                    aria-label="Partidos o preguntas"
                                    options={[
                                        { value: 'matches', label: `Partidos${currentMatches.length ? ` (${currentMatches.length})` : ''}` },
                                        { value: 'questions', label: 'Preguntas', badge: unanswered > 0 },
                                    ]}
                                    value={tab}
                                    onChange={setTab}
                                />
                            ) : (
                                <CardTitle icon={<SquarePen size={16} aria-hidden="true" />}>
                                    {hasPredicted ? 'Tus Predicciones' : 'Próximos Partidos'}
                                </CardTitle>
                            )
                        }
                        // Un solo botón para toda la jornada, esté donde esté puesta la
                        // pestaña: no se manda media jornada.
                        extra={
                            anythingPending && (
                                <Button variant="primary" loading={submitting} onClick={handleSubmitAll}>
                                    Enviar Todo
                                </Button>
                            )
                        }
                    >
                        <Skeleton loading={loading}>
                            {/* El contador. Lo que está detrás de una pestaña no se
                                ve, así que hay que decir en voz alta lo que falta. */}
                            {hasQuestions && (
                                <div className="mb-3 flex flex-wrap justify-between gap-x-3 text-xs">
                                    <span className="text-ink-soft">
                                        {hasPredicted
                                            ? `${currentMatches.length} partidos enviados`
                                            : `${matchDraft.done} de ${matchDraft.total} partidos`}
                                        {' · '}
                                        {questionsPending
                                            ? `${questionDraft.done} de ${questionDraft.total} preguntas`
                                            : `${questions.length} preguntas enviadas`}
                                    </span>
                                    {anythingPending && <span className="font-semibold text-acierto">Se envía todo junto</span>}
                                </div>
                            )}

                            {/* Las dos mitades se quedan montadas y solo se oculta la
                                que no se mira: desmontar un formulario al cambiar de
                                pestaña tira lo que llevabas relleno. */}
                            {hasQuestions && (
                                <div className={tab === 'questions' ? undefined : 'hidden'}>
                                    <QuestionForm
                                        key={`q-${selectedLeague}-${selectedWeek}`}
                                        questions={questions}
                                        onChange={handleQuestionChange}
                                    />
                                </div>
                            )}

                            <div className={tab === 'questions' ? 'hidden' : undefined}>
                            {hasPredicted ? (
                                <PredictionTable
                                    result={userCurrentPredictions}
                                    matches={currentMatches}
                                />
                            ) : currentMatches.length > 0 ? (
                                <PredictionForm
                                    key={`m-${selectedLeague}-${selectedWeek}`}
                                    data={currentMatches}
                                    onChange={handleMatchChange}
                                />
                            ) : (
                                <Empty
                                    description={
                                        !selectedWeek
                                            ? 'Selecciona una jornada para ver los partidos.'
                                            : weeks.length === 0
                                            ? 'Esta liga todavía no tiene jornadas.'
                                            : 'No hay partidos pendientes de predicción en esta jornada.'
                                    }
                                />
                            )}
                            </div>
                        </Skeleton>
                    </Card>

                    {/* Las cartas de la liga, si las juega, debajo de los partidos: son 3
                        como mucho y no necesitan todo el ancho. Se juegan aparte del envío
                        de la jornada: hasta que empieza su partido se pueden jugar (y no se retiran). */}
                    {!loading && selectedRound && (
                        <CardHand
                            key={`cards-${selectedLeague}`}
                            league={leagues.find(l => l.id === selectedLeague)}
                            round={selectedRound}
                        />
                    )}
                </div>

                {/* Historial de resultados (toda la liga) */}
                <Card title={<CardTitle icon={<History size={16} aria-hidden="true" />}>Historial de Resultados</CardTitle>}>
                    <Skeleton loading={loading}>
                        <ResultTable
                            results={allResults}
                            matches={historyMatches}
                            userPredictions={allUserPredictions}
                        />
                    </Skeleton>
                </Card>
            </div>

            {/* La confirmación es una sola, porque el envío es uno solo. */}
            <ModalInfo
                title="Confirmar envío"
                description={
                    questionsPending && matchesPending
                        ? 'Se enviarán tus predicciones y tus respuestas a la vez. No podrás cambiarlas.'
                        : questionsPending
                            ? 'Se enviarán tus respuestas. No podrás cambiarlas.'
                            : 'Se enviarán tus predicciones. No podrás cambiarlas.'
                }
                open={confirmOpen}
                onSuccess={submitAll}
                onClose={() => setConfirmOpen(false)}
                // Sin esto `submitting` no se veía: el botón seguía activo durante el
                // envío y un segundo clic mandaba la jornada dos veces.
                confirmLoading={submitting}
                okText="Confirmar"
                cancelText="Cancelar"
            />
        </div>
    );
};

export default Prediction;
