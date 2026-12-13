import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { API } from '../../services/api';
import { showAlert } from '../atoms/AlertInfo';
import { CoinIcon } from '../atoms/CoinBalance';
import { refreshCoins } from '../../hooks/useCoins';
import { refreshCosmetics } from '../../hooks/useCosmetics';
import { useTheme } from '../../context/ThemeContext';
import { CosmeticFrame, CosmeticName, CosmeticTitle } from '../atoms/cosmetics/Cosmetic';
import { Banner, BannerBackground } from '../atoms/cosmetics/Banner';
import ShopItem, { ItemGrid, NameSample, OwnedTag, Price } from '../atoms/cosmetics/ShopItem';
import { CardEmblem, CardFace } from '../atoms/cards/CardArt';
import { isLegendary } from '../atoms/cards/holo';
import Chests from '../atoms/chests/Chests';
import { Avatar, Button, Card, Empty, Popconfirm, Select, Skeleton, StickerTitle, Text, cx } from '../ui';
import { matchName } from '../../utils/cards';

/** «a las 18:00», para la carta del partido. */
const hourOf = (date) => new Date(date).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });

/** Lo que falte en la respuesta, vacío: la tienda sale aunque no haya nada a la venta. */
const EMPTY_SHOP = { items: [], owned: [], cardLeagues: [], matchCards: [], showcase: null, balance: 0, cap: 150 };

const PAGE = 'mx-auto flex max-w-[1100px] flex-col gap-5 px-3 pb-10 pt-3';
/** Botón pequeño, pero de 44 px donde se toca con el dedo. */
const SMALL_BTN = 'pointer-coarse:min-h-11';

const Hint = ({ children }) => <Text tone="soft" size="xs">{children}</Text>;

/**
 * La tienda (fases 3 y 6 de cartas y cofres): cartas para una liga y cosméticos para
 * siempre (marcos, colores de nombre, títulos y banners), con pachanguitas. Arriba,
 * el escaparate de la semana (con una rebaja) y la carta de los partidos de hoy.
 *
 * Las reglas las pone el servidor (server/utils/shop.js): saldo, que no
 * se compre dos veces. Aquí se enseña qué hay, cómo te queda y lo que diga si algo
 * no vale.
 */
