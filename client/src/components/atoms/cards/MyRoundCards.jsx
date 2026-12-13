import React, { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../ui';
import { API } from '../../../services/api';
import { CardEmblem } from './CardArt';
import { isRoundAim, matchName, playEffectText } from '../../../utils/cards';
import '../css/cards.css';

/** «Gafe a Bruno · G2 vs KC», «Escudo · toda la jornada»… */
function detail(p, matches) {
    if (isRoundAim(p.card.aim)) return p.target ? `a ${p.target.username} · toda la jornada` : 'Toda la jornada';
    const m = matches.find(x => x.id === p.match_id);
    const where = m ? matchName(m) : 'un partido';
    return p.target ? `a ${p.target.username} · ${where}` : where;
}

/**
 * En la tarjeta de arriba de Inicio: tus cartas de la jornada que estás mirando, en corto.
 * Qué has jugado (y a quién), si te quedan y si tienes la gratis de esa jornada.
 * Para jugarlas, Predicciones.
 *
 * @param {Object} props
 * @param {Object} props.league - Con `id` y `cards_enabled`.
 * @param {Object} props.round - La jornada elegida (`roundId`, `name`, `status`).
 * @param {Array<Object>} props.matches - Los partidos de la jornada, para nombrarlos.
 */
export default function MyRoundCards({ league, round, matches = [] }) {
    const nav = useNavigate();
    const [hand, setHand] = useState(null);

    useEffect(() => {
        if (!league?.cards_enabled || !league?.id) { setHand(null); return undefined; }
        let cancelled = false;
        API.get(`/cards/hand/${league.id}`)
            .then(h => { if (!cancelled) setHand(h); })
            .catch(() => { if (!cancelled) setHand(null); });
        return () => { cancelled = true; };
    }, [league?.id, league?.cards_enabled, round?.roundId]);

    if (!league?.cards_enabled || !hand || !round?.roundId) return null;

    const plays = hand.plays.filter(p => p.round_id === round.roundId && p.status === 'active');
    const perRound = hand.effectsPerRound ?? 2;
    const left = Math.max(0, perRound - plays.filter(p => p.card.limited).length);
    const free = hand.hand.find(c => c.source === 'free' && c.round?.id === round.roundId);

    const canPlay = left > 0 && round.status !== 'settled';

    return (
        <section className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-3.5 pt-3" aria-label="Tus cartas de la jornada">
            <h3 className="pg-title flex items-center gap-2 text-[15px] text-ink"><Zap size={16} aria-hidden="true" className="text-primary-ink" /> Cartas</h3>
            {plays.length === 0 ? (
                <span className="text-[13px] text-ink-soft">{canPlay ? `Te ${left === 1 ? 'queda 1' : `quedan ${left}`} por jugar` : 'No has jugado ninguna'}</span>
            ) : plays.map(p => {
                const e = playEffectText(p);
                return (
                    <div key={p.id} className={`mrc-play rar-${p.card.rarity}`}>
                        <CardEmblem cardKey={p.key} />
                        <b>{p.card.label}</b>
                        <small>{detail(p, matches)}</small>
                        {p.key !== 'chivato' && <span className={`play-effect ${e.cls}`}>{e.text}</span>}
                    </div>
                );
            })}
            <Button variant={canPlay ? 'primary' : 'ghost'} size="sm" className="ml-auto pointer-coarse:min-h-11" onClick={() => nav('/predictions')}>
                {!canPlay ? 'Ver' : plays.length > 0 ? 'Jugar otra' : 'Jugar cartas'}
            </Button>
            {free && (
                <span className="basis-full text-[13px] text-ink-soft">Tienes un <b className="text-ink">{free.label}</b> gratis para esta jornada: si no lo juegas, caduca.</span>
            )}
        </section>
    );
}
