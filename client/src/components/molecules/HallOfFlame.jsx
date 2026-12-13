import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Crown, Flame, Plus, X } from 'lucide-react';
import dayjs from 'dayjs';
import { API } from '../../services/api';
import { useTheme as useAppTheme } from '../../context/ThemeContext';
import { showAlert } from '../atoms/AlertInfo';
import { Avatar, Button, DateInput, Empty, Field, Input, Modal, Popconfirm, Select, Skeleton, StickerTitle, cx } from '../ui';
import { CosmeticFrame, CosmeticName, CosmeticTitle } from '../atoms/cosmetics/Cosmetic';

const getSubtitle = (wins) => {
    if (wins >= 10) return 'Leyenda de la Pachanga';
    if (wins >= 5) return 'Veterano de la Pachanga';
    if (wins >= 3) return 'Competidor Destacado';
    if (wins >= 2) return 'Campeón';
    return 'Primer Trofeo';
};

const winsText = (wins) => `${wins} ${wins === 1 ? 'victoria' : 'victorias'}`;

/** El lado del avatar lo pone `--av`, que cambia con el ancho de pantalla. */
const FLUID_AVATAR = { width: 'var(--av)', height: 'var(--av)' };

/** El podio, de izquierda a derecha: segundo, primero y tercero. */
const PODIUM = [
    { place: 2, avatar: '[--av:56px] sm:[--av:76px]', ring: 'border-rank-2', base: 'h-[76px] bg-rank-2 sm:h-[105px]' },
    { place: 1, avatar: '[--av:76px] sm:[--av:104px]', ring: 'border-rank-1', base: 'h-[106px] bg-rank-1 sm:h-[150px]' },
    { place: 3, avatar: '[--av:56px] sm:[--av:76px]', ring: 'border-rank-3', base: 'h-[54px] bg-rank-3 sm:h-[75px]' },
];

const WINS_TAG = 'whitespace-nowrap rounded-chip bg-tag px-2.5 py-0.5 text-xs font-extrabold text-tag-ink tabular-nums';
const ICON_BUTTON = 'pg-focus grid size-9 shrink-0 cursor-pointer place-items-center rounded-[10px] border-0 bg-transparent text-danger hover:bg-danger/15 pointer-coarse:size-11';

/** La corona del campeón, con contorno de tinta para que se vea en cualquier tema. */
const CrownMark = ({ size, className }) => (
    <Crown size={size} aria-hidden="true" className={cx('absolute left-1/2 z-[2] -translate-x-1/2 -rotate-6 fill-rank-1 text-on-rank', className)} />
);

const emptyTrophy = (userId = null) => ({ user_id: userId, competition_name: '', date: dayjs().format('YYYY-MM-DD'), league_id: null });