export default function Shop() {
    const { getAvatarSrc } = useTheme();
    const [shop, setShop] = useState(null);
    const [failed, setFailed] = useState(false);
    const [me, setMe] = useState(null);
    const [leagueId, setLeagueId] = useState(null);
    const [busy, setBusy] = useState(null);
    const [preview, setPreview] = useState({});

    const load = useCallback(async () => {
        try {
            const [res, user] = await Promise.all([API.get('/shop'), API.getUserByToken().catch(() => null)]);
            const s = { ...EMPTY_SHOP, ...res };
            setFailed(false);
            setShop(s);
            setMe(user);
            setLeagueId(prev => (s.cardLeagues.some(l => l.id === prev) ? prev : s.cardLeagues[0]?.id ?? null));
        } catch {
            setFailed(true);
            showAlert('error', 'No se pudo cargar la tienda');
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const owned = useMemo(() => Object.fromEntries((shop?.owned || []).map(o => [o.item_id, o])), [shop]);
    const equippedOf = (kind) => shop?.items.find(i => i.kind === kind && owned[i.id]?.equipped)?.id ?? null;

    const buyMatchCard = async (offer) => {
        setBusy(`match:${offer.match.id}`);
        try {
            await API.post('/shop/match-card', { match_id: offer.match.id });
            showAlert('success', `${offer.label} de ${matchName(offer.match)} a tu mano. Solo vale en ese partido.`);
            refreshCoins({ quiet: true });
            await load();
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo comprar');
        } finally {
            setBusy(null);
        }
    };

    const buy = async (item) => {
        setBusy(item.id);
        try {
            await API.post('/shop/buy', { item_id: item.id, league_id: item.kind === 'card' ? leagueId : undefined });
            showAlert('success', item.kind === 'card' ? `${item.label} a tu mano` : `${item.label} es tuyo. Póntelo cuando quieras.`);
            refreshCoins({ quiet: true });
            await load();
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo comprar');
        } finally {
            setBusy(null);
        }
    };

    const equip = async (item, on) => {
        setBusy(item.id);
        try {
            await API.post('/shop/equip', on ? { item_id: item.id } : { slot: item.kind });
            await Promise.all([load(), refreshCosmetics()]);
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo cambiar');
        } finally {
            setBusy(null);
        }
    };

    if (!shop) {
        return (
            <div className={PAGE}>
                <Card>
                    {failed
                        ? <Empty description="No se pudo cargar la tienda" action={<Button onClick={load}>Reintentar</Button>} />
                        : <Skeleton lines={8} />}
                </Card>
            </div>
        );
    }

    const league = shop.cardLeagues.find(l => l.id === leagueId);
    const byKind = (kind) => shop.items.filter(i => i.kind === kind);

    // Lo que se ve en «Así te ven»: lo puesto, o lo que estés mirando.
    const shown = {
        frame: preview.frame !== undefined ? preview.frame : equippedOf('frame'),
        color: preview.color !== undefined ? preview.color : equippedOf('color'),
        title: preview.title !== undefined ? preview.title : shop.items.find(i => i.id === equippedOf('title'))?.label ?? null,
        banner: preview.banner !== undefined ? preview.banner : equippedOf('banner'),
    };
    const avatar = (size, frame) => (
        <CosmeticFrame frame={frame}>
            <Avatar size={size} src={getAvatarSrc(me?.logo_url)} name={me?.username} />
        </CosmeticFrame>
    );
    const colorName = (item) => <NameSample><CosmeticName color={item.id}>{me?.username || 'Tu nombre'}</CosmeticName></NameSample>;
    const bannerThumb = (item) => <Banner id={item.id} still className="h-16 w-full rounded-[8px]" />;
    const previewProps = (item) => ({
        onMouseEnter: () => setPreview({ [item.kind]: item.kind === 'title' ? item.label : item.id }),
        onMouseLeave: () => setPreview({}),
    });

    /** El botón de comprar, con su confirmación. */
    const buyButton = ({ title, description, price, busyKey, onConfirm, blocked = false }) => {
        const short = shop.balance < price;
        return (
            <Popconfirm title={title} description={description} okText="Comprar" cancelText="Cancelar" onConfirm={onConfirm} disabled={short || blocked}>
                <Button
                    size="sm"
                    variant="primary"
                    className={SMALL_BTN}
                    disabled={short || blocked}
                    loading={busy === busyKey}
                    title={short ? `Te faltan ${price - shop.balance}` : undefined}
                >
                    Comprar
                </Button>
            </Popconfirm>
        );
    };
    const buyCard = (item) => buyButton({
        title: `¿Comprar ${item.label}?`,
        description: league ? `Para ${league.name}. Cuesta ${item.price}; te quedarán ${shop.balance - item.price}.` : 'No juegas ninguna liga con cartas',
        price: item.price,
        busyKey: item.id,
        onConfirm: () => buy(item),
        blocked: !league,
    });

    /** El pie de cada cosmético: precio o «Tuyo», y comprar, ponérselo o quitárselo. */
    const cosmeticFoot = (item) => {
        const mine = owned[item.id];
        if (!mine) {
            return (
                <>
                    <Price value={item.price} base={item.basePrice} />
                    {buyButton({
                        title: `¿Comprar «${item.label}»?`,
                        description: `Cuesta ${item.price} pachanguitas. Te quedarán ${shop.balance - item.price}.`,
                        price: item.price,
                        busyKey: item.id,
                        onConfirm: () => buy(item),
                    })}
                </>
            );
        }
        return (
            <>
                <OwnedTag on={mine.equipped} />
                <Button size="sm" className={SMALL_BTN} onClick={() => equip(item, !mine.equipped)} loading={busy === item.id}>
                    {mine.equipped ? 'Quitármelo' : 'Ponérmelo'}
                </Button>
            </>
        );
    };

    const cosmeticSection = (kind, title, hint, render) => (
        <Card title={title} extra={<Hint>{hint}</Hint>}>
            {byKind(kind).length === 0 ? <Empty compact description="Ahora mismo no hay nada a la venta." /> : (
                <ItemGrid>
                    {byKind(kind).map(item => (
                        <ShopItem key={item.id} look={render(item)} name={item.label} on={owned[item.id]?.equipped} legendary={isLegendary(item)} {...previewProps(item)}>
                            {cosmeticFoot(item)}
                        </ShopItem>
                    ))}
                </ItemGrid>
            )}
        </Card>
    );

    return (
        <div className={PAGE}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <StickerTitle as="h1" size="lg">Tienda</StickerTitle>
                <span className="inline-flex items-center gap-1.5 rounded-btn border-2 border-edge bg-tag px-3 py-1.5 text-[13px] text-tag-ink">
                    <CoinIcon size={17} /><b className="tabular-nums">{shop.balance}</b> / {shop.cap} pachanguitas
                </span>
            </div>

            {/* «Así te ven»: se queda pegado arriba al bajar, para ver cómo te queda cada
                artículo sin volver a subir. En el móvil, debajo de la cabecera fija (56 px). */}
            <Card padding="none" className="sticky top-16 z-5 md:top-2">
                <div className="cos-banner-host flex flex-col gap-2.5 rounded-btn px-3.5 py-2.5 md:px-5 md:py-4">
                    <BannerBackground banner={shown.banner || null} veil="left" />
                    <div className="flex items-center gap-3.5">
                        {avatar(56, shown.frame)}
                        <div className="flex min-w-0 flex-col">
                            <Text tone="soft" size="xs" strong>Así te ven</Text>
                            <span className="text-lg font-bold leading-tight text-ink"><CosmeticName color={shown.color}>{me?.username || 'Tú'}</CosmeticName></span>
                            <CosmeticTitle title={shown.title} />
                        </div>
                    </div>
                    <Text tone="soft" size="xs" className="hidden md:block">
                        Pasa por encima de un artículo para ver cómo te queda. Lo que te pones sale en la clasificación, el Hall of Flame y tu perfil.
                    </Text>
                </div>
            </Card>

            {/* El escaparate de la semana: 4 artículos al azar, todos rebajados. Cambia cada lunes. */}
            {shop.showcase?.items?.length > 0 && (
                <Card title="Escaparate de la semana" extra={<Hint>Cambia {shop.showcase.daysLeft === 1 ? 'mañana' : `en ${shop.showcase.daysLeft} días`}</Hint>}>
                    <ItemGrid>
                        {shop.showcase.items.map(item => {
                            const isCard = item.kind === 'card';
                            return (
                                <ShopItem
                                    key={item.id}
                                    name={isCard ? `Carta · ${item.label}` : item.label}
                                    on={owned[item.id]?.equipped}
                                    legendary={isLegendary(item)}
                                    discount={item.deal ? item.discount ?? 30 : undefined}
                                    look={isCard ? <span className={`rar-${item.rarity}`}><CardEmblem cardKey={item.card} /></span>
                                        : item.kind === 'frame' ? avatar(48, item.id)
                                            : item.kind === 'color' ? colorName(item)
                                                : item.kind === 'title' ? <CosmeticTitle title={item.label} />
                                                    : bannerThumb(item)}
                                    {...(isCard ? {} : previewProps(item))}
                                >
                                    {isCard ? <><Price value={item.price} base={item.basePrice} />{buyCard(item)}</> : cosmeticFoot(item)}
                                </ShopItem>
                            );
                        })}
                    </ItemGrid>
                </Card>
            )}

            {/* La carta de cada partido de hoy: barata, solo vale en ese partido */}
            {shop.matchCards?.length > 0 && (
                <Card title="Carta del partido" extra={<Hint>Hoy · hasta que empiece</Hint>}>
                    <div className="flex flex-col gap-3">
                        {shop.matchCards.map(o => (
                            <div
                                key={o.match.id}
                                className={cx('grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-btn border-2 border-(color:--rc) bg-raised/50 px-3 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]', `rar-${o.rarity}`)}
                            >
                                <CardEmblem cardKey={o.card} />
                                <div className="flex min-w-0 flex-col leading-snug">
                                    <b className="text-sm text-ink">{o.label} · {matchName(o.match)}</b>
                                    <Text as="small" tone="soft" size="xs">{o.league?.name} · a las {hourOf(o.match.date)} · solo vale en este partido</Text>
                                </div>
                                <div className="col-span-full flex items-center justify-between gap-3 sm:col-span-1">
                                    {o.bought ? <OwnedTag on>En tu mano</OwnedTag> : (
                                        <>
                                            <Price value={o.price} base={o.basePrice} />
                                            {buyButton({
                                                title: `¿Comprar ${o.label} para ${matchName(o.match)}?`,
                                                description: `Cuesta ${o.price}; te quedarán ${shop.balance - o.price}. Caduca si no la juegas antes de que empiece.`,
                                                price: o.price,
                                                busyKey: `match:${o.match.id}`,
                                                onConfirm: () => buyMatchCard(o),
                                            })}
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Los cofres de competición: uno por liga en juego con cartas */}
            <Chests me={me} balance={shop.balance} onOpened={load} />

            <Card
                title="Cartas"
                extra={shop.cardLeagues.length > 0 && (
                    <Select
                        value={leagueId}
                        onChange={setLeagueId}
                        options={shop.cardLeagues.map(l => ({ value: l.id, label: l.name }))}
                        className="w-44 sm:w-56"
                        aria-label="Liga donde va la carta"
                    />
                )}
            >
                {shop.cardLeagues.length === 0 ? (
                    <Empty description="Ahora mismo no juegas ninguna liga con cartas." />
                ) : (
                    <>
                        <p className="m-0 mb-4 text-[13px] text-ink-soft">
                            Van a tu mano de <b className="text-ink">{league?.name}</b> (tienes {league?.inHand}) y caducan cuando acaba la liga. Puedes jugar 2 por jornada, cada una una vez (el Chivato y el Espejo aparte).
                            La Doble no se vende: sale en la carta gratis y en los cofres.
                        </p>
                        <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-[repeat(auto-fill,160px)] sm:gap-x-4">
                            {byKind('card').map(item => (
                                <div key={item.id} className="flex min-w-0 flex-col gap-3">
                                    <CardFace cardKey={item.card} rarity={item.rarity} label={item.label} text={item.description} title={item.description} />
                                    {/* Tres cartas en fila no dejan sitio en el móvil para precio y botón uno al lado del otro */}
                                    <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
                                        <Price value={item.price} base={item.basePrice} />
                                        {buyCard(item)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </Card>

            {cosmeticSection('frame', 'Marcos de avatar', 'Para siempre', item => avatar(48, item.id))}
            {cosmeticSection('color', 'Colores de nombre', 'Para siempre', colorName)}
            {cosmeticSection('title', 'Títulos', 'Para siempre', item => (
                <span className="flex max-w-full flex-col items-center">
                    <NameSample small>{me?.username || 'Tu nombre'}</NameSample>
                    <CosmeticTitle title={item.label} />
                </span>
            ))}
            {cosmeticSection('banner', 'Banners', 'Tu perfil, tu tarjeta y tu fila en la clasificación', bannerThumb)}
        </div>
    );
}
