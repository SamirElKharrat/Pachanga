import React, { useState, useEffect } from 'react';
import { BookOpen, ExternalLink, FilterX, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useHomeData } from '../../hooks/useHomeData';
import { useTheme as useAppTheme } from '../../context/ThemeContext';
import { Avatar, Button, Card, Empty, Modal, Skeleton, SkeletonBlock, Tag, Tooltip, cx } from '../ui';
import WinnerCelebration from '../atoms/WinnerCelebration';
import { CosmeticFrame, CosmeticName, CosmeticTitle } from '../atoms/cosmetics/Cosmetic';
import { BannerBackground } from '../atoms/cosmetics/Banner';
import LeagueBar from '../atoms/LeagueBar';
import { defaultRound } from '../../utils/rounds';
import { showAlert } from '../atoms/AlertInfo';
import { QUESTION_POINTS } from '../../constants/pachanga';
// Las cartas que juega la gente (atoms/cards/RoundCards, cinta + panel) están quitadas de
// Inicio por ahora: el componente sigue ahí para volver a ponerlo.
import MyRoundCards from '../atoms/cards/MyRoundCards';
import RoundDuel from '../atoms/duels/RoundDuel';

/**
 * Colores de cada estado de una predicción o una respuesta (borde, fondo y texto).
 * Van enteras para que Tailwind las encuentre; el color sale del token del tema.
 */
const TONE = {
    correct: 'border-pleno/45 bg-pleno/15 text-pleno',
    partial: 'border-acierto/45 bg-acierto/15 text-acierto',
    wrong: 'border-fallo/45 bg-fallo/15 text-fallo',
    pending: 'border-line bg-raised/60 text-ink-soft',
};

/** Lo que oye un lector de pantalla en cada celda de la rejilla. */
const STATUS_LABEL = { correct: 'Pleno', partial: 'Solo ganador', wrong: 'Fallo', pending: 'Por jugar' };

/** Logo de equipo: un hueco gris si no hay. */
function TeamLogo({ team, size, className, alt = '' }) {
    const box = cx('shrink-0 object-contain', className);
    const dims = { width: size, height: size };
    if (!team?.logo_url) return <span aria-hidden="true" className={cx(box, 'inline-block bg-raised')} style={dims} />;
    return <img src={team.logo_url} alt={alt} className={cx('pg-crest', box)} style={dims} />;
}

/**
 * Cómo le fue a alguien en una pregunta.
 *
 * `missing` no es lo mismo que `wrong`: no responder no es fallar, es no jugar. Se
 * ve igual de claro, pero no se pinta como un fallo.
 *
 * @returns {{status: 'correct'|'wrong'|'pending'|'missing', answer: string|null}}
 */
function getAnswerInfo(question, participation, answers) {
    const userId = participation.User?.id ?? participation.user_id;
    const mine = answers.find(a => a.question_id === question.id && a.user_id === userId);

    if (!mine) return { status: 'missing', answer: null };
    // `correct` lo manda el servidor: en las de texto, «faker!!» puede valer como
    // «Faker», y eso solo lo sabe quien corrigió.
    if (!question.settled || mine.correct === null || mine.correct === undefined) {
        return { status: 'pending', answer: mine.answer };
    }
    return { status: mine.correct ? 'correct' : 'wrong', answer: mine.answer };
}

/**
 * La tira de respuestas que va debajo de la rejilla de partidos.
 *
 * Una sola para escritorio y móvil: las pastillas hacen wrap solas y no hay nada que
 * cambiar entre los dos tamaños, así que duplicarla solo serviría para que se fueran
 * pareciendo cada vez menos.
 *
 * OJO con `revealAnswers`. El Inicio ya esconde el bloque entero hasta que has hecho
 * TUS predicciones, pero esa puerta mira los partidos, y las preguntas van por su
 * lado: quien predijo todos los partidos y aún no ha respondido vería aquí lo que ha
 * puesto el resto antes de mojarse. Se sigue viendo QUIÉN respondió —eso no da
 * ventaja, y es lo que deja en evidencia al que pasó— pero no QUÉ.
 *
 * Una pregunta ya corregida se enseña siempre: la jornada acabó y no hay nada que
 * proteger.
 */
