import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Store } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { API } from '../../../services/api';
import { showAlert } from '../AlertInfo';
import { refreshCosmetics } from '../../../hooks/useCosmetics';
import { useTheme } from '../../../context/ThemeContext';
import { CosmeticFrame, CosmeticName, CosmeticTitle } from './Cosmetic';
import { Banner } from './Banner';
import ShopItem, { ItemGrid, NameSample, OwnedTag, Price } from './ShopItem';
import { isLegendary } from '../cards/holo';
import { Avatar, Button, Card, Empty, Progress, Skeleton, Text } from '../../ui';

/** Botón pequeño, pero de 44 px donde se toca con el dedo. */
const SMALL_BTN = 'pointer-coarse:min-h-11';

/** Los tipos de cosmético, en el orden en que se enseñan. */
const KINDS = [
    { kind: 'frame', title: 'Marcos de avatar' },
    { kind: 'color', title: 'Colores de nombre' },
    { kind: 'title', title: 'Títulos' },
    { kind: 'banner', title: 'Banners' },
];

/**
 * El inventario del perfil: todo lo que has desbloqueado (marcos, colores de nombre
 * y títulos) para ponértelo o quitártelo, lo que te falta (apagado, con su precio en
 * la tienda). Las cartas tienen su propia pestaña en el perfil (ProfileCards).
 *
 * Los datos son los de la tienda (GET /shop): no hay un sitio aparte que pueda
 * contradecirla.
 *
 * @param {Object} props
 * @param {Object} props.user - El usuario de la sesión (id, username, logo_url).
 * @param {boolean} [props.preview=true] - Enseñar «Así te ven». En el perfil no hace
 *   falta: la cabecera ya lo enseña.
 */
export default function Inventory({ user, preview = true }) {
    const { getAvatarSrc } = useTheme();
    const nav = useNavigate();
    const [shop, setShop] = useState(null);
    const [busy, setBusy] = useState(null);

    const load = useCallback(async () => {
        try {
            setShop(await API.get('/shop'));
        } catch {
            showAlert('error', 'No se pudo cargar tu inventario');
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const owned = useMemo(() => Object.fromEntries((shop?.owned || []).map(o => [o.item_id, o])), [shop]);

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

    if (!shop) return <Card><Skeleton lines={6} /></Card>;

    const cosmetics = (shop.items || []).filter(i => i.kind !== 'card');
    const unlocked = cosmetics.filter(i => owned[i.id]).length;
    const name = user?.username || 'Tú';

    /** Cómo se ve cada cosmético, en pequeño. */
    const look = (item) => {
        if (item.kind === 'frame') {
            return (
                <CosmeticFrame frame={item.id}>
                    <Avatar size={44} src={getAvatarSrc(user?.logo_url)} name={user?.username} />
                </CosmeticFrame>
            );
        }
        if (item.kind === 'color') return <NameSample><CosmeticName color={item.id}>{name}</CosmeticName></NameSample>;
        if (item.kind === 'banner') return <Banner id={item.id} still={!owned[item.id]} className="h-16 w-full rounded-[8px]" />;
        return <CosmeticTitle title={item.label} />;
    };

    if (cosmetics.length === 0) return <Card><Empty description="Ahora mismo no hay cosméticos en la tienda." /></Card>;

    return (
        <div className="flex flex-col gap-5">
            <Card>
                {preview && (
                    <div className="mb-3 flex items-center gap-3.5">
                        <CosmeticFrame userId={user?.id}>
                            <Avatar size={56} src={getAvatarSrc(user?.logo_url)} name={user?.username} />
                        </CosmeticFrame>
                        <div className="flex min-w-0 flex-1 flex-col">
                            <Text tone="soft" size="xs" strong>Así te ven</Text>
                            <span className="text-lg font-bold leading-tight text-ink"><CosmeticName userId={user?.id}>{name}</CosmeticName></span>
                            <CosmeticTitle userId={user?.id} />
                        </div>
                    </div>
                )}
                <p className="m-0 mb-2 text-[13px] text-ink-soft">Desbloqueados <b className="text-ink">{unlocked}</b> de {cosmetics.length}</p>
                <Progress value={Math.round((unlocked / cosmetics.length) * 100)} label="Cosméticos desbloqueados" />
            </Card>

            {KINDS.map(({ kind, title }) => {
                const items = cosmetics.filter(i => i.kind === kind)
                    .sort((a, b) => Number(Boolean(owned[b.id])) - Number(Boolean(owned[a.id])));
                const mine = items.filter(i => owned[i.id]).length;
                return (
                    <Card key={kind} title={title} extra={<Text tone="soft" size="xs">{mine} de {items.length}</Text>}>
                        <ItemGrid>
                            {items.map(item => {
                                const o = owned[item.id];
                                return (
                                    <ShopItem key={item.id} look={look(item)} name={item.label} on={o?.equipped} locked={!o} legendary={isLegendary(item)}>
                                        {o ? (
                                            <>
                                                <OwnedTag on={o.equipped} />
                                                <Button size="sm" className={SMALL_BTN} onClick={() => equip(item, !o.equipped)} loading={busy === item.id}>
                                                    {o.equipped ? 'Quitármelo' : 'Ponérmelo'}
                                                </Button>
                                            </>
                                        ) : (
                                            <>
                                                <Price value={item.price} />
                                                <Button size="sm" className={SMALL_BTN} icon={<Store size={14} />} onClick={() => nav('/tienda')}>Tienda</Button>
                                            </>
                                        )}
                                    </ShopItem>
                                );
                            })}
                        </ItemGrid>
                    </Card>
                );
            })}
        </div>
    );
}
