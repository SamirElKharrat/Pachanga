import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Zap } from 'lucide-react';
import { Button, Card, Empty, Popconfirm, Select, Skeleton } from '../../ui';
import { API } from '../../../services/api';
import { showAlert } from '../AlertInfo';
import { COMBO_MATCHES, isRoundAim, matchName, matchStarted, needsTarget, playDetail, playEffectText, SECOND_SCORES, teamsIn } from '../../../utils/cards';
import { CardFace } from './CardArt';
import '../css/cards.css';

/**
 * «Tus cartas» en Predicciones: la mano de esta liga, jugar una carta en la jornada
 * elegida y lo que ya has jugado en ella.
 *
 * Las reglas las pone el servidor (server/utils/cards.js); aquí solo se ofrece lo que
 * tiene sentido (partidos sin empezar, rivales de la liga) y se enseña lo que dice si
 * algo no vale.
 *
 * @param {Object} props
 * @param {Object} props.league - Con `id` y `cards_enabled`.
 * @param {Object} props.round - La jornada elegida (de utils/rounds.js: `roundId`, `name`).
 */
export default function CardHand({ league, round }) {
    const [hand, setHand] = useState(null);
    const [matches, setMatches] = useState([]);
    const [rivals, setRivals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState(null);
    const [matchId, setMatchId] = useState(null);
    const [targetId, setTargetId] = useState(null);
    const [teamId, setTeamId] = useState(null);
    const [score, setScore] = useState(null);       // 'equipo|2-1'
    const [comboIds, setComboIds] = useState([]);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        if (!league?.id || !round?.roundId) return;
        setLoading(true);
        try {
            const [h, ms, parts, me] = await Promise.all([
                API.get(`/cards/hand/${league.id}`),
                API.get(`/matches/getByRound/${round.roundId}`).catch(() => []),
                API.get(`/leagueParticipations/get/participants/${league.id}`).catch(() => []),
                API.getUserByToken().catch(() => null),
            ]);
            setHand(h);
            setMatches([...ms].sort((a, b) => new Date(a.date) - new Date(b.date)));
            setRivals(parts.filter(p => p.User && p.user_id !== me?.id).map(p => ({ value: p.user_id, label: p.User.username })));
        } catch {
            setHand(null);
        } finally {
            setLoading(false);
        }
    }, [league?.id, round?.roundId]);

    useEffect(() => { load(); }, [load]);
    /** Elegir una carta (o ninguna), con lo demás por elegir. */
    const choose = (id, match = null) => {
        setSelected(id); setMatchId(match); setTargetId(null); setTeamId(null); setScore(null); setComboIds([]);
    };
    // Cambiar de jornada deja la elección a medias sin sentido.
    useEffect(() => { choose(null); }, [round?.roundId]);

    const roundPlays = useMemo(() => (hand?.plays || []).filter(p => p.round_id === round?.roundId), [hand, round]);
    const active = roundPlays.filter(p => p.status === 'active');
    const perRound = hand?.effectsPerRound ?? 2;
    const effectsUsed = active.filter(p => p.card.limited).length;
    const used = new Set(active.map(p => p.key));
    const openMatches = matches.filter(m => !matchStarted(m));
    /** Los partidos en los que vale una carta (la Segunda opinión no tiene sentido en un BO1). */
    const matchesFor = (aim) => (aim === 'score' ? openMatches.filter(m => SECOND_SCORES[m.format]) : openMatches);
    const roundStarted = matches.length === 0 || matches.some(m => matchStarted(m));

    // La mano, agrupada: las iguales juntas («Gafe ×3») y cada carta gratis o del
    // partido aparte, porque solo vale en su jornada o en su partido. Al jugar un grupo
    // se usa la más antigua.
    const slots = useMemo(() => {
        const out = [];
        const byKey = {};
        for (const c of hand?.hand || []) {
            if (c.source === 'free') { out.push({ id: `free:${c.id}`, cards: [c], info: c, free: true }); continue; }
            if (c.source === 'match') { out.push({ id: `match:${c.id}`, cards: [c], info: c, free: false, matchCard: true }); continue; }
            if (!byKey[c.key]) { byKey[c.key] = { id: `type:${c.key}`, cards: [], info: c, free: false }; out.push(byKey[c.key]); }
            byKey[c.key].cards.push(c);
        }
        return out;
    }, [hand]);
    const slot = slots.find(s => s.id === selected) || null;
    const card = slot ? slot.cards[0] : null;

    if (!league?.cards_enabled) return null;

    const canPlay = (s) => {
        const c = s.info;
        if (used.has(c.key)) return `Ya has jugado ${c.label} esta jornada`;
        if (c.limited && effectsUsed >= perRound) return `Ya has jugado ${perRound} cartas de puntos esta jornada`;
        if (s.free && c.round && c.round.id !== round?.roundId) return `Solo vale en la ${c.round.name || `jornada ${c.round.order}`}`;
        if (s.matchCard) {
            if (!c.match || c.match.round_id !== round?.roundId) return `Solo vale en ${matchName(c.match)}`;
            if (!openMatches.some(m => m.id === c.match.id)) return 'Su partido ya ha empezado';
        }
        if (isRoundAim(c.aim) && roundStarted) return 'La jornada ya ha empezado';
        if (!isRoundAim(c.aim) && matchesFor(c.aim).length === 0) return 'No quedan partidos donde jugarla';
        if (c.aim === 'three' && openMatches.length < COMBO_MATCHES) return `Hacen falta ${COMBO_MATCHES} partidos sin empezar`;
        return c.blocked || null;
    };
    const freeHere = slots.find(s => s.free && s.info.round?.id === round?.roundId);
    const left = Math.max(0, perRound - effectsUsed);

    const submit = async () => {
        setBusy(true);
        try {
            const body = { user_card_id: card.id };
            if (isRoundAim(card.aim) || card.aim === 'three') body.round_id = round.roundId;
            else body.match_id = matchId;
            if (card.aim === 'three') body.match_ids = comboIds;
            if (card.aim === 'team') body.team_id = teamId;
            if (card.aim === 'score') { const [w, sc] = score.split('|'); body.winner = Number(w); body.score = sc; }
            if (needsTarget(card.aim)) body.target_user_id = targetId;
            await API.post('/cards/play', body);
            showAlert('success', `${card.label}, jugada. Nadie la verá hasta que empiece ${isRoundAim(card.aim) ? 'la jornada' : 'su partido'}.`);
            choose(null);
            await load();
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo jugar la carta');
        } finally {
            setBusy(false);
        }
    };

    const ready = card && (card.aim === 'three' ? comboIds.length === COMBO_MATCHES
        : (isRoundAim(card.aim) || matchId)
            && (!needsTarget(card.aim) || targetId)
            && (card.aim !== 'team' || teamId)
            && (card.aim !== 'score' || score));
    const chosenMatch = openMatches.find(m => m.id === matchId);
    const total = hand?.hand.length ?? 0;

    return (
        <Card
            title={<span className="inline-flex items-center gap-2"><Zap size={16} aria-hidden="true" />Tus cartas</span>}
            extra={hand && <span className="text-xs text-ink-soft">{total} {total === 1 ? 'carta' : 'cartas'} en la mano</span>}
        >
            <Skeleton loading={loading && !hand}>
                {!hand ? (
                    <Empty compact description="No se pudieron cargar tus cartas" />
                ) : (
                    <>
                        {/* Lo que te queda esta jornada, una sola vez y no en cada carta */}
                        <div className={`cards-status${left === 0 ? ' done' : ''}`}>
                            {left === 0
                                ? `Ya has jugado tus ${perRound} cartas de puntos de esta jornada.`
                                : `Te ${left === 1 ? 'queda 1 carta' : `quedan ${left} cartas`} de puntos por jugar esta jornada. Las que no dan puntos van aparte. Cada carta, una vez por jornada.`}
                            {freeHere && <span className="cards-status-free"> Tu carta gratis caduca si no la juegas en esta jornada.</span>}
                        </div>

                        <div className="cards-hand" role="group" aria-label="Tu mano">
                            {slots.length === 0 && (
                                <div className="cards-empty">Sin cartas. Envía la jornada completa para ganar una.</div>
                            )}
                            {slots.map(s => {
                                const c = s.info;
                                const why = canPlay(s);
                                return (
                                    <CardFace
                                        key={s.id}
                                        as="button"
                                        type="button"
                                        className={selected === s.id ? 'on' : ''}
                                        aria-pressed={selected === s.id}
                                        disabled={Boolean(why) || busy}
                                        title={why || undefined}
                                        onClick={() => (selected === s.id ? choose(null) : choose(s.id, s.matchCard ? c.match?.id ?? null : null))}
                                        cardKey={c.key}
                                        rarity={c.rarity}
                                        label={c.label}
                                        count={s.cards.length}
                                        text={c.blocked || (s.matchCard ? `${c.short} Solo en ${matchName(c.match)}.` : c.short)}
                                        tag={s.free ? `Gratis · J${c.round?.order ?? '?'}` : s.matchCard ? 'Del partido' : undefined}
                                    />
                                );
                            })}
                        </div>

                        {card && (
                            <div className="card-play-form">
                                <span className="cards-note"><b>{card.label}:</b> {card.description}</span>
                                {!isRoundAim(card.aim) && card.aim !== 'three' && (
                                    <Select
                                        placeholder="¿En qué partido?"
                                        aria-label="¿En qué partido?"
                                        value={matchId}
                                        onChange={(v) => { setMatchId(v); setScore(null); }}
                                        disabled={card.source === 'match'}
                                        options={matchesFor(card.aim)
                                            .filter(m => card.source !== 'match' || m.id === card.match?.id)
                                            .map(m => ({ value: m.id, label: `${matchName(m)} · ${m.format}` }))}
                                    />
                                )}
                                {card.aim === 'score' && chosenMatch && (
                                    <Select
                                        placeholder="¿Qué marcador?"
                                        aria-label="¿Qué marcador?"
                                        value={score}
                                        onChange={setScore}
                                        options={chosenMatch.Teams.flatMap(t => SECOND_SCORES[chosenMatch.format].map(r => ({ value: `${t.id}|${r}`, label: `${r} para ${t.acronym || t.name}` })))}
                                    />
                                )}
                                {card.aim === 'team' && (
                                    <Select
                                        placeholder="¿Con qué equipo?"
                                        aria-label="¿Con qué equipo?"
                                        value={teamId}
                                        onChange={setTeamId}
                                        searchable
                                        options={teamsIn(matches).map(t => ({ value: t.id, label: t.name }))}
                                    />
                                )}
                                {card.aim === 'three' && (
                                    <div className="flex flex-wrap gap-2" role="group" aria-label={`Elige ${COMBO_MATCHES} partidos`}>
                                        {openMatches.map(m => {
                                            const on = comboIds.includes(m.id);
                                            return (
                                                <Button
                                                    key={m.id}
                                                    size="sm"
                                                    className="pointer-coarse:min-h-11"
                                                    variant={on ? 'primary' : 'default'}
                                                    aria-pressed={on}
                                                    disabled={!on && comboIds.length === COMBO_MATCHES}
                                                    onClick={() => setComboIds(ids => (on ? ids.filter(x => x !== m.id) : [...ids, m.id]))}
                                                >
                                                    {matchName(m)}
                                                </Button>
                                            );
                                        })}
                                        <span className="cards-note basis-full">{comboIds.length} de {COMBO_MATCHES} elegidos.</span>
                                    </div>
                                )}
                                {needsTarget(card.aim) && (
                                    <Select
                                        placeholder={card.aim === 'ally' ? '¿Con quién?' : '¿A quién?'}
                                        aria-label={card.aim === 'ally' ? '¿Con quién?' : '¿A quién?'}
                                        value={targetId}
                                        onChange={setTargetId}
                                        searchable
                                        options={rivals}
                                    />
                                )}
                                {isRoundAim(card.aim) && (
                                    <span className="cards-note">Se aplica a toda la {round.name}.</span>
                                )}
                                <div className="flex flex-wrap gap-2">
                                    <Popconfirm
                                        title={`¿Jugar ${card.label}?`}
                                        description="Una carta jugada no se puede retirar."
                                        okText="Jugar"
                                        cancelText="Pensarlo"
                                        onConfirm={submit}
                                        disabled={!ready || busy}
                                    >
                                        <Button variant="primary" disabled={!ready} loading={busy}>Jugar {card.label}</Button>
                                    </Popconfirm>
                                    <Button variant="ghost" onClick={() => choose(null)}>Cancelar</Button>
                                </div>
                            </div>
                        )}

                        <div className="cards-sub mt-4">En esta jornada</div>
                        {roundPlays.length === 0 ? (
                            <span className="cards-note">Aún no has jugado ninguna carta en la {round?.name}.</span>
                        ) : (
                            <div className="plays">
                                {roundPlays.map(p => {
                                    const e = playEffectText(p);
                                    return (
                                        <div key={p.id} className={`play-row rar-${p.card.rarity}${p.status === 'annulled' ? ' annulled' : ''}`}>
                                            <div className="play-row-what">
                                                <b>{p.card.label}{p.status === 'annulled' ? ' · anulada' : ''}</b>
                                                <small>{playDetail(p, matches)}</small>
                                            </div>
                                            <div className="play-row-side">
                                                {e && <span className={`play-effect ${e.cls}`}>{e.text}</span>}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
            </Skeleton>
        </Card>
    );
}
