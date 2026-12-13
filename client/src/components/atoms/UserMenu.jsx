import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Field, Label, Description } from "@headlessui/react";
import {
    BarChart3,
    ChevronDown,
    ChevronsLeft,
    ChevronsRight,
    CirclePlay,
    FileText,
    Flame,
    House,
    Info,
    LogOut,
    Menu as MenuIcon,
    Monitor,
    Moon,
    Palette,
    Settings,
    ShoppingBag,
    SlidersHorizontal,
    Sun,
    Trophy,
    User,
    CircleHelp,
    Zap,
} from "lucide-react";
import Footer from "./Footer";
import { useTheme } from "../../context/ThemeContext";
import { API } from '../../services/api';
import { showAlert } from './AlertInfo';
import BrandMark from './BrandMark';
import ChangelogModal from './ChangelogModal';
import WelcomeTour from './WelcomeTour';
import CoinBalance from './CoinBalance';
import { CosmeticFrame, CosmeticName, CosmeticTitle } from './cosmetics/Cosmetic';
import { BannerBackground } from './cosmetics/Banner';
import { useEquipped } from '../../hooks/useCosmetics';
import { refreshCoins } from '../../hooks/useCoins';
import { Avatar, Button, Divider, Drawer, Dropdown, Modal, Segmented, Switch, cx } from '../ui';

const SIDER_WIDTH = 240;
const SIDER_COLLAPSED = 80;

/** «Hall of Flame»: la palabra «Flame» se enciende al pasar o al estar en la página (index.css). */
const HallOfFlameLabel = () => (
    <span className="hof-menu-item-wrapper">
        <span className="hof-menu-prefix">Hall of </span>
        <span className="hof-flame-holder">
            <span className="hof-flame-base">Flame</span>
            <span className="hof-flame-fire" aria-hidden="true">Flame</span>
        </span>
    </span>
);

const getMenuItems = (isAdmin) => {
    const items = [
        { label: 'Inicio', to: '/', Icon: House },
        { label: 'Ligas', to: '/leagues', Icon: Trophy },
        { label: 'Clasificación', to: '/clasificacion', tour: 'menu-standing', Icon: BarChart3 },
        { label: 'Predicciones', to: '/predictions', tour: 'menu-predictions', Icon: FileText },
        { label: 'Tienda', to: '/tienda', Icon: ShoppingBag },
        { label: 'Hall of Flame', node: <HallOfFlameLabel />, to: '/hall-of-flame', Icon: Flame, iconClass: 'hof-menu-fire-icon' },
        { label: '¿Está Ganando Guille?', to: '/is-guille-winning', Icon: Zap },
    ];
    if (isAdmin) items.push({ label: 'Administración', to: '/admin', Icon: SlidersHorizontal });
    return items;
};

/** Una fila de Opciones: icono, título y explicación a la izquierda; el control a la derecha. */
function OptionRow({ icon, title, description, control, dim = false }) {
    return (
        <Field className={cx('flex items-center justify-between gap-3.5 py-4', dim && 'opacity-55')}>
            <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className="inline-flex shrink-0 text-primary-ink">{icon}</span>
                <div className="min-w-0">
                    <Label className="block text-sm font-bold text-ink">{title}</Label>
                    <Description className="m-0 text-xs text-ink-soft">{description}</Description>
                </div>
            </div>
            {control}
        </Field>
    );
}

