import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Loader2, Lock, Mail, Pencil, Trophy, X } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { API } from '../../services/api';
import { showAlert } from '../atoms/AlertInfo';
import Inventory from '../atoms/cosmetics/Inventory';
import ProfileCards from '../atoms/cards/ProfileCards';
import { useTheme as useAppTheme } from '../../context/ThemeContext';
import CoinHistory from '../atoms/CoinHistory';
import { CoinIcon } from '../atoms/CoinBalance';
import useCoins, { refreshCoins } from '../../hooks/useCoins';
import { useEquipped } from '../../hooks/useCosmetics';
import { CosmeticFrame, CosmeticName, CosmeticTitle } from '../atoms/cosmetics/Cosmetic';
import { Banner } from '../atoms/cosmetics/Banner';
import { Avatar, Button, Card, Divider, Field, Input, Spinner, Tabs, Text, Title, cx } from '../ui';

/** Las pestañas y su hash. #seguridad (el de antes) lleva a Ajustes. */
const TABS = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'inventario', label: 'Inventario' },
    { key: 'cartas', label: 'Cartas' },
    { key: 'monedas', label: 'Pachanguitas' },
    { key: 'ajustes', label: 'Ajustes' },
];
const tabFromHash = (hash) => {
    const h = (hash || '').replace('#', '');
    if (h === 'seguridad') return 'ajustes';
    return TABS.some(t => t.key === h) ? h : null;
};

const BIG = 'font-title text-4xl leading-none tabular-nums text-ink';
const CHIP = 'inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-chip border-2 px-3 text-[13px] font-semibold';
const CHIP_PLAIN = 'border-line bg-raised text-ink';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Una tarjeta del resumen: entera es un botón, también con el teclado. */
function SummaryCard({ title, onClick, children }) {
    return (
        <Card
            hover
            role="button"
            tabIndex={0}
            onClick={onClick}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } }}
            className="pg-focus cursor-pointer"
            title={title}
            bodyClassName="flex flex-col gap-2"
        >
            {children}
        </Card>
    );
}

/** Ajustes: el email y la contraseña, cada uno con su formulario. */
function Settings({ user, saving, onEmail, onPassword }) {
    const [email, setEmail] = useState(user?.email || '');
    const [emailError, setEmailError] = useState(null);
    const [pass, setPass] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [errors, setErrors] = useState({});

    const submitEmail = (e) => {
        e.preventDefault();
        const ok = EMAIL.test(email);
        setEmailError(ok ? null : 'Pon un email válido');
        if (ok) onEmail({ email });
    };
    const submitPassword = (e) => {
        e.preventDefault();
        const found = {};
        if (!pass.currentPassword) found.currentPassword = 'Pon tu contraseña actual';
        if (pass.newPassword.length < 6) found.newPassword = 'Mínimo 6 caracteres';
        if (!pass.confirmPassword) found.confirmPassword = 'Repite la contraseña nueva';
        else if (pass.confirmPassword !== pass.newPassword) found.confirmPassword = 'Las contraseñas no coinciden';
        setErrors(found);
        if (Object.keys(found).length === 0) onPassword(pass);
    };
    const passwordField = (name, label, autoComplete) => (
        <Field label={label} error={errors[name]} required>
            <Input
                type="password"
                autoComplete={autoComplete}
                prefix={<Lock size={16} />}
                invalid={Boolean(errors[name])}
                value={pass[name]}
                onChange={e => { setPass(p => ({ ...p, [name]: e.target.value })); setErrors(x => ({ ...x, [name]: undefined })); }}
            />
        </Field>
    );

    return (
        <Card className="w-full max-w-[620px]">
            <Title level={4} as="h2">Email</Title>
            <Text as="p" tone="soft" className="m-0 mb-4 mt-1 text-[13px]">El nombre y la foto se cambian arriba, en tu cabecera.</Text>
            <form onSubmit={submitEmail} noValidate className="flex flex-col gap-4">
                <Field label="Email" error={emailError} required>
                    <Input
                        type="email"
                        autoComplete="email"
                        prefix={<Mail size={16} />}
                        invalid={Boolean(emailError)}
                        value={email}
                        onChange={e => { setEmail(e.target.value); setEmailError(null); }}
                    />
                </Field>
                <Button type="submit" variant="primary" size="lg" loading={saving} block>Guardar email</Button>
            </form>

            <Divider className="my-7" />

            <Title level={4} as="h2" className="mb-4">Contraseña</Title>
            <form onSubmit={submitPassword} noValidate className="flex flex-col gap-4">
                {passwordField('currentPassword', 'Contraseña actual', 'current-password')}
                {passwordField('newPassword', 'Contraseña nueva', 'new-password')}
                {passwordField('confirmPassword', 'Repite la contraseña nueva', 'new-password')}
                <Button type="submit" variant="danger" size="lg" loading={saving} block>Cambiar contraseña</Button>
                <Text as="p" tone="soft" size="xs" className="m-0">Al cambiarla se cierra la sesión y tendrás que volver a entrar.</Text>
            </form>
        </Card>
    );
}

