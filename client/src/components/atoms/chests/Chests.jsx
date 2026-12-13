import React, { useCallback, useEffect, useState } from 'react';
import { API } from '../../../services/api';
import { showAlert } from '../AlertInfo';
import { CoinIcon } from '../CoinBalance';
import { refreshCoins } from '../../../hooks/useCoins';
import { refreshCosmetics } from '../../../hooks/useCosmetics';
import { useTheme } from '../../../context/ThemeContext';
import { CosmeticFrame, CosmeticName } from '../cosmetics/Cosmetic';
import { Banner } from '../cosmetics/Banner';
import { CardFace } from '../cards/CardArt';
import { Avatar, Button, Card, Empty, Modal, Skeleton, Text, cx } from '../../ui';
import ChestOpening from './ChestOpening';
import Chest from './Chest';

/** Sin cofres (o si la API no contesta). */
const NO_CHESTS = { chests: [], table: [], dailyLimit: 3, opensToday: 0, price: 20 };

/** El dibujo de un premio que no es carta: monedas o un cosmético. */
function PrizeLook({ prize, me }) {
    const { getAvatarSrc } = useTheme();
    if (prize.cosmeticKind === 'banner') return <Banner id={prize.id} />;
    return (
        <span className="grid size-full place-items-center bg-[#17151f] px-2 text-[#fff6e3]">
            {prize.kind === 'coins' && <span className="inline-flex items-center gap-2 text-4xl"><CoinIcon size={34} /><b className="font-title tabular-nums">{prize.coins}</b></span>}
            {prize.cosmeticKind === 'frame' && <CosmeticFrame frame={prize.id}><Avatar size={64} src={getAvatarSrc(me?.logo_url)} name={me?.username} /></CosmeticFrame>}
            {prize.cosmeticKind === 'color' && <span className="block max-w-full truncate text-xl font-extrabold"><CosmeticName color={prize.id}>{me?.username || 'Tu nombre'}</CosmeticName></span>}
        </span>
    );
}

const COSMETIC_TEXT = { frame: 'Marco de avatar', color: 'Color de nombre', banner: 'Banner' };

/** Lo que te ha tocado, como una carta más. */
function PrizeCard({ prize, me }) {
    const isCard = prize.kind === 'card';
    return (
        <CardFace
            cardKey={prize.card}
            rarity={prize.rarity}
            label={prizeShort(prize)}
            text={isCard ? prize.short : prize.kind === 'coins' ? 'Directas a tu saldo' : COSMETIC_TEXT[prize.cosmeticKind]}
            look={isCard ? undefined : <PrizeLook prize={prize} me={me} />}
        />
    );
}

/** Nombre corto del premio, para la carta. */
function prizeShort(prize) {
    if (prize.kind === 'coins') return `${prize.coins} pachanguitas`;
    if (prize.kind === 'card') return prize.label.replace(/^Carta /, '');
    return prize.name || prize.label;
}

/** La línea de debajo del premio. */
function prizeNote(prize) {
    if (prize.converted === 'hand_full') return `Tenías la mano llena: te la pagamos en pachanguitas (+${prize.coins})`;
    if (prize.converted === 'duplicate') return `Ya lo tenías: te lo pagamos a mitad de precio (+${prize.coins})`;
    if (prize.kind === 'card') return 'Va a tu mano de esta liga';
    if (prize.kind === 'cosmetic') return 'Ya está en tu inventario';
    return 'Van a tu saldo';
}

/**
 * Los cofres de competición, en la tienda: uno por liga en juego con cartas.
 * Probabilidades a la vista, contador de la garantía, tope de hoy e historial.
 *
 * @param {Object} props
 * @param {Object} props.me - El usuario (para enseñar el premio con tu foto y nombre).
 * @param {number} props.balance - Tu saldo.
 * @param {Function} [props.onOpened] - Tras abrir (la tienda recarga saldo y cosas).
 */