function QuestionStrip({ questions, participation, answers, isCurrent, revealAnswers }) {
    if (!questions || questions.length === 0) return null;

    const infos = questions.map(q => ({
        question: q,
        ...getAnswerInfo(q, participation, answers),
        hidden: !isCurrent && !revealAnswers && !q.settled,
    }));
    const settled = infos.filter(i => i.status === 'correct' || i.status === 'wrong');
    const won = infos.filter(i => i.status === 'correct').length * QUESTION_POINTS;

    return (
        <div className="mt-3 border-0 border-t border-dashed border-line pt-3">
            <p className="m-0 mb-2 text-[10px] font-bold uppercase tracking-[0.13em] text-ink-soft">
                Preguntas{settled.length > 0
                    ? ` · +${won} de ${settled.length * QUESTION_POINTS}`
                    : ' · sin corregir'}
            </p>

            <div className="flex flex-wrap gap-2">
                {infos.map(({ question, status, answer, hidden }) => {
                    const missing = status === 'missing';
                    const tone = hidden ? TONE.pending : (TONE[status] ?? TONE.pending);
                    // Oculta pero respondida: se dice que respondió, no qué.
                    const label = hidden
                        ? (missing ? 'Sin responder' : 'Respondida')
                        : (missing ? 'Sin responder' : answer);

                    return (
                        // En el tooltip va también la respuesta entera: las de texto se
                        // cortan con «…» en la pastilla.
                        <Tooltip key={question.id} className="max-w-full" title={hidden || missing ? question.text : `${question.text} · ${answer}`}>
                            <span
                                tabIndex={0}
                                className={cx(
                                    'pg-focus flex max-w-full items-center gap-2 rounded-[9px] border px-3 py-1.5',
                                    missing ? 'border-dashed border-fallo/35 bg-transparent' : tone,
                                )}
                            >
                                <span className="block min-w-0">
                                    <span className="block max-w-[130px] truncate text-[10px] leading-tight text-ink-soft">
                                        {question.text}
                                    </span>
                                    <span
                                        className={cx(
                                            'block max-w-[160px] truncate text-xs leading-snug',
                                            missing && 'text-fallo',
                                            (missing || hidden) ? 'font-normal italic' : 'font-bold',
                                        )}
                                    >
                                        {label}
                                    </span>
                                </span>
                            </span>
                        </Tooltip>
                    );
                })}
            </div>
        </div>
    );
}

// ── Helper to get a participant's prediction + status for a match ────────────
function getPredInfo(match, participation, predictions, results) {
    const pred = predictions.find(
        p => p.match_id === match.id &&
            (p.User?.id === participation.User?.id || p.user_id === participation.user_id)
    );
    const result = results.find(r => r.match_id === match.id);
    const predictedTeam = pred?.winner ? match.Teams.find(t => t.id === pred.winner) : null;
    const status = !result
        ? 'pending'
        : result.winner === pred?.winner
            ? result.result === pred?.description ? 'correct' : 'partial'
            : 'wrong';
    return { pred, predictedTeam, status };
}

/** Cabecera de cada bloque: avatar y nombre, marcado si eres tú. */
function BlockHeader({ participation, isCurrent, size, showYou }) {
    const { getAvatarSrc } = useAppTheme();
    return (
        <div className="flex items-center gap-2.5 pl-1">
            <Avatar
                src={getAvatarSrc(participation.User?.logo_url)}
                name={participation.User?.username}
                size={size}
                className={isCurrent ? 'ring-2 ring-primary' : 'ring-1 ring-line'}
            />
            <span className={cx('min-w-0 truncate text-[13px] font-bold tracking-[0.02em]', isCurrent ? 'text-primary-ink' : 'text-ink')}>
                {participation.User?.username} {showYou && isCurrent && '(Tú)'}
            </span>
        </div>
    );
}