/**
 * El perfil: una cabecera de jugador (portada, foto con su marco, nombre con su color
 * y título, y tus cifras) y cuatro pestañas: Resumen, Inventario, Monedas y Ajustes
 * (tus datos y la contraseña).
 *
 * La pestaña va en el hash (#inventario, #monedas, #ajustes), así que los enlaces de
 * la píldora de monedas y de la tienda llevan directos a la suya.
 */
export default function User() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editingName, setEditingName] = useState(false);
    const [nameDraft, setNameDraft] = useState('');
    const [savingName, setSavingName] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [leagues, setLeagues] = useState(null);
    const [hall, setHall] = useState(null);
    const location = useLocation();
    const nav = useNavigate();
    const [activeTab, setActiveTab] = useState(tabFromHash(location.hash) || 'resumen');
    const photoInput = useRef(null);
    const { getAvatarSrc } = useAppTheme();
    const wallet = useCoins();
    const equipped = useEquipped(user?.id);

    // Pinchar la píldora de monedas (o «Mi perfil») estando ya aquí solo cambia el hash.
    useEffect(() => {
        setActiveTab(tabFromHash(location.hash) || 'resumen');
    }, [location.hash]);

    useEffect(() => {
        if (activeTab === 'monedas') refreshCoins({ quiet: true });
    }, [activeTab]);

    useEffect(() => {
        (async () => {
            try {
                setLoading(true);
                const userData = await API.getUserByToken();
                setUser(userData);
            } catch (error) {
                showAlert('error', error.message);
            } finally {
                setLoading(false);
            }
        })();
        // Las cifras de la cabecera. Si fallan, la cabecera sale sin ellas.
        API.get('/leagueParticipations/get/').then(lp => setLeagues(Array.isArray(lp) ? new Set(lp.map(p => p.league_id)).size : null)).catch(() => setLeagues(null));
        API.get('/hall/get').then(h => setHall(h?.players || [])).catch(() => setHall([]));
        if (wallet.status === 'idle') refreshCoins({ quiet: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const me = useMemo(() => (hall && user ? hall.find(p => p.id === user.id) : null), [hall, user]);
    const titles = me?.wins ?? (hall ? 0 : null);

    const goTab = (key) => {
        setActiveTab(key);
        nav({ hash: key === 'resumen' ? '' : `#${key}` }, { replace: true });
    };

    /**
     * Guarda unos campos del usuario y avisa al resto de la web (el menú lateral
     * enseña tu nombre y tu foto) para que se actualice sin recargar.
     */
    const saveUser = async (fields) => {
        const updated = await API.put('/users/update/' + user.id, fields);
        setUser(updated);
        window.dispatchEvent(new CustomEvent('pachanga:user-updated', { detail: updated }));
        return updated;
    };

    // El email, desde Ajustes.
    const handleProfileUpdate = async (values) => {
        try {
            setSaving(true);
            await saveUser({ email: values.email });
            showAlert('success', 'Email actualizado');
        } catch (error) {
            showAlert('error', error?.response?.data?.error || error.message);
        } finally {
            setSaving(false);
        }
    };

    // La foto, desde la cabecera: se sube y se guarda en cuanto la eliges.
    const handlePhoto = async (file) => {
        if (!file.type.startsWith('image/')) {
            showAlert('error', 'Solo puedes subir imágenes');
            return;
        }
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const response = await API.post('/upload/', formData);
            await saveUser({ logo_url: response.url });
            showAlert('success', 'Foto cambiada');
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo cambiar la foto');
        } finally {
            setUploading(false);
        }
    };

    // El nombre, desde la cabecera.
    const startEditName = () => { setNameDraft(user?.username || ''); setEditingName(true); };
    const saveName = async () => {
        const name = nameDraft.trim();
        if (!name) { showAlert('error', 'El nombre no puede ir vacío'); return; }
        if (name === user.username) { setEditingName(false); return; }
        setSavingName(true);
        try {
            await saveUser({ username: name });
            setEditingName(false);
            showAlert('success', 'Nombre cambiado');
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo cambiar el nombre');
        } finally {
            setSavingName(false);
        }
    };

    const handlePasswordChange = async (values) => {
        try {
            setSaving(true);
            await API.put('/users/changePassword/' + user.id, values);
            showAlert('success', 'Contraseña cambiada correctamente');
            try {
                await API.post('/users/logout');
            } catch (err) {
                console.error('Logout error', err);
            }
            localStorage.removeItem('admin');
            nav('/login');
        } catch (error) {
            showAlert('error', error.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading && !user) {
        return (
            <div className="grid min-h-[60vh] place-items-center">
                <Spinner size={40} label="Cargando tu perfil" />
            </div>
        );
    }

    const isAdmin = localStorage.getItem('admin') === 'true';
    const lastMove = (wallet.movements || []).find(m => m.amount !== 0);
    const wearsSomething = Boolean(equipped.frame || equipped.color || equipped.title);

    const leaguesText = `${leagues} ${leagues === 1 ? 'liga' : 'ligas'}`;
    const titlesText = `${titles} ${titles === 1 ? 'título' : 'títulos'}`;
    const avatar = (size) => (
        <CosmeticFrame userId={user?.id}>
            <Avatar src={getAvatarSrc(user?.logo_url)} name={user?.username} size={size} />
        </CosmeticFrame>
    );

    const panels = {
        resumen: (
            <div className="grid gap-4 md:grid-cols-3">
                <SummaryCard title="Pachanguitas" onClick={() => goTab('monedas')}>
                    <div className="flex items-center gap-2.5">
                        <CoinIcon size={32} />
                        <span className={BIG}>{wallet.balance ?? '—'}</span>
                        <Text tone="soft" strong> / {wallet.cap}</Text>
                    </div>
                    <Text tone="soft" className="text-[13px]">
                        {lastMove ? `${lastMove.amount > 0 ? '+' : '−'}${Math.abs(lastMove.amount)} · ${lastMove.label}` : 'Aún no has movido pachanguitas'}
                    </Text>
                </SummaryCard>
                <SummaryCard title="Lo que llevas puesto" onClick={() => goTab('inventario')}>
                    <div className="flex items-center gap-3">
                        {avatar(40)}
                        <div className="flex min-w-0 flex-col">
                            <span className="truncate font-bold text-ink"><CosmeticName userId={user?.id}>{user?.username}</CosmeticName></span>
                            {equipped.title
                                ? <CosmeticTitle userId={user?.id} />
                                : <Text tone="soft" size="xs">{wearsSomething ? 'Sin título' : 'Sin marco, color ni título'}</Text>}
                        </div>
                    </div>
                    <Text tone="soft" className="text-[13px]">Cámbialo en tu inventario</Text>
                </SummaryCard>
                <SummaryCard title="Palmarés" onClick={() => nav('/hall-of-flame')}>
                    <span className={BIG}>{titles ?? '—'}</span>
                    <Text tone="soft" className="text-[13px]">
                        {titles ? (titles === 1 ? 'título' : 'títulos') : 'Aún sin títulos'}{leagues != null ? ` en ${leaguesText}` : ''}
                    </Text>
                    {me?.trophies?.length > 0 && (
                        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-ink">
                            {me.trophies.slice(0, 3).map(t => (
                                <li key={t.id} className="flex min-w-0 items-center gap-1.5">
                                    <Trophy size={14} aria-hidden="true" className="shrink-0 text-rar-leg" /><span className="truncate">{t.competition_name}</span>
                                </li>
                            ))}
                            {me.trophies.length > 3 && <li className="text-ink-soft">y {me.trophies.length - 3} más</li>}
                        </ul>
                    )}
                </SummaryCard>
            </div>
        ),
        inventario: <Inventory user={user} preview={false} />,
        // Las que tienes en cada liga y lo que has jugado
        cartas: <ProfileCards />,
        monedas: (
            <Card id="monedas">
                <CoinHistory
                    balance={wallet.balance}
                    cap={wallet.cap}
                    movements={wallet.movements}
                    howToEarn={wallet.howToEarn}
                    loading={wallet.status !== 'ready'}
                />
            </Card>
        ),
        ajustes: <Settings user={user} saving={saving} onEmail={handleProfileUpdate} onPassword={handlePasswordChange} />,
    };

    return (
        <div className="mx-auto flex max-w-[960px] flex-col px-3 pb-10 pt-4">
            {/* ── Cabecera de jugador ── */}
            <Card padding="none">
                {/* La portada: tu banner, o una con los colores del tema */}
                <div className="cos-banner-host h-24 rounded-t-btn border-b-2 border-edge bg-linear-[115deg] from-accent from-55% to-primary to-55% sm:h-32">
                    {equipped.banner && <Banner id={equipped.banner} className="cos-banner-bg" />}
                    {(leagues != null || titles != null) && (
                        <div className="flex justify-end p-3">
                            <span className="rounded-chip border-2 border-edge bg-card px-2.5 py-0.5 text-xs font-bold text-ink">
                                {[leagues != null && leaguesText, titles != null && titlesText].filter(Boolean).join(' · ')}
                            </span>
                        </div>
                    )}
                </div>
                <div className="flex flex-wrap items-end gap-x-4.5 gap-y-3 px-3.5 pb-4 sm:px-5.5">
                    <div className="relative z-1 -mt-10 rounded-full bg-card p-1 leading-none sm:-mt-12">
                        {avatar(96)}
                        <input
                            ref={photoInput}
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            tabIndex={-1}
                            aria-hidden="true"
                            disabled={uploading}
                            onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) handlePhoto(file); }}
                        />
                        <button
                            type="button"
                            onClick={() => photoInput.current?.click()}
                            disabled={uploading}
                            className="pg-focus absolute -bottom-1 -right-1 z-2 grid size-9 cursor-pointer place-items-center rounded-full border-0 bg-key p-0 text-ink shadow-key hover:brightness-105 active:translate-y-1 active:shadow-none pointer-coarse:size-11"
                            aria-label="Cambiar foto"
                            title="Cambiar foto (JPG, PNG o GIF)"
                        >
                            {uploading ? <Loader2 size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Camera size={16} aria-hidden="true" />}
                        </button>
                    </div>
                    <div className="mt-4 min-w-[180px] flex-1">
                        {editingName ? (
                            <div className="flex max-w-[380px] items-center gap-2.5">
                                <Input
                                    autoFocus
                                    value={nameDraft}
                                    maxLength={30}
                                    onChange={e => setNameDraft(e.target.value)}
                                    onKeyDown={e => {
                                        if (e.key === 'Enter') saveName();
                                        if (e.key === 'Escape') setEditingName(false);
                                    }}
                                    aria-label="Nombre de usuario"
                                    disabled={savingName}
                                    className="min-w-0 font-semibold"
                                />
                                <Button variant="primary" className="shrink-0" icon={<Check size={16} />} onClick={saveName} loading={savingName} aria-label="Guardar nombre" />
                                <Button className="shrink-0" icon={<X size={16} />} onClick={() => setEditingName(false)} disabled={savingName} aria-label="Cancelar" />
                            </div>
                        ) : (
                            <div className="flex min-w-0 items-center gap-1">
                                <h1 className="pg-title min-w-0 truncate py-1 text-2xl text-ink sm:text-3xl"><CosmeticName userId={user?.id}>{user?.username}</CosmeticName></h1>
                                <Button variant="ghost" className="shrink-0" icon={<Pencil size={16} />} onClick={startEditName} aria-label="Cambiar nombre" title="Cambiar nombre" />
                            </div>
                        )}
                        <div className="flex min-h-5 items-center gap-2 text-[13px] text-ink-soft">
                            <CosmeticTitle userId={user?.id} />
                            {!equipped.title && <span>{isAdmin ? 'Administrador' : 'Jugador'}</span>}
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {wallet.balance != null && (
                            <button
                                type="button"
                                onClick={() => goTab('monedas')}
                                className={cx(CHIP, 'pg-focus cursor-pointer border-edge bg-tag text-tag-ink hover:brightness-105 pointer-coarse:min-h-11')}
                            >
                                <CoinIcon size={15} /> {wallet.balance} {wallet.balance === 1 ? 'pachanguita' : 'pachanguitas'}
                            </button>
                        )}
                        {leagues != null && <span className={cx(CHIP, CHIP_PLAIN)}>{leaguesText}</span>}
                        {titles != null && <span className={cx(CHIP, CHIP_PLAIN)}><Trophy size={14} aria-hidden="true" /> {titlesText}</span>}
                    </div>
                </div>
            </Card>

            <Tabs
                className="mt-6"
                aria-label="Perfil"
                activeKey={activeTab}
                onChange={goTab}
                items={TABS.map(t => ({ ...t, children: <div className="pt-3">{activeTab === t.key && panels[t.key]}</div> }))}
            />
        </div>
    );
}
