import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API } from '../../../services/api';
import { showAlert } from '../AlertInfo';
import { CardFace } from './CardArt';
import { playEffectText } from '../../../utils/cards';
import { Button, Card, Empty, Skeleton, Text } from '../../ui';

/** Las cartas de una mano agrupadas por tipo; la gratis, aparte (solo vale en su jornada). */
function group(hand) {
    const out = [];
    const byKey = {};
    for (const c of hand) {
        if (c.source === 'free') { out.push({ id: `free:${c.id}`, info: c, count: 1, free: true }); continue; }
        if (!byKey[c.key]) { byKey[c.key] = { id: `type:${c.key}`, info: c, count: 0, free: false }; out.push(byKey[c.key]); }
        byKey[c.key].count += 1;
    }
    return out;
}

/**
 * La pestaña «Cartas» del perfil: las cartas que tienes en cada liga (agrupadas por
 * tipo, la mano no tiene límite), tu carta gratis de la jornada y lo que has jugado.
 * Para jugarlas, Predicciones.
 */
export default function ProfileCards() {
    const nav = useNavigate();
    const [leagues, setLeagues] = useState(null);

    const load = useCallback(async () => {
        try {
            const shop = await API.get('/shop');
            const hands = await Promise.all((shop.cardLeagues || []).map(l =>
                API.get(`/cards/hand/${l.id}`).then(h => ({ league: l, hand: h.hand || [], plays: h.plays || [], perRound: h.effectsPerRound ?? 2 })).catch(() => null)));
            setLeagues(hands.filter(Boolean));
        } catch {
            showAlert('error', 'No se pudieron cargar tus cartas');
            setLeagues([]);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    if (!leagues) return <Card><Skeleton lines={6} /></Card>;
    if (leagues.length === 0) {
        return (
            <Card>
                <Empty description="Ahora mismo no juegas ninguna liga con cartas." />
            </Card>
        );
    }

    return (
        <div className="flex flex-col gap-5">
            {leagues.map(({ league, hand, plays, perRound }) => {
                const slots = group(hand);
                const free = slots.find(s => s.free);
                return (
                    <Card
                        key={league.id}
                        title={league.name}
                        extra={<Text tone="soft" size="xs">{hand.length} {hand.length === 1 ? 'carta' : 'cartas'}</Text>}
                    >
                        <p className="cards-note m-0 mb-4">
                            Puedes jugar {perRound} cartas por jornada (el Chivato aparte) y cada una, una vez por jornada.
                            {free && <> Tu <b>{free.info.label}</b> gratis es de la jornada {free.info.round?.order ?? '?'}: si no la juegas ahí, caduca.</>}
                        </p>

                        {slots.length === 0 ? (
                            <Text tone="soft" size="sm">Sin cartas. Envía una jornada completa para ganar una, o cómpralas en la tienda.</Text>
                        ) : (
                            <div className="grid grid-cols-3 gap-3 sm:grid-cols-[repeat(auto-fill,160px)] sm:gap-4">
                                {slots.map(s => (
                                    <CardFace
                                        key={s.id}
                                        cardKey={s.info.key}
                                        rarity={s.info.rarity}
                                        label={s.info.label}
                                        text={s.info.short || s.info.description}
                                        title={s.info.description}
                                        tag={s.free ? `Gratis · J${s.info.round?.order ?? '?'}` : undefined}
                                        count={s.count}
                                    />
                                ))}
                            </div>
                        )}

                        {plays.length > 0 && (
                            <>
                                <h4 className="cards-sub mt-6">Lo que has jugado</h4>
                                <div className="plays">
                                    {plays.slice(0, 8).map(p => {
                                        const e = playEffectText(p);
                                        return (
                                            <div key={p.id} className={`play-row rar-${p.card.rarity}${p.status === 'annulled' ? ' annulled' : ''}`}>
                                                <div className="play-row-what">
                                                    <b>{p.card.label}{p.status === 'annulled' ? ' · anulada' : ''}</b>
                                                    <small>
                                                        {p.round_order ? `Jornada ${p.round_order}` : ''}
                                                        {p.target ? ` · a ${p.target.username}` : ''}
                                                    </small>
                                                </div>
                                                <div className="play-row-side">
                                                    {p.key !== 'chivato' && <span className={`play-effect ${e.cls}`}>{e.text}</span>}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        <div className="mt-4">
                            <Button onClick={() => nav('/predictions')}>Jugar en Predicciones</Button>
                        </div>
                    </Card>
                );
            })}
        </div>
    );
}