// ── Desktop: user-centric 6x6 grid of cards ──────────────────────────────────
function DesktopMatchGroupBlock({ matchGroup, participation, predictions, results, currentUser, questions, questionAnswers, revealAnswers }) {
    const isCurrent = currentUser?.id === participation.id;
    return (
        <div className="relative flex flex-col gap-4">
            <BlockHeader participation={participation} isCurrent={isCurrent} size={32} showYou />

            <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(85px,1fr))] gap-2.5 p-0">
                {matchGroup.map(match => {
                    const { pred, predictedTeam, status } = getPredInfo(match, participation, predictions, results);
                    const [home, away] = match.Teams ?? [];

                    return (
                        <li
                            key={match.id}
                            className={cx(
                                'flex min-h-[100px] flex-col items-center justify-center gap-1 rounded-[12px] border-2 px-1 py-2',
                                TONE[status],
                            )}
                        >
                            <span className="sr-only">{`${home?.acronym ?? ''} vs ${away?.acronym ?? ''}: ${STATUS_LABEL[status]}`}</span>
                            <span aria-hidden="true" className="mb-0.5 flex items-center gap-1">
                                <TeamLogo team={home} size={12} className="rounded-[2px]" />
                                <span className="text-[7px] font-extrabold text-ink-soft">VS</span>
                                <TeamLogo team={away} size={12} className="rounded-[2px]" />
                            </span>

                            {predictedTeam ? (
                                <span className="flex flex-col items-center gap-1">
                                    <TeamLogo
                                        team={predictedTeam}
                                        size={32}
                                        alt={predictedTeam.acronym || predictedTeam.name || ''}
                                        className="rounded-[6px]"
                                    />
                                    {pred?.description && (
                                        <span className="text-[11px] font-extrabold leading-none tabular-nums">
                                            {pred.description}
                                        </span>
                                    )}
                                </span>
                            ) : (
                                <span aria-hidden="true" className="text-lg font-light text-ink-soft">–</span>
                            )}
                        </li>
                    );
                })}
            </ul>

            <QuestionStrip
                questions={questions}
                participation={participation}
                answers={questionAnswers}
                isCurrent={isCurrent}
                revealAnswers={revealAnswers}
            />
        </div>
    );
}

// ── Mobile: vertically stacked matches for a single user ────────────────────
function MobileMatchGroupBlock({ matchGroup, participation, predictions, results, currentUser, questions, questionAnswers, revealAnswers }) {
    const isCurrent = currentUser?.id === participation.id;
    return (
        <div className="mb-6 flex flex-col gap-2">
            <div className="px-1 pb-1">
                <BlockHeader participation={participation} isCurrent={isCurrent} size={26} />
            </div>

            <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {matchGroup.map(match => {
                    const { pred, predictedTeam, status } = getPredInfo(match, participation, predictions, results);
                    const [home, away] = match.Teams ?? [];
                    const shortLabel = `${home?.acronym} vs ${away?.acronym}`;

                    return (
                        <li
                            key={match.id}
                            className={cx(
                                'flex min-h-10 items-center justify-between gap-2 rounded-[12px] border-2 px-3 py-2',
                                TONE[status],
                            )}
                        >
                            {/* Left side: The Matchup (compact logos + text) */}
                            <span className="flex min-w-0 items-center gap-2">
                                <TeamLogo team={home} size={18} className="rounded-[3px]" />
                                <span aria-hidden="true" className="text-[9px] font-black text-ink-soft">VS</span>
                                <TeamLogo team={away} size={18} className="rounded-[3px]" />
                                <span className="ml-0.5 truncate text-[11px] font-bold text-ink-soft">
                                    {shortLabel}
                                </span>
                            </span>

                            {/* Right side: The Prediction status */}
                            <span className="flex shrink-0 items-center gap-1.5">
                                <span className="sr-only">{STATUS_LABEL[status]}:</span>
                                {predictedTeam ? (
                                    <>
                                        <TeamLogo
                                            team={predictedTeam}
                                            size={18}
                                            alt={predictedTeam.acronym || predictedTeam.name || ''}
                                            className="rounded-[3px]"
                                        />
                                        {pred?.description && (
                                            <span className="text-xs font-extrabold tabular-nums">
                                                {pred.description}
                                            </span>
                                        )}
                                    </>
                                ) : (
                                    <span className="text-[11px] text-ink-soft">—</span>
                                )}
                            </span>
                        </li>
                    );
                })}
            </ul>

            <QuestionStrip
                questions={questions}
                participation={participation}
                answers={questionAnswers}
                isCurrent={isCurrent}
                revealAnswers={revealAnswers}
            />
        </div>
    );
}

