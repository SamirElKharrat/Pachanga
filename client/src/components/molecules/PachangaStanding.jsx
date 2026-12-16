import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Pencil, Plus, Trash2, X } from 'lucide-react';
import { API } from '../../services/api';
import { useTheme as useAppTheme } from '../../context/ThemeContext';
import { showAlert } from '../atoms/AlertInfo';
import StatsSummaryCard from '../atoms/StatsSummaryCard';
import { Avatar, Button, Card, Empty, Field, Input, Modal, NumberInput, Popconfirm, Select, Skeleton, StickerTitle, TextArea, cx } from '../ui';

/** El encabezado de cada bloque de normas que no es la normativa general. */
const RULE_SECTIONS = {
    cartas: 'Cartas, pachanguitas y cofres',
};

/** Los premios del podio. El importe es fijo. */
const PRIZES = [
    { place: 1, label: '1.er Puesto — Campeón', value: '20,00 €', tag: '1.er Premio' },
    { place: 2, label: '2.º Puesto — Subcampeón', value: '10,00 €', tag: '2.º Premio' },
    { place: 3, label: '3.er Puesto — Tercero', value: '5,00 €', tag: '3.er Premio' },
];

const RANK_BADGE = { 1: 'bg-rank-1 text-on-rank', 2: 'bg-rank-2 text-on-rank', 3: 'bg-rank-3 text-on-rank' };
const RANK_BORDER = { 1: 'border-rank-1', 2: 'border-rank-2', 3: 'border-rank-3' };

const POINT_OPTIONS = [
    { value: 5, label: '5 Puntos (1.er Puesto)' },
    { value: 3, label: '3 Puntos (2.º Puesto)' },
    { value: 1, label: '1 Punto (3.er Puesto)' },
    { value: 2, label: '2 Puntos' },
    { value: 4, label: '4 Puntos' },
];