// ── Component ─────────────────────────────────────────────────────────────────
const UserMenu = ({ children }) => {
    const [collapsed, setCollapsed] = useState(false);
    const [user, setUser] = useState(null);
    const equippedTitle = Boolean(useEquipped(user?.id).title);
    const [optionsOpen, setOptionsOpen] = useState(false);
    const [changelogOpen, setChangelogOpen] = useState(false);
    const [changelog, setChangelog] = useState([]);
    const [changelogLoading, setChangelogLoading] = useState(false);

    // La versión que se enseña es la de la entrada más reciente: no hay ningún sitio
    // aparte donde apuntarla, así que no puede contradecir a las novedades.
    const appVersion = changelog.length > 0 ? changelog[0].version : null;

    const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
    const [drawerOpen, setDrawerOpen] = useState(false);

    // Context & settings
    const { themePreference, changeTheme, gifsEnabled, toggleGifs, getAvatarSrc,
        isWorlds, worldsSeason, changeModoWorlds,
        eventPreview, changeEventPreview, setAdminSession } = useTheme();

    const nav = useNavigate();
    const location = useLocation();
    const isAdmin = localStorage.getItem('admin') === 'true';
    const narrow = collapsed && !isMobile;   // barra plegada en escritorio

    // Los temas de evento en pruebas solo se ven con la sesión de un admin abierta.
    useEffect(() => {
        setAdminSession(isAdmin);
        return () => setAdminSession(false);
    }, [isAdmin, setAdminSession]);

    // Se pide al abrir Opciones y no al cargar la web: es lo único que la usa, y no
    // hay motivo para gastar una llamada en cada visita.
    useEffect(() => {
        if (!optionsOpen || changelog.length > 0) return;
        let cancelled = false;

        setChangelogLoading(true);
        API.get('/changelog/get')
            // Array.isArray y no confiar en el 2xx: una respuesta con forma rara no
            // debe llegar nunca al estado.
            .then(data => { if (!cancelled) setChangelog(Array.isArray(data) ? data : []); })
            .catch(() => { if (!cancelled) setChangelog([]); })
            .finally(() => { if (!cancelled) setChangelogLoading(false); });

        return () => { cancelled = true; };
    }, [optionsOpen, changelog.length]);

    // El perfil avisa cuando cambias el nombre o la foto: así el menú se actualiza
    // sin recargar.
    useEffect(() => {
        const onUpdated = (e) => { if (e.detail) setUser(prev => ({ ...prev, ...e.detail })); };
        window.addEventListener('pachanga:user-updated', onUpdated);
        return () => window.removeEventListener('pachanga:user-updated', onUpdated);
    }, []);

    useEffect(() => {
        API.getUserByToken()
            .then(data => {
                setUser(data);
                // Después de la sesión y no a la vez: es al cargarla cuando el
                // servidor paga la moneda del día, y así el aviso sale ya.
                refreshCoins();
            })
            .catch(() => {
                showAlert('error', "Sesión expirada");
                nav('/login');
            });

        const handleResize = () => {
            if (window.innerWidth <= 992) setCollapsed(true);
            setIsMobile(window.innerWidth <= 768);
        };
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [nav]);

    // La marca de agua del modo Worlds va fija a la ventana, pero el contenido
    // está desplazado por la barra lateral. Sin esto, el escudo aparece descentrado
    // hacia la izquierda. Se publica la anchura real para que el CSS la descuente.
    const siderWidth = isMobile ? 0 : (collapsed ? SIDER_COLLAPSED : SIDER_WIDTH);
    useEffect(() => {
        document.documentElement.style.setProperty('--shell-offset', `${siderWidth}px`);
        return () => document.documentElement.style.setProperty('--shell-offset', '0px');
    }, [siderWidth]);

    // ── Tour de bienvenida ──
    // Se abre solo la primera vez que alguien entra, y luego cuando lo pide desde su
    // menú. Siempre sobre Inicio, que es la pantalla que explica: si se pide desde
    // otra, primero se va a Inicio y se espera a que se pinte.
    //
    // 'idle' → 'pending' (pedido; espera a estar en Inicio, en escritorio) → 'open' → 'idle'.
    /** @type {['idle'|'pending'|'open', Function]} */
    const [tour, setTour] = useState('idle');
    const tourKey = user?.id ? `pachanga.tour.${user.id}` : null;

    useEffect(() => {
        if (!tourKey) return;
        let seen = true;
        try { seen = localStorage.getItem(tourKey) === 'seen'; } catch { /* sin almacenamiento: no se insiste */ }
        if (!seen) setTour(t => (t === 'idle' ? 'pending' : t));
    }, [tourKey]);

    useEffect(() => {
        // En móvil no hay tour: el menú vive plegado en el cajón y la mitad de los
        // pasos no tendrían a qué señalar. Queda pendiente para cuando entre desde el
        // ordenador, porque no se marca como visto.
        if (isMobile || tour !== 'pending' || location.pathname !== '/') return;
        // Inicio carga sus datos al montarse; el margen es para que existan las
        // tarjetas que el tour señala.
        const t = setTimeout(() => {
            setTour('open');
        }, 1200);
        return () => clearTimeout(t);
    }, [tour, location.pathname, isMobile]);

    const startTour = () => {
        if (location.pathname !== '/') nav('/');
        setTour('pending');
    };

    const closeTour = () => {
        setTour('idle');
        if (tourKey) {
            try { localStorage.setItem(tourKey, 'seen'); } catch { /* sin almacenamiento */ }
        }
    };

    const go = (path) => {
        nav(path);
        if (isMobile) setDrawerOpen(false);
    };

    const logout = async () => {
        try {
            await API.post('/users/logout');
        } catch (error) {
            console.error("Logout error:", error);
        }
        localStorage.removeItem('admin');
        showAlert('success', "Has cerrado sesión correctamente");
        nav('/login');
    };

    const userMenuItems = [
        { key: 'profile', label: 'Mi Perfil', icon: <User size={16} />, onClick: () => go('/user') },
        ...(isMobile ? [] : [{ key: 'tour', label: 'Ver tutorial', icon: <CircleHelp size={16} />, onClick: startTour }]),
        { type: 'divider' },
        { key: 'logout', label: 'Cerrar sesión', icon: <LogOut size={16} />, danger: true, onClick: logout },
    ];

    const sidebarContent = (
        <div className="flex min-h-full flex-col">
            {/* Logo */}
            <div className="flex shrink-0 items-center justify-center p-5">
                <BrandMark
                    logoWidth={narrow ? 32 : 120}
                    crestSize={narrow ? 32 : 56}
                    wordmark={!narrow}
                    // El rótulo del MSI es más ancho que la barra plegada.
                    className={narrow ? '[&_.event-crest]:max-w-14' : undefined}
                    onClick={() => go('/')}
                />
            </div>

            {/* Quién eres: tarjeta con tu banner; despliega el menú de usuario */}
            <div className={cx('mb-5 shrink-0', narrow ? 'px-2' : 'px-4')}>
                <Dropdown items={userMenuItems} anchor="bottom start" className={narrow ? undefined : 'w-(--button-width)'}>
                    <button
                        type="button"
                        aria-label={narrow ? `Menú de ${user?.username ?? 'usuario'}` : undefined}
                        className={cx(
                            'cos-banner-host pg-focus flex w-full cursor-pointer items-center gap-3 rounded-[12px] border-2 border-sider-line bg-card p-2 text-left text-sider-ink transition-colors hover:border-edge',
                            narrow && 'justify-center',
                        )}
                    >
                        {/* Tu banner, de fondo de la tarjeta */}
                        <BannerBackground userId={user?.id} still veil="left" />
                        <CosmeticFrame userId={user?.id}>
                            <Avatar size={narrow ? 28 : 36} src={getAvatarSrc(user?.logo_url)} name={user?.username} />
                        </CosmeticFrame>
                        {!narrow && (
                            <>
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-[13px] font-bold">
                                        <CosmeticName userId={user?.id}>{user?.username}</CosmeticName>
                                    </span>
                                    {/* El título, si lleva; si no, el rol de siempre. */}
                                    {equippedTitle
                                        ? <CosmeticTitle userId={user?.id} style={{ display: 'block' }} />
                                        : <span className="block text-[11px] text-sider-muted">{isAdmin ? 'Administrador' : 'Jugador'}</span>}
                                </span>
                                <ChevronDown size={16} aria-hidden="true" className="shrink-0 opacity-60" />
                            </>
                        )}
                    </button>
                </Dropdown>
                {/* Monedas: pinchando, al historial del perfil */}
                <div className={cx('mt-2.5 flex', narrow ? 'justify-center' : '[&>span]:w-full [&_button]:w-full')}>
                    <CoinBalance compact={narrow} onClick={() => go('/user#monedas')} />
                </div>
            </div>

            {/* Navegación */}
            <nav aria-label="Menú principal" className="flex-1">
                <ul className="m-0 list-none p-0">
                    {getMenuItems(isAdmin).map((item) => {
                        const { label, node, to, tour: tourId, Icon, iconClass } = item;
                        const current = location.pathname === to;
                        return (
                            <li key={to}>
                                <Link
                                    to={to}
                                    data-tour={tourId}
                                    aria-current={current ? 'page' : undefined}
                                    aria-label={narrow ? label : undefined}
                                    title={narrow ? label : undefined}
                                    onClick={() => { if (isMobile) setDrawerOpen(false); }}
                                    className={cx('pg-nav-item', narrow && 'justify-center px-0')}
                                >
                                    <Icon size={18} aria-hidden="true" className={cx('shrink-0', iconClass)} />
                                    {!narrow && <span className="truncate">{node || label}</span>}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            {/* Opciones, abajo */}
            <div className="shrink-0 border-t-2 border-sider-line px-3 py-3">
                <Button
                    variant="ghost"
                    block
                    icon={<Settings size={18} />}
                    aria-label={narrow ? 'Opciones' : undefined}
                    onClick={() => {
                        setOptionsOpen(true);
                        if (isMobile) setDrawerOpen(false);
                    }}
                    className={cx('text-sider-muted hover:text-sider-ink', narrow ? 'justify-center' : 'justify-start pl-3')}
                >
                    {!narrow && 'Opciones'}
                </Button>
            </div>

            {/* Plegar / desplegar (solo escritorio) */}
            {!isMobile && (
                <button
                    type="button"
                    onClick={() => setCollapsed(c => !c)}
                    aria-label={collapsed ? 'Desplegar menú' : 'Plegar menú'}
                    aria-expanded={!collapsed}
                    className="pg-focus grid h-12 shrink-0 cursor-pointer place-items-center border-0 bg-canvas text-sider-muted transition-colors hover:text-sider-ink"
                >
                    {collapsed ? <ChevronsRight size={18} aria-hidden="true" /> : <ChevronsLeft size={18} aria-hidden="true" />}
                </button>
            )}
        </div>
    );

    return (
        <div className="main-layout min-h-screen">
            {/* Barra lateral de escritorio */}
            {!isMobile && (
                <aside
                    className="fixed inset-y-0 left-0 z-[1000] overflow-y-auto overflow-x-hidden border-r-2 border-sider-line bg-sider text-sider-ink transition-[width] duration-200 motion-reduce:transition-none"
                    style={{ width: siderWidth }}
                >
                    {sidebarContent}
                </aside>
            )}

            {/* Cajón de móvil */}
            {isMobile && (
                <Drawer
                    open={drawerOpen}
                    onClose={() => setDrawerOpen(false)}
                    side="left"
                    width={280}
                    label="Menú"
                    panelClassName="bg-sider text-sider-ink"
                >
                    {sidebarContent}
                </Drawer>
            )}

            {/* Cabecera de móvil */}
            {isMobile && (
                <header className="fixed inset-x-0 top-0 z-[999] flex h-14 items-center justify-between gap-3 border-b-2 border-sider-line bg-sider px-3">
                    <Button
                        variant="ghost"
                        icon={<MenuIcon size={20} />}
                        aria-label="Abrir menú"
                        aria-expanded={drawerOpen}
                        onClick={() => setDrawerOpen(true)}
                        className="size-11"
                    />
                    {/* El logo es casi cuadrado: a 44px cabe en la cabecera de 56 sin salirse. */}
                    <BrandMark logoWidth={44} crestSize={32} onClick={() => nav("/")} />
                    <div className="flex items-center gap-2">
                        <CoinBalance compact onClick={() => nav('/user#monedas')} />
                        <button type="button" onClick={() => nav("/user")} aria-label="Mi perfil" className="pg-focus cursor-pointer rounded-full border-0 bg-transparent p-0">
                            <Avatar size={32} src={getAvatarSrc(user?.logo_url)} name={user?.username} />
                        </button>
                    </div>
                </header>
            )}

            {/* ── Opciones ── */}
            <Modal
                open={optionsOpen}
                onClose={() => setOptionsOpen(false)}
                title="Configuración"
                icon={<Settings size={18} />}
                width="sm"
            >
                <div className="flex flex-col">
                    {/* ── Modo Worlds ──
                        Solo aparece mientras hay mundial en curso. El resto del año esta
                        fila no existe, para no dejar en Opciones un interruptor que no
                        hace nada once meses de cada doce. */}
                    {worldsSeason && (
                        <>
                            <OptionRow
                                icon={<Trophy size={18} />}
                                title="Modo Worlds"
                                description={`Activo mientras dure ${worldsSeason.league?.name || 'el mundial'}. Apágalo para volver a tu tema de siempre.`}
                                control={<Switch checked={isWorlds} onChange={changeModoWorlds} />}
                            />
                            <Divider />
                        </>
                    )}

                    {/* Apariencia */}
                    <div className={cx('py-4', isWorlds && 'opacity-55')}>
                        <div className="mb-3.5 flex items-center gap-2.5">
                            <Palette size={18} aria-hidden="true" className="shrink-0 text-primary-ink" />
                            <div>
                                <p id="opt-theme-title" className="m-0 text-sm font-bold text-ink">Apariencia del sitio web</p>
                                <p className="m-0 text-xs text-ink-soft">
                                    {isWorlds ? 'No disponible mientras el modo Worlds esté activo' : 'Elige el tema de la interfaz'}
                                </p>
                            </div>
                        </div>
                        <Segmented
                            aria-labelledby="opt-theme-title"
                            block
                            value={themePreference}
                            onChange={changeTheme}
                            disabled={isWorlds}
                            options={[
                                { value: 'system', label: 'Sistema', icon: <Monitor size={16} /> },
                                { value: 'dark', label: 'Oscuro', icon: <Moon size={16} /> },
                                { value: 'light', label: 'Claro', icon: <Sun size={16} /> },
                            ]}
                        />
                    </div>

                    <Divider />

                    {/* Temas de evento, en pruebas: solo para admin y solo en su navegador. */}
                    {isAdmin && (
                        <>
                            <div className="py-4">
                                <div className="mb-3.5 flex items-center gap-2.5">
                                    <Trophy size={18} aria-hidden="true" className="shrink-0 text-primary-ink" />
                                    <div>
                                        <p id="opt-event-title" className="m-0 text-sm font-bold text-ink">Probar temas de evento</p>
                                        <p className="m-0 text-xs text-ink-soft">
                                            Solo para admin: lo ves tú, en este navegador. Worlds no tiene modo claro.
                                        </p>
                                    </div>
                                </div>
                                <Segmented
                                    aria-labelledby="opt-event-title"
                                    block
                                    size="sm"
                                    className="whitespace-nowrap *:flex-auto"
                                    value={eventPreview ?? 'none'}
                                    onChange={(v) => changeEventPreview(v === 'none' ? null : v)}
                                    options={[
                                        { value: 'none', label: 'Ninguno' },
                                        { value: 'worlds', label: 'Worlds' },
                                        { value: 'first-stand', label: 'First Stand' },
                                        { value: 'msi', label: 'MSI' },
                                    ]}
                                />
                            </div>
                            <Divider />
                        </>
                    )}

                    {/* Gifs */}
                    <OptionRow
                        icon={<CirclePlay size={18} />}
                        title="Habilitar gifs"
                        description="Controla si se muestran GIFs animados"
                        control={<Switch checked={gifsEnabled} onChange={toggleGifs} />}
                    />

                    <Divider />

                    {/* Versión: la de la entrada más reciente de las novedades. */}
                    <div className="flex items-center justify-between gap-3.5 py-4">
                        <div className="flex items-center gap-2.5">
                            <Info size={18} aria-hidden="true" className="shrink-0 text-primary-ink" />
                            <div>
                                <p className="m-0 text-sm font-bold text-ink">Versión de la Pachanga</p>
                                <p className="m-0 text-xs text-ink-soft">
                                    {changelogLoading ? 'cargando…' : (appVersion || 'sin novedades')}
                                </p>
                            </div>
                        </div>
                        <Button size="sm" disabled={!appVersion} onClick={() => setChangelogOpen(true)}>Ver más</Button>
                    </div>
                </div>

                {/* Dentro de Opciones a propósito: un diálogo anidado es lo que Headless UI
                    sabe apilar (el de fuera no se cierra al pulsar en el de dentro). */}
                <ChangelogModal
                    open={changelogOpen}
                    onClose={() => setChangelogOpen(false)}
                    entries={changelog}
                    loading={changelogLoading}
                />
            </Modal>

            <WelcomeTour open={tour === 'open' && !isMobile} onClose={closeTour} />

            {/* Contenido */}
            <div
                className="site-layout flex min-h-screen flex-col transition-[margin] duration-200 motion-reduce:transition-none"
                style={{ marginLeft: siderWidth, paddingTop: isMobile ? 56 : 0 }}
            >
                <main className="min-h-[calc(100vh-70px)]">
                    {children}
                </main>
                <Footer />
            </div>
        </div>
    );
};

export default UserMenu;