// ── Responsive wrapper ─────────────────────────────────────────────────────────
function MatchGroupBlock(props) {
    const [isMobile, setIsMobile] = React.useState(() => window.innerWidth < 768);
    React.useEffect(() => {
        const handler = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', handler);
        return () => window.removeEventListener('resize', handler);
    }, []);

    return isMobile
        ? <MobileMatchGroupBlock {...props} />
        : (
            <div className="rounded-card border border-line bg-raised/25 px-5 py-4">
                <DesktopMatchGroupBlock {...props} />
            </div>
        );
}

/** Marca de subida/bajada en la clasificación. */
function Movement({ movement }) {
    const base = 'text-[13px] leading-none';
    if (movement === 'up') return <span role="img" aria-label="Sube" className={cx(base, 'font-black text-success')}>▲</span>;
    if (movement === 'down') return <span role="img" aria-label="Baja" className={cx(base, 'font-black text-danger')}>▼</span>;
    if (movement === 'same') return <span role="img" aria-label="Igual" className={cx(base, 'font-bold text-ink-soft')}>—</span>;
    return null; // first week or no data
}

/** Insignia del puesto: oro, plata y bronce para el podio; el 1.º, con brillo. */
const RANK_BADGE = {
    1: 'bg-rank-1 text-on-rank shadow-[0_0_10px_var(--pg-rank-1)]',
    2: 'bg-rank-2 text-on-rank',
    3: 'bg-rank-3 text-on-rank',
};

