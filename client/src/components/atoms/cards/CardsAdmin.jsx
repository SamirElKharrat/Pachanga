import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Popconfirm, Select, Tag, Text } from '../../ui';
import AdminTable from '../admin/AdminTable';
import { API } from '../../../services/api';
import { showAlert } from '../AlertInfo';
import { playEffectText } from '../../../utils/cards';

const RARITY_TONE = { comun: 'comun', poco: 'poco', raro: 'raro', epico: 'epico', leg: 'legendario' };
const EFFECT_TONE = { up: 'success', down: 'danger', zero: 'soft', pending: 'soft' };
const TOUCH = 'pointer-coarse:min-h-11';

/** Al borrar lo escrito en un buscador llega null: se sigue con lo que había. */
const keep = (set) => (v) => { if (v !== null) set(v); };

/**
 * Cartas en el panel de admin: en una liga, dar cartas a mano y ver (y anular) todo
 * lo jugado, cartas y duelos. Activar las cartas en una liga se hace en la pestaña
 * Ligas (los duelos van con ellas).
 *
 * Anular una jugada la deja sin efecto (la carta no vuelve) y vuelve a puntuar su
 * jornada: la clasificación se mueve sola.
 */
export default function CardsAdmin() {
    const [leagues, setLeagues] = useState([]);
    const [leagueId, setLeagueId] = useState(null);
    const [catalog, setCatalog] = useState([]);
    const [players, setPlayers] = useState([]);
    const [plays, setPlays] = useState([]);
    const [duels, setDuels] = useState([]);
    const [loading, setLoading] = useState(false);
    const [userId, setUserId] = useState(null);
    const [card, setCard] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        Promise.all([API.get('/leagues/get'), API.get('/cards/catalog')])
            .then(([ls, cat]) => {
                const list = (Array.isArray(ls) ? ls : []).sort((a, b) => b.id - a.id);
                setLeagues(list);
                setCatalog(Array.isArray(cat) ? cat : []);
                const first = list.find(l => l.cards_enabled) || list[0];
                if (first) setLeagueId(first.id);
            })
            .catch(() => showAlert('error', 'No se pudieron cargar las ligas'));
    }, []);

    const load = useCallback(async (id) => {
        if (!id) return;
        setLoading(true);
        try {
            const [ps, parts, ds] = await Promise.all([
                API.get(`/cards/league/${id}`),
                API.get(`/leagueParticipations/get/participants/${id}`).catch(() => []),
                API.get(`/duels/admin/${id}`).catch(() => []),
            ]);
            setPlays(Array.isArray(ps) ? ps : []);
            setDuels(Array.isArray(ds) ? ds : []);
            setPlayers(parts.filter(p => p.User).map(p => ({ value: p.user_id, label: p.User.username })));
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudieron cargar las jugadas');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(leagueId); setUserId(null); }, [leagueId, load]);

    const league = leagues.find(l => l.id === leagueId);

    const grant = async () => {
        setSaving(true);
        try {
            await API.post('/cards/grant', { user_id: userId, league_id: leagueId, card });
            const label = catalog.find(c => c.key === card)?.label || card;
            showAlert('success', `${label} dada`);
            setCard(null);
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo dar la carta');
        } finally {
            setSaving(false);
        }
    };

    const annul = async (play) => {
        try {
            await API.post(`/cards/annul/${play.id}`);
            showAlert('success', 'Jugada anulada: la jornada se ha vuelto a puntuar');
            await load(leagueId);
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo anular');
        }
    };

    const columns = [
        { key: 'round', title: 'Jornada', dataIndex: 'round_order', width: 80, render: (v) => (v ? `J${v}` : '—') },
        { key: 'user', title: 'Jugador', sortValue: p => p.user?.username, render: (_, p) => p.user?.username || '—' },
        {
            key: 'card',
            title: 'Carta',
            sortValue: p => p.card.label,
            render: (_, p) => (
                <Tag tone={RARITY_TONE[p.card.rarity]}>{p.card.label}</Tag>
            ),
        },
        { key: 'target', title: 'Contra', sortValue: p => p.target?.username, render: (_, p) => p.target?.username || '' },
        {
            key: 'effect',
            title: 'Vale',
            sortValue: p => p.effect,
            render: (_, p) => {
                if (p.key === 'chivato') return <Text tone="soft">—</Text>;
                const e = playEffectText(p);
                return <Text strong tone={EFFECT_TONE[e.cls]} className="whitespace-nowrap tabular-nums">{e.text}</Text>;
            },
        },
        {
            key: 'actions',
            title: <span className="sr-only">Acciones</span>,
            width: 110,
            render: (_, p) => (p.status === 'annulled'
                ? <Tag>Anulada</Tag>
                : (
                    <Popconfirm
                        title="¿Anular esta jugada?"
                        description="Deja de contar, la carta no vuelve y la jornada se vuelve a puntuar."
                        okText="Anular"
                        cancelText="Cancelar"
                        danger
                        placement="left"
                        onConfirm={() => annul(p)}
                    >
                        <Button size="sm" variant="danger" className={TOUCH}>Anular</Button>
                    </Popconfirm>
                )),
        },
    ];

    const annulDuel = async (d) => {
        try {
            await API.post(`/duels/${d.id}/annul`);
            showAlert('success', 'Duelo anulado: se devuelve lo apostado y la jornada se vuelve a puntuar');
            await load(leagueId);
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo anular');
        }
    };

    const DUEL_STATUS = { pending: 'Esperando', accepted: 'Aceptado', resolved: 'Resuelto', declined: 'Rechazado', expired: 'Caducado', cancelled: 'Retirado', annulled: 'Anulado' };
    const duelColumns = [
        { key: 'round', title: 'Jornada', sortValue: d => d.round?.order, render: (_, d) => d.round?.name || `J${d.round?.order ?? '?'}` },
        { key: 'duel', title: 'Duelo', sortValue: d => d.challenger?.username, render: (_, d) => <span><b>{d.challenger?.username}</b> reta a <b>{d.rival?.username}</b></span> },
        { key: 'stake', title: 'Apuesta', sortValue: d => d.stake, render: (_, d) => `${d.stake} ${d.stake_kind === 'points' ? 'pts' : 'pachanguitas'}` },
        { key: 'score', title: 'Marcador', render: (_, d) => (d.score ? `${d.score.challenger} · ${d.score.rival}` : '—') },
        {
            key: 'status',
            title: 'Estado',
            sortValue: d => DUEL_STATUS[d.status] || d.status,
            render: (_, d) => {
                const winner = d.winner_id ? [d.challenger, d.rival].find(u => u?.id === d.winner_id)?.username : null;
                return <span>{DUEL_STATUS[d.status] || d.status}{d.status === 'resolved' ? (winner ? ` · gana ${winner}` : ' · empate') : ''}</span>;
            },
        },
        {
            key: 'actions',
            title: <span className="sr-only">Acciones</span>,
            width: 110,
            render: (_, d) => (['annulled', 'declined', 'expired', 'cancelled'].includes(d.status)
                ? null
                : (
                    <Popconfirm
                        title="¿Anular este duelo?"
                        description="Deja de contar: cada uno recupera lo que apostó y la jornada se vuelve a puntuar."
                        okText="Anular"
                        cancelText="Cancelar"
                        danger
                        placement="left"
                        onConfirm={() => annulDuel(d)}
                    >
                        <Button size="sm" variant="danger" className={TOUCH}>Anular</Button>
                    </Popconfirm>
                )),
        },
    ];

    return (
        <div className="flex flex-col gap-4">
            <Select
                searchable
                aria-label="Liga"
                placeholder="Elige una liga"
                value={leagueId}
                onChange={keep(setLeagueId)}
                options={leagues.map(l => ({ value: l.id, label: `${l.name}${l.cards_enabled ? ' · con cartas' : ''}` }))}
                className="max-w-[420px]"
            />
            {league && !league.cards_enabled && (
                <Alert
                    tone="info"
                    title="Esta liga no juega cartas"
                    description="Se activa editando la liga en la pestaña Ligas (Cards Enabled). Mientras esté apagado nadie puede jugar, aunque se puedan dar cartas."
                />
            )}
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <Card padding="sm" title="Dar una carta">
                    <div className="flex flex-col items-start gap-3">
                        <Select searchable aria-label="Jugador" placeholder="Jugador" value={userId} onChange={keep(setUserId)} options={players} />
                        <Select
                            aria-label="Carta"
                            placeholder="Carta"
                            value={card}
                            onChange={setCard}
                            options={catalog.map(c => ({ value: c.key, label: c.label }))}
                        />
                        <Button variant="primary" disabled={!userId || !card} loading={saving} onClick={grant}>Dar carta</Button>
                        <Text tone="soft" size="xs">La mano no tiene límite.</Text>
                    </div>
                </Card>
                <Card padding="sm" title="Cartas jugadas">
                    {plays.length === 0 && !loading ? (
                        <Empty compact description="Aún no se ha jugado ninguna carta en esta liga" />
                    ) : (
                        <AdminTable rowKey="id" caption="Cartas jugadas" loading={loading} data={plays} columns={columns} pageSize={10} />
                    )}
                </Card>
            </div>
            <Card padding="sm" title="Duelos">
                {duels.length === 0 && !loading ? (
                    <Empty compact description="Aún no hay duelos en esta liga" />
                ) : (
                    <AdminTable rowKey="id" caption="Duelos" loading={loading} data={duels} columns={duelColumns} pageSize={10} />
                )}
            </Card>
        </div>
    );
}