export default function Chests({ me, balance, onOpened }) {
    const [data, setData] = useState(null);
    const [opening, setOpening] = useState(null); // { phase, prize, chestName, leagueId }
    const [showOdds, setShowOdds] = useState(false);

    const load = useCallback(async () => {
        try {
            setData({ ...NO_CHESTS, ...(await API.get('/chests')) });
        } catch {
            setData(NO_CHESTS);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    // Abrir: la apertura sale al momento (el cofre se va cargando) y el premio le llega
    // cuando el servidor contesta. El saldo y los cosméticos se refrescan al cerrar,
    // para que el menú no destripe el premio antes de verlo.
    const open = async (chest) => {
        const key = Date.now();
        setOpening({ key, prize: null, chestName: chest.name, leagueId: chest.league.id });
        try {
            const res = await API.post('/chests/open', { league_id: chest.league.id });
            setOpening(o => (o && o.key === key ? { ...o, prize: res.prize } : o));
            load();
            onOpened?.();
        } catch (error) {
            setOpening(null);
            showAlert('error', error?.response?.data?.error || 'No se pudo abrir el cofre');
        }
    };

    const closeOpening = () => {
        const wasCosmetic = opening?.prize?.kind === 'cosmetic';
        setOpening(null);
        refreshCoins({ quiet: true });
        if (wasCosmetic) refreshCosmetics();
    };

    if (!data) return <Card><Skeleton /></Card>;

    const left = data.dailyLimit - data.opensToday;
    const currentChest = opening && data.chests.find(c => c.league.id === opening.leagueId);
    const canAgain = Boolean(currentChest) && left > 0 && (balance ?? 0) >= data.price;

    return (
        <Card
            title="Cofres"
            extra={<Text tone="soft" size="xs">Hoy {data.opensToday} de {data.dailyLimit}</Text>}
        >
            {data.chests.length === 0 ? (
                <Empty description="Cada liga en juego con cartas tiene su cofre. Ahora mismo no juegas ninguna." />
            ) : (
                <>
                    <div className="flex flex-col gap-3">
                        {data.chests.map(c => {
                            const why = left <= 0 ? 'Ya has abierto 3 hoy' : (balance ?? 0) < c.price ? `Te faltan ${c.price - (balance ?? 0)}` : null;
                            return (
                                <div
                                    key={c.league.id}
                                    className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-5 gap-y-3.5 rounded-card border-2 border-line bg-raised/50 p-3.5 md:grid-cols-[auto_minmax(0,1fr)_minmax(0,1.1fr)] md:p-4"
                                >
                                    <div className="px-1 py-1.5 md:px-2"><Chest width={108} /></div>
                                    <div className="flex min-w-0 flex-col items-start gap-1.5">
                                        <b className="text-base text-ink">{c.name}</b>
                                        <Text tone="soft" size="sm">
                                            {c.guarantee.left === 1 ? 'El próximo es raro seguro' : `Raro seguro en ${c.guarantee.left} aperturas o menos`}
                                        </Text>
                                        <Button variant="primary" className="mt-1" onClick={() => open(c)} disabled={Boolean(why) || Boolean(opening)} title={why || undefined}>
                                            Abrir · <CoinIcon size={15} /> {c.price}
                                        </Button>
                                        {why && <span className="mt-1 text-xs font-semibold text-warning">{why}</span>}
                                    </div>
                                    {c.history.length > 0 && (
                                        <ul className="col-span-full m-0 flex min-w-0 list-none flex-col gap-1 p-0 text-[13px] text-ink md:col-span-1" aria-label="Tus últimas aperturas">
                                            {c.history.map(h => (
                                                <li key={h.id} className={cx('flex min-w-0 items-center gap-2', `rar-${h.rarity}`)}>
                                                    <i className="card-gem" />
                                                    <span className="truncate">{h.label}</span>
                                                    {h.converted && <small className="shrink-0 text-xs text-ink-soft">+{h.coins}</small>}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    <Button variant="ghost" className="-mb-2 mt-2 -ml-4 text-primary-ink underline underline-offset-4" onClick={() => setShowOdds(true)}>
                        Ver probabilidades
                    </Button>
                    {/* Las probabilidades, en una ventana aparte */}
                    <Modal
                        open={showOdds}
                        onClose={() => setShowOdds(false)}
                        footer={<Button variant="primary" onClick={() => setShowOdds(false)}>Entendido</Button>}
                        title="Probabilidades del cofre"
                        width={560}
                    >
                        <div className="flex flex-col gap-2">
                            {data.table.map(r => (
                                <div
                                    key={r.rarity}
                                    className={cx('grid grid-cols-[84px_52px_minmax(0,1fr)] items-center gap-2 rounded-[10px] border-2 border-(color:--rc) px-3 py-2 text-[13px] sm:grid-cols-[100px_56px_minmax(0,1fr)]', `rar-${r.rarity}`)}
                                >
                                    <b className="text-(color:--rc)">{r.label}</b>
                                    <span className="text-right font-bold tabular-nums">{String(r.pct).replace('.', ',')} %</span>
                                    <span className="text-ink-soft">{r.prizes.join(' · ')}</span>
                                </div>
                            ))}
                            <p className="m-0 mt-1 text-[13px] text-ink-soft">
                                {data.price} pachanguitas, {data.dailyLimit} al día. Tras 10 seguidas sin nada raro, la siguiente es rara o mejor.
                                Las cartas van a tu mano de la liga del cofre. Un cosmético repetido, a mitad de precio.
                                El dado lo tira el servidor y cada apertura queda guardada.
                            </p>
                        </div>
                    </Modal>
                </>
            )}

            {opening && (
                <ChestOpening
                    key={opening.key}
                    chestName={opening.chestName}
                    prize={opening.prize}
                    prizeCard={opening.prize && <PrizeCard prize={opening.prize} me={me} />}
                    note={opening.prize ? prizeNote(opening.prize) : null}
                    onClose={closeOpening}
                    onAgain={canAgain ? () => { refreshCoins({ quiet: true }); if (opening.prize?.kind === 'cosmetic') refreshCosmetics(); open(currentChest); } : undefined}
                />
            )}
        </Card>
    );
}