const PachangaStanding = () => {
    const [standings, setStandings] = useState([]);
    const [availableYears, setAvailableYears] = useState([new Date().getFullYear()]);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [allUsers, setAllUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);

    // Rules state
    const [rulesList, setRulesList] = useState([]);
    const [rulesLoading, setRulesLoading] = useState(false);
    const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
    const [isRuleFormModalOpen, setIsRuleFormModalOpen] = useState(false);
    const [editingRule, setEditingRule] = useState(null);
    const [ruleSubmitting, setRuleSubmitting] = useState(false);

    // Points Form Modal
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [form, setForm] = useState({});
    const [formErrors, setFormErrors] = useState({});
    const [ruleForm, setRuleForm] = useState({});
    const [ruleErrors, setRuleErrors] = useState({});
    const setField = (key, value) => {
        setForm(f => ({ ...f, [key]: value }));
        setFormErrors(e => ({ ...e, [key]: undefined }));
    };
    const setRuleField = (key, value) => {
        setRuleForm(f => ({ ...f, [key]: value }));
        setRuleErrors(e => ({ ...e, [key]: undefined }));
    };
    const nav = useNavigate();
    const { getAvatarSrc } = useAppTheme();

    // Check admin status
    useEffect(() => {
        const adminFlag = localStorage.getItem('admin') === 'true';
        setIsAdmin(adminFlag);

        API.getUserByToken()
            .then(user => {
                if (user?.Roles?.some(r => r.name === 'admin')) {
                    setIsAdmin(true);
                }
            })
            .catch(() => { });
    }, []);

    // Load standings data
    const fetchStandings = async (year = selectedYear) => {
        try {
            setLoading(true);
            const res = await API.get(`/pachanga/standings?year=${year}`);
            setStandings(res.standings || []);
            if (res.availableYears && res.availableYears.length > 0) {
                setAvailableYears(res.availableYears);
            }
        } catch (error) {
            console.error("Error loading Pachanga standings:", error);
            showAlert('error', 'No se pudieron cargar los datos de la clasificación');
        } finally {
            setLoading(false);
        }
    };

    // Load rules from DB
    const fetchRules = async (year = selectedYear) => {
        try {
            setRulesLoading(true);
            const res = await API.get(`/rules?year=${year}&league_id=null`);
            setRulesList(res.rules || []);
        } catch (error) {
            console.error("Error loading rules:", error);
        } finally {
            setRulesLoading(false);
        }
    };

    useEffect(() => {
        fetchStandings(selectedYear);
        fetchRules(selectedYear);
    }, [selectedYear]);

    // Load users for admin modal
    const openAddPointModal = async (preselectedUserId = null) => {
        try {
            if (!Array.isArray(allUsers) || allUsers.length === 0) {
                const users = await API.get('/users/get');
                setAllUsers(Array.isArray(users) ? users : []);
            }
            setForm({ user_id: preselectedUserId, competition_name: '', points: 5, year: selectedYear });
            setFormErrors({});
            setIsFormModalOpen(true);
        } catch (error) {
            console.error("Error opening admin modal:", error);
        }
    };

    // Create point entry
    const handleCreatePoint = async (e) => {
        e.preventDefault();
        const values = form;
        const errors = {};
        if (!values.user_id) errors.user_id = 'Selecciona un jugador';
        if (!values.competition_name) errors.competition_name = 'Indica el nombre de la competición';
        if (!values.points) errors.points = 'Indica los puntos';
        setFormErrors(errors);
        if (Object.keys(errors).length > 0) return;

        try {
            setSubmitting(true);
            await API.post('/pachanga/set', {
                user_id: values.user_id,
                competition_name: values.competition_name,
                points: values.points,
                position: null,   // el formulario no lo pide
                year: values.year || selectedYear,
                date: new Date().toISOString()
            });

            showAlert('success', 'Puntos añadidos correctamente');
            setIsFormModalOpen(false);
            await fetchStandings(selectedYear);
        } catch (error) {
            console.error("Error saving point entry:", error);
            showAlert('error', error.response?.data?.error || 'Error al añadir los puntos');
        } finally {
            setSubmitting(false);
        }
    };

    // Delete point entry
    const handleDeletePoint = async (pointId) => {
        try {
            await API.delete(`/pachanga/delete/${pointId}`);
            showAlert('success', 'Puntos eliminados correctamente');
            await fetchStandings(selectedYear);
        } catch (error) {
            console.error("Error deleting point entry:", error);
            showAlert('error', error.response?.data?.error || 'Error al eliminar');
        }
    };

    // Open Add / Edit Rule Modal
    const openRuleModal = (rule = null) => {
        setRuleErrors({});
        if (rule) {
            setEditingRule(rule);
            setRuleForm({
                title: rule.title || '',
                content: rule.content || '',
                year: rule.year || selectedYear,
                order_num: rule.order_num || 0
            });
        } else {
            setEditingRule(null);
            setRuleForm({
                title: `Normativa Oficial Pachanga ${selectedYear}`,
                content: '',
                year: selectedYear,
                order_num: (rulesList.length || 0) + 1
            });
        }
        setIsRuleFormModalOpen(true);
    };

    // Save Rule (Create or Update)
    const handleSaveRule = async (e) => {
        e.preventDefault();
        const values = ruleForm;
        if (!values.content) {
            setRuleErrors({ content: 'Por favor pega o escribe el texto de la normativa' });
            return;
        }

        try {
            setRuleSubmitting(true);
            const payload = {
                title: values.title || null,
                content: values.content,
                // El formulario no tiene campo de categoría: al editar se conserva la que
                // tenía (si no, las de «cartas» se pasaban a «general» al guardarlas).
                category: editingRule?.category || 'general',
                year: values.year ? parseInt(values.year, 10) : selectedYear,
                order_num: values.order_num !== undefined ? parseInt(values.order_num, 10) : 0,
                league_id: null
            };

            if (editingRule) {
                await API.put(`/rules/${editingRule.id}`, payload);
                showAlert('success', 'Normativa actualizada correctamente');
            } else {
                await API.post('/rules', payload);
                showAlert('success', 'Normativa añadida correctamente');
            }

            setIsRuleFormModalOpen(false);
            await fetchRules(selectedYear);
        } catch (error) {
            console.error("Error saving rule:", error);
            showAlert('error', error.response?.data?.error || 'Error al guardar la normativa');
        } finally {
            setRuleSubmitting(false);
        }
    };

    // Delete Rule
    const handleDeleteRule = async (ruleId) => {
        try {
            await API.delete(`/rules/${ruleId}`);
            showAlert('success', 'Normativa eliminada');
            await fetchRules(selectedYear);
        } catch (error) {
            console.error("Error deleting rule:", error);
            showAlert('error', error.response?.data?.error || 'Error al eliminar');
        }
    };

    // Render formatted text content nicely
    const renderFormattedContent = (content) => {
        if (!content) return null;
        const paragraphs = content.split(/\n\s*\n/);

        return (
            <div className="text-sm leading-relaxed text-ink">
                {paragraphs.map((para, pIdx) => {
                    const lines = para.split('\n').map(l => l.trim()).filter(Boolean);
                    const isList = lines.every(l => l.startsWith('-') || l.startsWith('•') || /^\d+\./.test(l));

                    if (isList) {
                        return (
                            <ul key={pIdx} className="mb-3 mt-0 flex list-disc flex-col gap-1.5 pl-5">
                                {lines.map((line, lIdx) => (
                                    <li key={lIdx}>{line.replace(/^[-•]\s*/, '').replace(/^\d+\.\s*/, '')}</li>
                                ))}
                            </ul>
                        );
                    }

                    return (
                        <p key={pIdx} className="mb-3 mt-0 whitespace-pre-line">
                            {para}
                        </p>
                    );
                })}
            </div>
        );
    };

    // Va dentro de la normativa cuando se abre desde ella: así el foco se queda en la de encima.
    const ruleFormModal = (
        <Modal
            open={isRuleFormModalOpen}
            onClose={() => setIsRuleFormModalOpen(false)}
            title={editingRule ? 'Editar Normativa' : 'Añadir Normativa a la Base de Datos'}
            width="lg"
        >
            <form onSubmit={handleSaveRule} noValidate className="flex flex-col gap-4">
                <p className="m-0 text-[13px] text-ink-soft">
                    {editingRule ? 'Modifica el contenido de la regla' : `Guarda las normas para la temporada ${selectedYear}`}
                </p>

                <Field label="Título de la Sección / Normativa">
                    <Input
                        placeholder="Ej: Normativa Oficial Pachanga 2026 o 2. Sistema de Puntos por Partidos"
                        value={ruleForm.title ?? ''}
                        onChange={(e) => setRuleField('title', e.target.value)}
                    />
                </Field>

                <Field
                    label="Contenido Completo de la Normativa"
                    required
                    error={ruleErrors.content}
                    help="Puedes pegar el texto completo con saltos de línea, listas con guiones (-) o números."
                >
                    <TextArea
                        rows={12}
                        placeholder="Pega aquí el texto completo de las normas..."
                        value={ruleForm.content ?? ''}
                        onChange={(e) => setRuleField('content', e.target.value)}
                        invalid={Boolean(ruleErrors.content)}
                    />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Año / Temporada">
                        <NumberInput value={ruleForm.year} onChange={(v) => setRuleField('year', v)} />
                    </Field>
                    <Field label="Orden de visualización">
                        <NumberInput min={0} value={ruleForm.order_num} onChange={(v) => setRuleField('order_num', v)} />
                    </Field>
                </div>

                <div className="mt-1 flex flex-wrap justify-end gap-2.5">
                    <Button onClick={() => setIsRuleFormModalOpen(false)}>Cancelar</Button>
                    <Button variant="primary" type="submit" loading={ruleSubmitting}>
                        {editingRule ? 'Guardar Cambios' : 'Crear Normativa'}
                    </Button>
                </div>
            </form>
        </Modal>
    );

    return (
        <div className="mx-auto w-full max-w-[1100px] px-3 pb-16 pt-5 text-ink sm:px-5">
            {/* ── Cabecera ── */}
            <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <StickerTitle as="h1" size="lg">Clasificación Pachanga</StickerTitle>
                    <p className="mb-0 mt-3 text-sm font-semibold text-ink-soft">Campeonato Oficial de la Temporada</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <Select
                        value={selectedYear}
                        onChange={setSelectedYear}
                        options={availableYears.map(y => ({ value: y, label: `Temporada ${y}` }))}
                        aria-label="Temporada"
                        className="w-44"
                    />
                    {isAdmin && (
                        <Button variant="primary" icon={<Plus size={16} />} onClick={() => openAddPointModal()}>
                            Añadir Puntos
                        </Button>
                    )}
                </div>
            </header>

            {/* ── Premios ── */}
            <ul className="m-0 mb-8 grid list-none gap-3 p-0 md:grid-cols-3 md:gap-4" aria-label="Premios">
                {PRIZES.map(({ place, label, value, tag }) => (
                    <li key={place} className="pg-card pg-card-hover flex items-center gap-4 p-4">
                        <span aria-hidden="true" className={cx('grid size-11 shrink-0 place-items-center rounded-full border-2 border-edge font-title text-lg', RANK_BADGE[place])}>{place}</span>
                        <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold text-ink-soft">{label}</span>
                            <b className="block font-title text-2xl font-normal leading-tight tabular-nums">{value}</b>
                        </span>
                        <span className="shrink-0 text-xs font-bold text-ink-soft">{tag}</span>
                    </li>
                ))}
            </ul>

            {/* ── Clasificación ── */}
            <h2 className="pg-title mb-4 mt-0 text-lg">Clasificación General {selectedYear}</h2>

            {loading ? (
                <Skeleton lines={6} className="mb-10" />
            ) : standings.length > 0 ? (
                <ol className="m-0 mb-9 flex list-none flex-col gap-3 p-0">
                    {standings.map((player) => (
                        <li key={player.id} className={cx('pg-card flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-5', RANK_BORDER[player.rank], 'light:border-edge')}>
                            <span className={cx('grid size-9 shrink-0 place-items-center rounded-[8px] text-sm font-extrabold tabular-nums', RANK_BADGE[player.rank] || 'bg-raised text-ink')}>
                                {player.rank}
                            </span>
                            <Avatar src={getAvatarSrc(player.logo_url)} size={44} className={cx('shrink-0', RANK_BORDER[player.rank])} />
                            <div className="min-w-0 flex-1">
                                <Link to={`/estadisticas?year=${selectedYear}&tab=cara&b=${player.id}`} title="Ver el cara a cara" className="pg-focus block truncate rounded text-[15px] font-bold text-ink no-underline hover:underline">{player.username}</Link>
                                {player.breakdown && player.breakdown.length > 0 && (
                                    <div className="mt-1.5 hidden flex-wrap gap-1.5 md:flex">
                                        {player.breakdown.map((item) => (
                                            <span key={item.id} className="inline-flex items-center gap-1 rounded-chip border border-line bg-raised px-2.5 py-0.5 text-xs font-semibold text-ink">
                                                {item.competition_name} (+{item.points})
                                                {isAdmin && (
                                                    <Popconfirm
                                                        title="¿Eliminar estos puntos?"
                                                        onConfirm={() => handleDeletePoint(item.id)}
                                                        okText="Eliminar"
                                                        cancelText="Cancelar"
                                                        danger
                                                    >
                                                        <button
                                                            type="button"
                                                            className="pg-focus -mr-1.5 grid size-6 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-danger hover:bg-danger/15 pointer-coarse:size-11"
                                                            title="Eliminar este registro"
                                                            aria-label={`Eliminar los puntos de ${item.competition_name} de ${player.username}`}
                                                        >
                                                            <X size={12} aria-hidden="true" />
                                                        </button>
                                                    </Popconfirm>
                                                )}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <div className="shrink-0 text-right">
                                <b className="block font-title text-2xl font-normal leading-none tabular-nums">{player.totalPoints}</b>
                                <span className="mt-1 block text-[11px] font-semibold text-ink-soft">Puntos Totales</span>
                            </div>
                        </li>
                    ))}
                </ol>
            ) : (
                <Empty className="mb-10" description={`No hay registros de puntos para la temporada ${selectedYear}.`} />
            )}

            {/* ── Resumen de la normativa ── */}
            <Card
                title={<span className="flex items-center gap-2"><BookOpen size={18} aria-hidden="true" className="shrink-0 text-primary-ink" /> Normativa de la Pachanga {selectedYear}</span>}
                extra={rulesList.length > 0 && (
                    <span className="text-xs font-semibold text-ink-soft">
                        {rulesList.length} {rulesList.length === 1 ? 'sección' : 'secciones'}
                    </span>
                )}
            >
                {rulesLoading ? (
                    <Skeleton lines={3} />
                ) : rulesList.length > 0 ? (
                    <div className="flex flex-col gap-3">
                        {rulesList.slice(0, 2).map((r) => (
                            <div key={r.id}>
                                {r.title && <b className="mb-0.5 block text-sm text-primary-ink">{r.title}</b>}
                                <p className="m-0 whitespace-pre-line text-[13px] leading-relaxed text-ink-soft">
                                    {r.content.length > 180 ? `${r.content.substring(0, 180)}...` : r.content}
                                </p>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="m-0 text-[13px] text-ink-soft">No hay normativa registrada para la temporada {selectedYear}.</p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <Button iconRight={<ArrowRight size={14} />} onClick={() => setIsRulesModalOpen(true)}>
                        {rulesList.length > 0 ? `Leer Normativa Completa ${selectedYear}` : 'Ver Normativa'}
                    </Button>
                    {isAdmin && (
                        <Button variant="ghost" icon={<Plus size={16} />} onClick={() => openRuleModal()} title="Añadir nueva regla o texto de normativa">
                            Añadir Norma
                        </Button>
                    )}
                </div>
            </Card>

            {/* ── Estadísticas de la temporada ── */}
            <div className="mt-6">
                <StatsSummaryCard
                    variant="pachanga"
                    year={selectedYear}
                    onSeeMore={() => nav(`/estadisticas?year=${selectedYear}`)}
                />
            </div>

            {/* ── Normativa completa ── */}
            <Modal
                open={isRulesModalOpen}
                onClose={() => setIsRulesModalOpen(false)}
                title={`Normativa oficial de la Pachanga ${selectedYear}`}
                icon={<BookOpen size={18} />}
                width={800}
                scrollBody
                footer={(
                    <>
                        {isAdmin && rulesList.length > 0 && (
                            <Button icon={<Plus size={16} />} onClick={() => openRuleModal()}>Añadir Norma</Button>
                        )}
                        <Button variant="primary" onClick={() => setIsRulesModalOpen(false)}>Cerrar</Button>
                    </>
                )}
            >
                {rulesLoading ? (
                    <Skeleton lines={8} />
                ) : rulesList.length > 0 ? (
                    <div className="flex flex-col gap-4">
                        {rulesList.map((rule, i) => (
                            <React.Fragment key={rule.id}>
                                {/* Un encabezado al empezar cada bloque que no es la normativa general */}
                                {rule.category && rule.category !== 'general' && rule.category !== rulesList[i - 1]?.category && (
                                    <h3 className="pg-title mb-0 mt-3 border-0 border-t-2 border-solid border-line pt-4 text-base text-primary-ink">
                                        {RULE_SECTIONS[rule.category] || rule.category}
                                    </h3>
                                )}
                                <article className="rounded-[12px] border-2 border-line px-4 pb-1 pt-3 sm:px-5">
                                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <h4 className="m-0 text-base font-extrabold text-ink">{rule.title || `Normativa ${rule.year}`}</h4>
                                        {isAdmin && (
                                            <div className="flex gap-1.5">
                                                <Button variant="ghost" size="sm" icon={<Pencil size={14} />} onClick={() => openRuleModal(rule)} title="Editar esta norma">
                                                    Editar
                                                </Button>
                                                <Popconfirm
                                                    title="¿Eliminar esta normativa?"
                                                    description="Esta acción eliminará este registro de la base de datos."
                                                    onConfirm={() => handleDeleteRule(rule.id)}
                                                    okText="Eliminar"
                                                    cancelText="Cancelar"
                                                    danger
                                                >
                                                    <Button variant="ghost" size="sm" icon={<Trash2 size={14} />} className="text-danger" title="Eliminar norma">
                                                        Eliminar
                                                    </Button>
                                                </Popconfirm>
                                            </div>
                                        )}
                                    </div>
                                    {renderFormattedContent(rule.content)}
                                </article>
                            </React.Fragment>
                        ))}
                    </div>
                ) : (
                    <Empty
                        description={`No hay normativa registrada en la base de datos para la temporada ${selectedYear}.`}
                        action={isAdmin && (
                            <Button variant="primary" icon={<Plus size={16} />} onClick={() => openRuleModal()}>Añadir primera norma</Button>
                        )}
                    />
                )}
                {isRulesModalOpen && ruleFormModal}
            </Modal>

            {!isRulesModalOpen && ruleFormModal}

            {/* ── Añadir puntos (administración) ── */}
            <Modal open={isFormModalOpen} onClose={() => setIsFormModalOpen(false)} title="Añadir Puntos a la Pachanga">
                <form onSubmit={handleCreatePoint} noValidate className="flex flex-col gap-4">
                    <p className="m-0 text-[13px] text-ink-soft">Registra puntos manualmente a un jugador para la temporada {selectedYear}</p>

                    <Field label="Jugador" required error={formErrors.user_id}>
                        <Select
                            searchable
                            placeholder="Selecciona jugador"
                            value={form.user_id}
                            onChange={(v) => setField('user_id', v)}
                            options={(Array.isArray(allUsers) ? allUsers : []).map(u => ({ value: u.id, label: u.username }))}
                        />
                    </Field>

                    <Field label="Competición / Evento" required error={formErrors.competition_name}>
                        <Input
                            placeholder="Ej: LEC Versus 2026"
                            value={form.competition_name ?? ''}
                            onChange={(e) => setField('competition_name', e.target.value)}
                            invalid={Boolean(formErrors.competition_name)}
                        />
                    </Field>

                    <Field label="Puntos a otorgar" required error={formErrors.points}>
                        <Select value={form.points} onChange={(v) => setField('points', v)} options={POINT_OPTIONS} />
                    </Field>

                    <Field label="Año / Temporada">
                        <Input type="number" value={form.year ?? ''} onChange={(e) => setField('year', e.target.value)} />
                    </Field>

                    <div className="mt-1 flex flex-wrap justify-end gap-2.5">
                        <Button onClick={() => setIsFormModalOpen(false)}>Cancelar</Button>
                        <Button variant="primary" type="submit" loading={submitting}>Guardar Puntos</Button>
                    </div>
                </form>
            </Modal>
        </div>
    );
};

export default PachangaStanding;
