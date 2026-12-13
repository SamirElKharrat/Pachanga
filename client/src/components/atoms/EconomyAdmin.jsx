import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Card, Empty, Progress, Segmented, Select, Skeleton, Statistic, Table, Tag, Text } from '../ui';
import AdminTable from './admin/AdminTable';
import { API } from '../../services/api';
import { showAlert } from './AlertInfo';

const RARITY_TONE = { comun: 'comun', poco: 'poco', raro: 'raro', epico: 'epico', leg: 'legendario' };
const SOURCE_LABEL = { free: 'Carta gratis', shop: 'Tienda', match: 'Carta del partido', chest: 'Cofre', admin: 'Panel' };

const PURCHASE_COLUMNS = [
    { key: 'label', title: 'Artículo', dataIndex: 'label' },
    { key: 'kind', title: 'Tipo', dataIndex: 'kind', render: v => <Tag>{v}</Tag> },
    { key: 'count', title: 'Compras', dataIndex: 'count', align: 'right' },
];

/** Con su signo: «+5», «-3», «0». */
const signed = (v) => (v > 0 ? `+${v}` : v);
const toneOf = (v) => (v > 0 ? 'success' : v < 0 ? 'danger' : 'ink');

/** Una cifra con su aclaración debajo. */
const Kpi = ({ note, ...stat }) => (
    <Card padding="sm">
        <Statistic {...stat} />
        <Text tone="soft" size="xs" className="mt-0.5 block">{note}</Text>
    </Card>
);

/**
 * El panel de economía (fase 5 de cartas y cofres): pachanguitas, tienda, cofres y
 * cartas de una liga, para decidir si hay que tocar precios o ingresos.
 *
 * Los precios e ingresos se cambian solo entre ligas, nunca a mitad de una.
 */