const HallOfFlame = () => {
    const [players, setPlayers] = useState([]);
    const [totalCompetitions, setTotalCompetitions] = useState(1);
    const [allUsers, setAllUsers] = useState([]);
    const [allLeagues, setAllLeagues] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [selectedPlayer, setSelectedPlayer] = useState(null);
    const [isPlayerModalOpen, setIsPlayerModalOpen] = useState(false);
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);

    const [form, setForm] = useState(emptyTrophy);
    const [errors, setErrors] = useState({});
    const setField = (key, value) => {
        setForm(f => ({ ...f, [key]: value }));
        setErrors(e => ({ ...e, [key]: undefined }));
    };
    const navigate = useNavigate();
    const { getAvatarSrc } = useAppTheme();

    const fetchHallData = async () => {
        try {
            setLoading(true);
            const response = await API.get('/hall/get');
            if (response && response.players) {
                setPlayers(response.players);
                setTotalCompetitions(response.totalCompetitions || 1);
            }
        } catch (error) {
            console.error("Error loading Hall of Flame data:", error);
            showAlert('error', 'Error al cargar el Hall of Flame');
        } finally {
            setLoading(false);
        }
    };

    const fetchFormData = async () => {
        try {
            const [usersData, leaguesData] = await Promise.all([
                API.get('/users/get').catch(() => []),
                API.get('/leagues/get').catch(() => [])
            ]);
            setAllUsers(Array.isArray(usersData) ? usersData : []);
            setAllLeagues(Array.isArray(leaguesData) ? leaguesData : []);
        } catch (error) {
            console.error("Error fetching auxiliary data for form:", error);
            setAllUsers([]);
            setAllLeagues([]);
        }
    };

    useEffect(() => {
        fetchHallData();
        fetchFormData();

        // Check if current user is admin
        const checkAdmin = async () => {
            try {
                const storedAdmin = localStorage.getItem('admin') === 'true';
                if (storedAdmin) {
                    setIsAdmin(true);
                    return;
                }
                const user = await API.getUserByToken();
                if (user && user.role === 'admin') {
                    setIsAdmin(true);
                }
            } catch {
                setIsAdmin(false);
            }
        };
        checkAdmin();
    }, []);

    const openPlayerDetails = (player) => {
        setSelectedPlayer(player);
        setIsPlayerModalOpen(true);
    };

    const openAddTrophyModal = (preselectedUserId = null) => {
        setForm(emptyTrophy(preselectedUserId));
        setErrors({});
        setIsFormModalOpen(true);
    };

    const handleCreateTrophy = async (e) => {
        e.preventDefault();
        const found = {
            user_id: form.user_id ? undefined : 'Selecciona un jugador',
            competition_name: form.competition_name ? undefined : 'Introduce el nombre de la competición',
        };
        setErrors(found);
        if (found.user_id || found.competition_name) return;
        try {
            setSubmitting(true);
            const payload = {
                user_id: form.user_id,
                competition_name: form.competition_name,
                league_id: form.league_id || null,
                // El día elegido a la hora de ahora: a medianoche, en UTC sería el día anterior.
                date: form.date ? dayjs(`${form.date}T${dayjs().format('HH:mm:ss')}`).toISOString() : new Date().toISOString()
            };

            await API.post('/hall/set', payload);
            showAlert('success', 'Trofeo añadido correctamente');
            setIsFormModalOpen(false);

            // Refresh Hall of Flame
            await fetchHallData();
        } catch (error) {
            console.error("Error creating trophy:", error);
            showAlert('error', error.response?.data?.error || 'Error al añadir el trofeo');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteTrophy = async (trophyId) => {
        try {
            await API.delete(`/hall/delete/${trophyId}`);
            showAlert('success', 'Trofeo eliminado correctamente');

            // Update selectedPlayer state locally so modal reflects removal immediately
            setSelectedPlayer(prev => {
                if (!prev) return null;
                const updatedTrophies = prev.trophies.filter(t => t.id !== trophyId);
                const newWins = updatedTrophies.length;
                const newWinRate = Number(((newWins / totalCompetitions) * 100).toFixed(1));
                return {
                    ...prev,
                    wins: newWins,
                    trophies: updatedTrophies,
                    winRate: newWinRate
                };
            });

            // Refetch full data in background
            await fetchHallData();
        } catch (error) {
            console.error("Error deleting trophy:", error);
            showAlert('error', error.response?.data?.error || 'Error al eliminar el trofeo');
        }
    };

    const first = players[0];
    const restPlayers = players.slice(3);

    return (
        <div className="mx-auto max-w-[1050px] px-3 pb-16 pt-5 text-ink sm:px-5 sm:pt-6">
            {/* ── Cabecera ── */}
            <header className="relative mb-10 flex flex-col items-center gap-4 text-center sm:mb-12">
                {isAdmin && (
                    <Button
                        variant="primary"
                        icon={<Plus size={16} />}
                        onClick={() => openAddTrophyModal()}
                        className="md:absolute md:right-0 md:top-1"
                    >
                        Añadir Trofeo
                    </Button>
                )}
                <StickerTitle as="h1" size="lg" className="sm:text-[40px]">
                    Hall of <Flame aria-hidden="true" className="inline-block size-[0.85em] -translate-y-[0.08em] fill-shadow-b align-middle worlds:fill-[#e8461e]" /> Flame
                </StickerTitle>
                <p className="m-0 text-sm font-bold text-ink-soft">Palmarés de Campeones</p>
            </header>

            {loading ? (
                <Skeleton lines={12} />
            ) : (
                <>
                    {/* ── Podio ── */}
                    {players.length > 0 && (
                        <section className="mx-auto mb-11 flex max-w-[620px] items-end justify-center gap-2 pt-6 sm:mb-14 sm:gap-4" aria-label="Podio">
                            {PODIUM.map(({ place, avatar, ring, base }) => {
                                const player = players[place - 1];
                                if (!player) return null;
                                return (
                                    <button
                                        key={player.id}
                                        type="button"
                                        onClick={() => openPlayerDetails(player)}
                                        className="pg-focus flex min-w-0 max-w-[190px] flex-1 cursor-pointer flex-col items-center rounded-card border-0 bg-transparent p-0 text-center text-ink transition-transform hover:-translate-y-1.5 motion-reduce:transform-none motion-reduce:transition-none"
                                    >
                                        <span className={cx('relative mb-3 inline-flex', avatar)}>
                                            {place === 1 && <CrownMark size={38} className="-top-7" />}
                                            <CosmeticFrame userId={player.id}>
                                                <Avatar src={getAvatarSrc(player.logo_url)} style={FLUID_AVATAR} className={cx('border-4', ring)} />
                                            </CosmeticFrame>
                                        </span>
                                        <b className="block max-w-full truncate text-[13px] sm:text-base"><CosmeticName userId={player.id}>{player.username}</CosmeticName></b>
                                        <CosmeticTitle userId={player.id} />
                                        <span className={cx(WINS_TAG, 'mb-3 mt-1.5')}>{winsText(player.wins)}</span>
                                        <span className={cx('grid w-full place-items-center rounded-t-card border-2 border-edge font-title text-2xl text-on-rank sm:text-4xl', base)}>
                                            <span className="sr-only">Puesto </span>{place}
                                        </span>
                                    </button>
                                );
                            })}
                        </section>
                    )}

                    {/* ── Resto del palmarés ── */}
                    {restPlayers.length > 0 && (
                        <ul className="pg-card m-0 list-none divide-y divide-line overflow-hidden p-0" aria-label="Resto de campeones">
                            {restPlayers.map((player, index) => (
                                <li key={player.id}>
                                    <button
                                        type="button"
                                        onClick={() => openPlayerDetails(player)}
                                        className="pg-focus flex w-full cursor-pointer items-center gap-3 border-0 bg-transparent px-3 py-3 text-left text-ink -outline-offset-2 hover:bg-raised sm:gap-4 sm:px-5"
                                    >
                                        <span className="grid size-7 shrink-0 place-items-center rounded-[6px] bg-raised text-xs font-extrabold tabular-nums">{index + 4}</span>
                                        <CosmeticFrame userId={player.id}>
                                            <Avatar src={getAvatarSrc(player.logo_url)} size={42} />
                                        </CosmeticFrame>
                                        <span className="min-w-0 flex-1">
                                            <span className="flex flex-wrap items-baseline gap-x-2">
                                                <b className="max-w-full truncate text-[15px]"><CosmeticName userId={player.id}>{player.username}</CosmeticName></b>
                                                <CosmeticTitle userId={player.id} />
                                            </span>
                                            <span className="block truncate text-xs text-ink-soft">
                                                {player.trophies?.map(t => t.competition_name).join(', ') || ''}
                                            </span>
                                        </span>
                                        <span className={WINS_TAG}>{winsText(player.wins)}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}

            {/* ── Detalle de un jugador ── */}
            <Modal open={isPlayerModalOpen} onClose={() => setIsPlayerModalOpen(false)} title="Hall of Flame" icon={<Flame size={18} />} width={540}>
                {selectedPlayer && (
                    <>
                        <div className="flex flex-col items-center gap-1.5 pt-6 text-center">
                            <span className="relative mb-1 inline-flex">
                                {(selectedPlayer === first || selectedPlayer.wins >= 10) && <CrownMark size={34} className="-top-6" />}
                                <CosmeticFrame userId={selectedPlayer.id}>
                                    <Avatar src={getAvatarSrc(selectedPlayer.logo_url)} size={96} className="border-4 border-rank-1" />
                                </CosmeticFrame>
                            </span>
                            <h3 className="pg-title max-w-full break-words text-2xl text-ink sm:text-3xl"><CosmeticName userId={selectedPlayer.id}>{selectedPlayer.username}</CosmeticName></h3>
                            <CosmeticTitle userId={selectedPlayer.id} />
                            <span className="pg-chip pg-tone-accent pg-chip-solid">{getSubtitle(selectedPlayer.wins)}</span>
                        </div>

                        <dl className="mb-5 mt-5 grid grid-cols-2 gap-3 text-center">
                            {[['Victorias', selectedPlayer.wins], ['Win Rate', `${selectedPlayer.winRate}%`]].map(([label, value]) => (
                                <div key={label} className="flex flex-col-reverse rounded-[12px] border-2 border-line bg-raised p-3">
                                    <dt className="text-xs font-bold text-ink-soft">{label}</dt>
                                    <dd className="m-0 font-title text-3xl tabular-nums">{value}</dd>
                                </div>
                            ))}
                        </dl>

                        {isAdmin && (
                            <Button
                                block
                                icon={<Plus size={16} />}
                                className="mb-5"
                                onClick={() => {
                                    const uid = selectedPlayer.id;
                                    setIsPlayerModalOpen(false);
                                    openAddTrophyModal(uid);
                                }}
                            >
                                Añadir Trofeo a este jugador
                            </Button>
                        )}

                        <h4 className="mb-2 mt-0 text-sm font-bold text-ink">Historial de Conquistas</h4>
                        {selectedPlayer.trophies && selectedPlayer.trophies.length > 0 ? (
                            <ul className="m-0 flex max-h-60 list-none flex-col gap-2 overflow-y-auto p-0">
                                {selectedPlayer.trophies.map((trophy) => (
                                    <li key={trophy.id} className="flex min-h-11 shrink-0 items-center gap-2 rounded-[10px] border-2 border-line pl-3 pr-1">
                                        <span className="size-2.5 shrink-0 rounded-full border border-on-rank bg-rank-1" aria-hidden="true" />
                                        {trophy.league_id ? (
                                            <button
                                                type="button"
                                                className="pg-focus flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 self-stretch rounded-[8px] border-0 bg-transparent p-0 text-left text-sm font-bold text-primary-ink -outline-offset-2 hover:underline"
                                                onClick={() => {
                                                    setIsPlayerModalOpen(false);
                                                    navigate(`/leagues/${trophy.league_id}`);
                                                }}
                                            >
                                                <span className="min-w-0 truncate">{trophy.competition_name}</span>
                                                <ArrowRight size={14} aria-hidden="true" className="shrink-0" />
                                            </button>
                                        ) : (
                                            <span className="min-w-0 flex-1 truncate text-sm text-ink-soft">{trophy.competition_name}</span>
                                        )}
                                        {isAdmin && (
                                            <Popconfirm
                                                title="¿Eliminar trofeo?"
                                                description="¿Seguro que quieres eliminar esta victoria del palmarés?"
                                                onConfirm={() => handleDeleteTrophy(trophy.id)}
                                                okText="Eliminar"
                                                cancelText="Cancelar"
                                                danger
                                            >
                                                <button type="button" className={ICON_BUTTON} title="Eliminar este trofeo" aria-label={`Eliminar el trofeo ${trophy.competition_name}`}>
                                                    <X size={16} aria-hidden="true" />
                                                </button>
                                            </Popconfirm>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <Empty compact description="Sin victorias registradas aún." />
                        )}
                    </>
                )}
            </Modal>

            {/* ── Formulario de administración ── */}
            <Modal open={isFormModalOpen} onClose={() => setIsFormModalOpen(false)} title="Añadir Trofeo">
                <form onSubmit={handleCreateTrophy} noValidate className="flex flex-col gap-4">
                    <p className="m-0 text-[13px] text-ink-soft">Registra una victoria manualmente al palmarés de un jugador</p>

                    <Field label="Jugador" required error={errors.user_id}>
                        <Select
                            searchable
                            placeholder="Selecciona un jugador..."
                            value={form.user_id}
                            onChange={(v) => setField('user_id', v)}
                            options={allUsers.map(u => ({ value: u.id, label: u.username }))}
                        />
                    </Field>

                    <Field label="Nombre de la Competición" required error={errors.competition_name}>
                        <Input
                            placeholder="Ej: LEC WINTER 2025"
                            value={form.competition_name}
                            onChange={(e) => setField('competition_name', e.target.value)}
                            invalid={Boolean(errors.competition_name)}
                        />
                    </Field>

                    <Field label="Fecha">
                        <DateInput value={form.date} onChange={(v) => setField('date', v)} />
                    </Field>

                    <Field label="Vincular a liga existente (opcional)">
                        <Select
                            searchable
                            placeholder="No vincular a ninguna liga"
                            value={form.league_id}
                            onChange={(v) => setField('league_id', v)}
                            options={[{ value: null, label: 'No vincular a ninguna liga' }, ...allLeagues.map(l => ({ value: l.id, label: l.name }))]}
                        />
                    </Field>

                    <div className="mt-1 flex flex-wrap justify-end gap-2.5">
                        <Button onClick={() => setIsFormModalOpen(false)}>Cancelar</Button>
                        <Button variant="primary" type="submit" loading={submitting}>Añadir Trofeo</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default HallOfFlame;