function Home() {
    const location = useLocation();
    const nav = useNavigate();
    const { getAvatarSrc } = useAppTheme();

    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [selectedLeague, setSelectedLeague] = useState(location.state?.leagueId || null);
    const [selectedWeek, setSelectedWeek] = useState(null);
    const [selectedParticipants, setSelectedParticipants] = useState([]);
    const [showCelebration, setShowCelebration] = useState(true);
    const [rulesModalVisible, setRulesModalVisible] = useState(false);

    const {
        leagues,
        participants,
        matches,
        predictions,
        results,
        favoriteTeams,
        weeks,
        questions,
        questionAnswers,
        status,
        loading,
        reload,
        predictionsMade,
        currentUser,
    } = useHomeData(selectedLeague, selectedWeek);

    const filteredLeagues = selectedYear
        ? leagues.filter(l => new Date(l.start_date).getFullYear() === selectedYear)
        : leagues;

    // ¿He respondido ya a todo lo que estaba abierto esta jornada? Hasta que sí, las
    // respuestas ajenas sin corregir se tapan: la puerta de `predictionsMade` mira
    // los partidos, y las preguntas se envían aparte.
    const myQuestionsDone = questions.every(q => q.myAnswer || q.settled);

    useEffect(() => {
        if (filteredLeagues.length > 0 && (selectedLeague === null || !filteredLeagues.find(l => l.id === selectedLeague))) {
            setSelectedLeague(filteredLeagues[0].id);
        }
    }, [filteredLeagues]);

    // Cuando cambie la liga, resetear la jornada inmediatamente
    const handleLeagueChange = (val, year) => {
        setSelectedYear(year);
        if (val === selectedLeague) return;
        setSelectedLeague(val);
        setSelectedWeek(null);
        setSelectedParticipants([]);
    };

    // Elegir jornada cuando llegan las de la liga activa: la actual (la última que ya
    // ha empezado). Cada jornada dice de qué liga es, así que unas que aún sean de la
    // liga anterior no cuelan; antes hacía falta una ref para eso.
    useEffect(() => {
        if (weeks.length === 0 || weeks[0].league_id !== selectedLeague) return;
        if (selectedWeek !== null && weeks.some(w => w.id === selectedWeek)) return;
        const target = defaultRound(weeks);
        if (target) setSelectedWeek(target.id);
    }, [weeks, selectedLeague, selectedWeek]);

    const selectedRound = weeks.find(w => w.id === selectedWeek);

    // El estado de las ligas (scheduled → live → finished) lo avanza el servidor por
    // calendario: server/utils/lifecycle.js. Aquí solo se lee.

    // Reset celebration state when selected league changes
    useEffect(() => {
        setShowCelebration(true);
    }, [selectedLeague]);

    // Si falla una recarga con la pantalla ya pintada, se deja lo que había y se
    // avisa. Sin datos que enseñar, el aviso es la pantalla de abajo.
    useEffect(() => {
        if (status === 'error' && leagues.length > 0) {
            showAlert('error', 'No se pudieron actualizar los datos de la jornada.');
        }
    }, [status, leagues.length]);

    // Antes un fallo de red caía en «No estás unido a ninguna liga», que es mentira
    // y manda a unirse otra vez a quien ya está dentro.
    if (status === 'error' && leagues.length === 0) {
        return (
            <div className="flex min-h-[60vh] flex-col items-center justify-center p-6">
                <Empty
                    description={
                        <span className="flex flex-col gap-1">
                            <strong className="text-ink">No se pudieron cargar tus ligas</strong>
                            <span>Puede ser un corte momentáneo del servidor.</span>
                        </span>
                    }
                    action={
                        <Button variant="primary" size="lg" onClick={reload}>
                            Reintentar
                        </Button>
                    }
                />
            </div>
        );
    }

    if (!loading && leagues.length === 0) {
        return (
            <div className="flex min-h-[60vh] flex-col items-center justify-center p-6">
                <Empty
                    description={
                        <span className="flex flex-col gap-1">
                            <strong className="text-ink">No estás unido a ninguna liga</strong>
                            <span>Únete a una liga para empezar a predecir resultados.</span>
                        </span>
                    }
                    action={
                        <Button variant="primary" size="lg" onClick={() => nav('/leagues/')}>
                            Ver ligas disponibles
                        </Button>
                    }
                />
            </div>
        );
    }

    const handleParticipantFilter = participation => {
        if (currentUser && participation.id === currentUser.id) {
            return; // El usuario logueado siempre está seleccionado/activo
        }
        setSelectedParticipants(prev => {
            const isSelected = prev.some(p => p.id === participation.id);
            if (isSelected) {
                return prev.filter(p => p.id !== participation.id);
            } else {
                return [...prev, participation];
            }
        });
    };

    const handleRemoveParticipant = participation => {
        setSelectedParticipants(prev => prev.filter(p => p.id !== participation.id));
    };

    const handleClearAll = () => {
        setSelectedParticipants([]);
    };

    const visibleParticipants = (() => {
        if (selectedParticipants.length === 0) {
            return participants;
        }
        // Mostrar siempre el usuario logueado + los seleccionados
        const list = [];
        const currentParticipation = participants.find(p => p.id === currentUser?.id);
        if (currentParticipation) {
            list.push(currentParticipation);
        }
        selectedParticipants.forEach(p => {
            if (p.id !== currentUser?.id) {
                list.push(p);
            }
        });
        return list;
    })();

    const currentLeague = leagues.find(l => l.id === selectedLeague);

    return (
        <div className="flex flex-col px-3 pt-3 pb-8">

            {/* ── Liga y jornada; debajo, tu duelo y tus cartas (solo si la liga los juega) ── */}
            <Card className="mb-4" padding="none">
                <LeagueBar
                    leagues={leagues}
                    year={selectedYear}
                    league={currentLeague}
                    onLeague={handleLeagueChange}
                    rounds={weeks}
                    round={selectedRound}
                    onRound={setSelectedWeek}
                >
                    {currentLeague?.rules && (
                        <Button variant="ghost" size="sm" icon={<BookOpen size={16} />} onClick={() => setRulesModalVisible(true)}>Reglamento</Button>
                    )}
                    {currentLeague?.leaguepedia_url && (
                        <Button variant="ghost" size="sm" icon={<ExternalLink size={16} />} onClick={() => window.open(currentLeague.leaguepedia_url, '_blank', 'noopener')}>Leaguepedia</Button>
                    )}
                </LeagueBar>
                <div className="grid md:grid-cols-2 *:border-line *:border-t-2 *:only:col-span-full md:*:last:not-only:border-l-2">
                    <RoundDuel league={currentLeague} round={selectedRound} />
                    <MyRoundCards league={currentLeague} round={selectedRound} matches={matches} />
                </div>
            </Card>

            {/* ── Main content ── */}
            <div className="grid items-start gap-x-3 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">

                {/* Clasificación */}
                <Card
                    data-tour="league-ranking"
                    title="Clasificación"
                    padding="none"
                    className="overflow-hidden"
                    extra={
                        selectedParticipants.length > 0 ? (
                            <Tooltip title="Quitar todos los filtros">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label="Quitar todos los filtros"
                                    icon={<FilterX size={16} className="text-danger" />}
                                    onClick={handleClearAll}
                                />
                            </Tooltip>
                        ) : null
                    }
                >
                    {loading ? (
                        <Skeleton className="p-4" />
                    ) : (
                        <>
                            {selectedParticipants.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 border-b border-line px-3.5 py-3">
                                    {selectedParticipants.map(p => (
                                        <Tag key={p.id} tone="success" className="rounded-[4px] pr-1 text-[10px]">
                                            {p.User?.username}
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveParticipant(p)}
                                                aria-label={`Quitar a ${p.User?.username} del filtro`}
                                                className="pg-focus relative inline-grid size-4 cursor-pointer place-items-center rounded-[3px] border-0 bg-transparent p-0 text-current after:absolute after:-inset-3.5 after:content-[''] hover:bg-success/20"
                                            >
                                                <X size={11} aria-hidden="true" />
                                            </button>
                                        </Tag>
                                    ))}
                                </div>
                            )}
                            <ol className="m-0 list-none p-0">
                                {[...participants].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)).map((item) => {
                                    const favTeam = favoriteTeams.find(f => f.user_id === item.User.id)?.team;
                                    const isCurrent = currentUser?.id === item.id;
                                    const isSelected = selectedParticipants.some(p => p.id === item.id);
                                    const rank = item.rank ?? 999;

                                    const content = (
                                        <>
                                            {/* Rank badge */}
                                            <span
                                                className={cx(
                                                    'grid size-[26px] shrink-0 place-items-center rounded-[6px] text-[11px] font-extrabold',
                                                    RANK_BADGE[rank] ?? 'bg-raised text-ink',
                                                )}
                                            >
                                                {rank}
                                            </span>
                                            {/* Movement arrow */}
                                            <span className="flex w-3.5 shrink-0 items-center justify-center">
                                                <Movement movement={item.movement} />
                                            </span>
                                            <CosmeticFrame userId={item.User.id}>
                                                <Avatar src={getAvatarSrc(item.User.logo_url)} name={item.User.username} size={32} />
                                            </CosmeticFrame>
                                            <span className="flex min-w-0 flex-1 flex-col">
                                                <span className="block truncate font-semibold text-ink">
                                                    <CosmeticName userId={item.User.id}>{item.User.username}</CosmeticName>{' '}
                                                    {isCurrent && <span className="text-[11px] font-bold text-primary-ink">(Tú)</span>}
                                                </span>
                                                <CosmeticTitle userId={item.User.id} />
                                                {favTeam && (
                                                    <Tooltip title={favTeam.name}>
                                                        <img
                                                            src={favTeam.logo_url}
                                                            alt={favTeam.name}
                                                            className="pg-crest mt-0.5 size-3.5 rounded-[2px] object-contain"
                                                        />
                                                    </Tooltip>
                                                )}
                                            </span>
                                            <span className="inline-block shrink-0 whitespace-nowrap rounded-chip bg-tag px-2 text-xs font-bold leading-5 text-tag-ink tabular-nums">
                                                {item.points} pts
                                            </span>
                                        </>
                                    );

                                    const rowClass = 'flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm';

                                    return (
                                        <li
                                            key={item.user_id}
                                            className={cx(
                                                'cos-banner-host border-b border-l-[3px] border-b-line last:border-b-0',
                                                isSelected
                                                    ? 'border-l-success bg-success/10'
                                                    : isCurrent
                                                        ? 'border-l-primary bg-primary/5'
                                                        : cx('border-l-transparent', rank === 1 && 'bg-rank-1/8'),
                                            )}
                                        >
                                            {/* Su banner de fondo. Solo se mueve el tuyo; el
                                                resto, al pasar el ratón. */}
                                            <BannerBackground userId={item.User.id} still veil="sides" />
                                            {isCurrent ? (
                                                // Tú siempre sales: tu fila no filtra.
                                                <div className={rowClass}>{content}</div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    aria-pressed={isSelected}
                                                    onClick={() => handleParticipantFilter(item)}
                                                    className={cx(
                                                        rowClass,
                                                        'cursor-pointer border-0 bg-transparent transition-colors hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-ink motion-reduce:transition-none',
                                                    )}
                                                >
                                                    {content}
                                                </button>
                                            )}
                                        </li>
                                    );
                                })}
                            </ol>
                        </>
                    )}
                </Card>

                {/* Predicciones */}
                <Card
                    data-tour="predictions-grid"
                    title={selectedRound ? `Predicciones · ${selectedRound.name}` : 'Predicciones de la Jornada'}
                    padding="none"
                    bodyClassName="px-2.5 py-3 sm:p-4"
                >
                    {loading ? (
                        <Skeleton className="p-2" />
                    ) : (!predictionsMade || !myQuestionsDone || matches.length === 0) ? (
                        /* Sin la jornada entera hecha —partidos Y preguntas— no se ve
                           lo de los demás. */
                        <div className="flex items-center justify-center px-4 py-10">
                            {matches.length === 0 ? (
                                <Empty description="No hay partidos programados en esta jornada" />
                            ) : (
                                <div className="flex flex-col items-center gap-3">
                                    <p className="m-0 text-ink-soft">
                                        Haz las predicciones cochino.
                                    </p>
                                    <Button
                                        variant="primary"
                                        size="lg"
                                        onClick={() => nav('/predictions/')}
                                    >
                                        Ir a las predicciones.
                                    </Button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {visibleParticipants.map((participation) => (
                                <MatchGroupBlock
                                    key={participation.id}
                                    matchGroup={matches}
                                    participation={participation}
                                    participants={visibleParticipants}
                                    predictions={predictions}
                                    results={results}
                                    currentUser={currentUser}
                                    questions={questions}
                                    questionAnswers={questionAnswers}
                                    revealAnswers={myQuestionsDone}
                                />
                            ))}
                        </div>
                    )}
                </Card>
            </div>

            {/* ── Rules Modal ── */}
            <Modal
                title="Reglamento"
                open={rulesModalVisible}
                onClose={() => setRulesModalVisible(false)}
                scrollBody
            >
                <div className="whitespace-pre-wrap">
                    {currentLeague?.rules || 'No hay reglamento disponible.'}
                </div>
            </Modal>

            {/* ── Winner Celebration ── */}
            {(() => {
                const isFinished = currentLeague?.status === 'finished';
                if (!isFinished) return null;

                // Only calculate winner and show once loading is complete
                const winner = !loading && participants.length > 0
                    ? [...participants].sort((a, b) => (b.points || 0) - (a.points || 0))[0]
                    : null;
                if (!winner) return null;

                const seenKey = `celebration_seen_${selectedLeague}`;
                const hasSeen = localStorage.getItem(seenKey);
                if (hasSeen) return null;

                const isCurrentUserWinner = currentUser && winner.User?.id === currentUser.id;

                return (
                    <WinnerCelebration
                        visible={showCelebration}
                        onClose={() => {
                            localStorage.setItem(seenKey, 'true');
                            setShowCelebration(false);
                        }}
                        leagueName={currentLeague.name}
                        username={winner.User?.username}
                        points={winner.points}
                        avatarUrl={getAvatarSrc(winner.User?.logo_url)}
                        isCurrentUserWinner={isCurrentUserWinner}
                    />
                );
            })()}
        </div>
    );
}

export default Home;