export default function EconomyAdmin() {
    const [days, setDays] = useState(30);
    const [leagueId, setLeagueId] = useState(null);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const qs = new URLSearchParams({ days: String(days) });
            if (leagueId) qs.set('league_id', String(leagueId));
            const d = await API.get(`/economy?${qs}`);
            setData(d);
            if (!leagueId && d.cards?.leagueId) setLeagueId(d.cards.leagueId);
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo cargar la economía');
        } finally {
            setLoading(false);
        }
    }, [days, leagueId]);

    useEffect(() => { load(); }, [load]);

    if (!data) return <Skeleton lines={10} />;

    const { coins, flows, chests, cards, purchases } = data;
    const maxBucket = Math.max(1, ...coins.buckets.map(b => b.count));
    const capWarning = coins.atCapPct >= 25;

    const flowColumns = [
        { key: 'label', title: 'Motivo', dataIndex: 'label' },
        { key: 'earned', title: 'Entra', dataIndex: 'earned', align: 'right', render: v => (v ? <Text tone="success">+{v}</Text> : '—') },
        { key: 'spent', title: 'Sale', dataIndex: 'spent', align: 'right', render: v => (v ? <Text tone="danger">−{v}</Text> : '—') },
        { key: 'net', title: 'Neto', dataIndex: 'net', align: 'right', render: v => <b>{signed(v)}</b> },
        { key: 'count', title: 'Movimientos', dataIndex: 'count', align: 'right' },
    ];

    const chestColumns = [
        { key: 'label', title: 'Rareza', dataIndex: 'label', render: (v, r) => <Tag tone={RARITY_TONE[r.rarity]}>{v}</Tag> },
        { key: 'published', title: 'Publicado', dataIndex: 'published', align: 'right', render: v => `${String(v).replace('.', ',')} %` },
        { key: 'observed', title: 'Sale de verdad', dataIndex: 'observed', align: 'right', render: v => `${String(v).replace('.', ',')} %` },
        { key: 'count', title: 'Aperturas', dataIndex: 'count', align: 'right' },
    ];

    const roundColumns = [
        { key: 'round', title: 'Jornada', dataIndex: 'round', render: v => `J${v}` },
        // Solo las cartas que se han jugado: las 22 no caben.
        ...Object.keys(data.catalog).filter(k => cards?.byRound.some(r => r[k])).map(k => ({ key: k, title: data.catalog[k], dataIndex: k, align: 'right', render: v => v || '—' })),
        { key: 'total', title: 'Total', dataIndex: 'total', align: 'right', render: v => <b>{v}</b> },
    ];

    const playerColumns = [
        { key: 'username', title: 'Jugador', dataIndex: 'username' },
        { key: 'points_card', title: 'Puntos de cartas', dataIndex: 'points_card', align: 'right', render: v => <Text strong tone={toneOf(v)}>{signed(v)}</Text> },
        { key: 'points', title: 'Total en la liga', dataIndex: 'points', align: 'right' },
        { key: 'share', title: '% de cartas', sortValue: r => (r.points ? r.points_card / r.points : null), align: 'right', render: (_, r) => (r.points ? `${Math.round((r.points_card / r.points) * 100)} %` : '—') },
    ];

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-end gap-2.5">
                <Text tone="soft">Movimientos de los últimos</Text>
                <Segmented
                    aria-label="Periodo"
                    value={days}
                    onChange={setDays}
                    options={[{ label: '7 días', value: 7 }, { label: '30 días', value: 30 }, { label: 'Siempre', value: 0 }]}
                />
            </div>

            {capWarning && (
                <Alert
                    tone="warning"
                    title={`El ${coins.atCapPct} % de la gente está en el techo de ${data.cap}`}
                    description="Sobran pachanguitas: para la próxima liga, sube precios o baja lo que se gana. Nunca a mitad de una liga."
                />
            )}

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Kpi title="Pachanguitas en circulación" value={coins.total} note={`entre ${coins.players} jugadores`} />
                <Kpi title="Saldo medio" value={coins.average} precision={1} note={`mediana ${coins.median}`} />
                <Kpi title={`En el techo (${data.cap})`} value={coins.atCapPct} suffix="%" note={`${coins.atCap} de ${coins.players}`} />
                <Kpi title="Cofres abiertos" value={chests.opened} note={`devuelven ${chests.coinsBack} de ${chests.spent} pachanguitas`} />
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                <Card padding="sm" title="Cómo se reparten los saldos">
                    <div className="flex flex-col gap-1.5">
                        {coins.buckets.map(b => (
                            <div key={b.label} className="grid grid-cols-[90px_minmax(0,1fr)_32px] items-center gap-2.5 text-xs">
                                <span>{b.label}</span>
                                <Progress value={(b.count / maxBucket) * 100} label={`Saldo ${b.label}`} />
                                <span className="text-right tabular-nums">{b.count}</span>
                            </div>
                        ))}
                    </div>
                </Card>
                <Card padding="sm" title="Saldos más altos">
                    {coins.top.length === 0 ? <Empty compact description="Nadie tiene pachanguitas todavía" /> : (
                        <ol className="m-0 flex flex-col gap-1 pl-5 text-sm">
                            {coins.top.map(u => (
                                <li key={u.id}>
                                    <span className="mr-2 inline-block min-w-[140px]">{u.username}</span>
                                    <b className="tabular-nums">{u.balance}</b>
                                </li>
                            ))}
                        </ol>
                    )}
                </Card>
            </div>

            <Card
                padding="sm"
                title="Qué entra y qué sale"
                extra={<Text tone="soft" size="xs" className="max-w-[130px] text-right sm:max-w-none">Entra {flows.earned} · sale {flows.spent} · neto {signed(flows.net)}</Text>}
            >
                <AdminTable rowKey="reason" caption="Qué entra y qué sale" loading={loading} data={flows.byReason} columns={flowColumns} />
            </Card>

            <div className="grid items-start gap-4 lg:grid-cols-2">
                <Card padding="sm" title="Tienda: lo más comprado">
                    {purchases.length === 0 ? <Empty compact description="Sin compras en este periodo" /> : (
                        <AdminTable
                            rowKey="id"
                            caption="Lo más comprado en la tienda"
                            pageSize={8}
                            data={purchases}
                            columns={PURCHASE_COLUMNS}
                        />
                    )}
                </Card>
                <Card padding="sm" title="Cofres: lo que sale" extra={chests.guaranteed > 0 && <Text tone="soft" size="xs">{chests.guaranteed} por la garantía</Text>}>
                    <Table rowKey="rarity" size="sm" caption="Lo que sale de los cofres" data={chests.byRarity} columns={chestColumns} />
                    <Text as="p" tone="soft" size="xs" className="m-0 mt-2">Con pocas aperturas lo observado se aleja de lo publicado: es normal.</Text>
                </Card>
            </div>

            <Card
                padding="sm"
                title="Cartas"
                extra={data.cardLeagues.length > 0 && (
                    <Select
                        aria-label="Liga de las cartas"
                        className="w-[200px] sm:w-[280px]"
                        value={leagueId}
                        onChange={setLeagueId}
                        options={data.cardLeagues.map(l => ({ value: l.id, label: `${l.name}${l.status === 'finished' ? ' (terminada)' : ''}` }))}
                    />
                )}
            >
                {!cards ? <Empty compact description="Ninguna liga tiene las cartas activadas" /> : (
                    <div className="flex flex-col gap-2.5">
                        <div className="flex flex-wrap gap-1.5">
                            {Object.entries(cards.sources).map(([k, n]) => <Tag key={k}>{SOURCE_LABEL[k] || k}: {n}</Tag>)}
                        </div>
                        <Text strong>Cartas jugadas por jornada</Text>
                        <AdminTable rowKey="round" caption="Cartas jugadas por jornada" data={cards.byRound} columns={roundColumns} empty="Aún no se ha jugado ninguna carta" />
                        <Text strong>Puntos de cartas por jugador</Text>
                        <AdminTable rowKey="id" caption="Puntos de cartas por jugador" pageSize={10} data={cards.perPlayer} columns={playerColumns} />
                        <Text as="p" tone="soft" size="xs" className="m-0">Si las cartas pesan mucho en el total de alguien (más de un 15–20 %), conviene revisar topes o precios para la próxima liga.</Text>
                    </div>
                )}
            </Card>
        </div>
    );
}
