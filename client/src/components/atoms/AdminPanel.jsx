import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { API } from '../../services/api';
import { KeyRound, List, Pencil, Plus, Search, Send, Table2, Trash2, X } from 'lucide-react';
import { Button, Card, Empty, Input, Popconfirm, Tag, Text } from '../ui';
import AdminTable from './admin/AdminTable';
import ModalInfo from './ModalInfo';
import BasicForm from './BasicForm';
import { showAlert } from './AlertInfo';
import dayjs from 'dayjs';

/** Botón pequeño: compacto con ratón, 44px en táctil. */
const TOUCH = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11';

/** Texto de celda en una línea; entero en el título. */
const CellText = ({ children }) => (
    <span className="block max-w-64 truncate" title={children === null || children === undefined ? undefined : String(children)}>{children}</span>
);

// ── Column renderer helpers ───────────────────────────────────────────────────
const ANSWER_TYPE_LABELS = { choice: 'Opciones', text: 'Texto libre' };
const STAGE_LABELS = {
    regular: 'Fase regular', playin: 'Play-in', swiss: 'Fase suiza', playoffs: 'Playoffs',
    quarterfinal: 'Cuartos de final', semifinal: 'Semifinales', final: 'Final',
};

const renderCell = (key, text) => {
    if (key === 'answer_type') return ANSWER_TYPE_LABELS[text] || ANSWER_TYPE_LABELS.choice;
    if (key === 'stage') return STAGE_LABELS[text] || text;
    if (key === 'logo_url' && text) {
        return <img src={text} alt="logo" className="size-9 rounded-[6px] object-contain" />;
    }
    // Any array of objects → join readable labels
    if (Array.isArray(text)) {
        if (text.length === 0) return '-';
        return <CellText>{text.map(t => t.name || t.label || t.username || t.toString()).join(', ')}</CellText>;
    }
    // Single objects → extract readable label
    if (typeof text === 'object' && text !== null) {
        return text.name || text.username || '-';
    }
    if (text === null || text === undefined || text === '') return '-';
    return <CellText>{text.toString()}</CellText>;
};

/**
 * A generic data management component for administrative tasks.
 *
 * @param {Array<string>} [optional] - Campos que pueden ir vacíos al crear (BasicForm).
 */
const AdminPanel = ({ table, names, fields, relation, optional }) => {
    const [data, setData]                   = useState([]);
    const [query, setQuery]                 = useState('');
    const [openDeleteModal, setOpenDeleteModal] = useState(false);
    const [recordToProcess, setRecordToProcess] = useState(null);
    const [selectData, setSelectData]       = useState([]);
    const [viewMode, setViewMode]           = useState('TABLE');
    const [maxTagCount, setMaxTagCount]     = useState(0);
    const [loading, setLoading]             = useState(false);
    // La cola del modo masivo: lo que se ha ido añadiendo y todavía no se ha enviado.
    const [queue, setQueue]                 = useState([]);
    const [sending, setSending]             = useState(false);
    const [deleting, setDeleting]           = useState(false);
    // Nombre de cada jornada por su id, para enseñar «Jornada 3» y no «12».
    const [roundLabels, setRoundLabels]     = useState({});

    // ── Fetch main data ───────────────────────────────────────────────────────
    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const response = await API.get(`/${table}/get`);

            // Partidos y preguntas guardan la jornada por id; su nombre sale de aquí.
            let labels = {};
            if (Array.isArray(response) && response.some(item => item.round_id)) {
                const rounds = await API.get('/rounds/get').catch(() => []);
                rounds.forEach(r => { labels[r.id] = r.jornada; });
                setRoundLabels(labels);
            }

            // Una respuesta con forma rara acababa en «response.map is not a
            // function», que no dice nada de lo que ha pasado de verdad: casi siempre
            // es que la ruta no existe todavía en el servidor que está corriendo.
            if (!Array.isArray(response)) {
                throw new Error('la respuesta del servidor no es una lista; comprueba que la ruta existe y que el servidor está reiniciado');
            }

            const processed = response.map(item => {
                const entry = { ...item };

                // ── Pre-extract readable labels before cleanup ──────────────
                // 1. Role name (users tab)
                if (entry.Role?.name) {
                    entry.roles = entry.Role.name;
                }

                // 2. League name instead of league_id (matches tab)
                if (entry.League?.name) {
                    entry._leagueName = entry.League.name;
                }

                // 3. Match label (results + predictions)
                if (entry.Match?.Teams?.length) {
                    entry._matchLabel = entry.Match.Teams.map(t => t.name).join(' vs ');
                }

                // 4. Jornada (matches + questions)
                if (entry.round_id && labels[entry.round_id]) {
                    entry._roundLabel = labels[entry.round_id];
                }

                // 5. Winner team name (results + predictions)
                if (entry.Winner?.name) {
                    entry._winnerName = entry.Winner.name;
                } else if (entry.WinnerTeam?.name) {
                    entry._winnerName = entry.WinnerTeam.name;
                }

                // ── Cleanup: dates + nested objects ────────────────────────
                Object.keys(entry).forEach(key => {
                    if (key.startsWith('_')) return; // keep our helpers
                    if (key.endsWith('_date') || key.includes('date')) {
                        if (entry[key]) entry[key] = dayjs(entry[key]).format('DD-MM-YYYY HH:mm');
                    }
                    if (typeof entry[key] === 'object' && entry[key] !== null && !Array.isArray(entry[key])) {
                        delete entry[key];
                    }
                });

                return entry;
            });

            setData(processed);
        } catch (err) {
            showAlert('error', `Error al cargar ${table}: ${err.message}`);
        } finally {
            setLoading(false);
        }
    }, [table]);

    useEffect(() => {
        fetchData();
        if (table === 'matches') setMaxTagCount(2);
    }, [table, fetchData]);

    // ── Load relational data for selects ──────────────────────────────────────
    const loadRelations = async () => {
        if (!relation) return [];
        const finalData = [];

        for (const item of relation) {
            try {
                const endpoint = item === 'matches' ? '/matches/getWithoutResult' : `/${item}/get`;
                const response = await API.get(endpoint);
                
                let resList = Array.isArray(response) ? response : [];

                // Las preguntas se escriben para la jornada que viene, igual que se
                // dan de alta los partidos: solo interesan las ligas vivas, y la más
                // reciente primero.
                if ((table === 'matches' || table === 'questions') && item === 'leagues') {
                    resList = resList.filter(l => l.status === 'scheduled' || l.status === 'live');
                    resList.sort((a, b) => (b.id || 0) - (a.id || 0));
                }

                finalData.push({
                    name: item,
                    data: resList.map(res => {
                        let label = res.name || res.username;
                        if (!label && res.Teams) label = res.Teams.map(t => t.name).join(' vs ');
                        return { value: res.id, label: label || `ID: ${res.id}`, format: res.format };
                    })
                });
            } catch (err) {
                console.error(`Error fetching relation ${item}:`, err);
            }
        }
        setSelectData(finalData);
        return finalData;
    };

    // ── Build columns from data ───────────────────────────────────────────────
    const columns = useMemo(() => {
        if (data.length === 0) return [];

        // Collect display keys: replace league_id / match_id / winner with friendly versions
        const allKeys = Object.keys(data[0]).filter(k => !k.startsWith('_'));

        return allKeys.map(key => {
            let title = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
            let dataIndex = key;

            // Override league_id → show league name
            if (key === 'league_id') {
                title = 'Liga';
                return {
                    title, key, dataIndex: key,
                    sortValue: r => r._leagueName || r[key],
                    render: (_, record) => <CellText>{record._leagueName || record[key]}</CellText>
                };
            }
            // Override match_id → show "TeamA vs TeamB"
            if (key === 'match_id') {
                title = 'Partido';
                return {
                    title, key, dataIndex: key,
                    sortValue: r => r._matchLabel || r[key],
                    render: (_, record) => <CellText>{record._matchLabel || record[key]}</CellText>
                };
            }
            // round_id → el nombre de la jornada
            if (key === 'round_id') {
                title = 'Jornada';
                return {
                    title, key, dataIndex: key,
                    sortValue: r => r._roundLabel || r[key],
                    render: (_, record) => <CellText>{record._roundLabel || record[key] || '-'}</CellText>
                };
            }
            // Override winner → show team name
            if (key === 'winner') {
                title = 'Ganador';
                return {
                    title, key, dataIndex: key,
                    sortValue: r => r._winnerName || r[key],
                    render: (_, record) => <CellText>{record._winnerName || record[key]}</CellText>
                };
            }

            return {
                title,
                dataIndex,
                key,
                sortValue: key === 'logo_url' ? false : undefined,
                render: (text) => renderCell(key, text),
            };
        });
    }, [data]);

    const actions = {
        title: 'Acciones',
        key: 'actions',
        width: 130,
        // Pegada a la derecha: con muchas columnas, editar no obliga a desplazarse.
        className: 'sticky right-0 bg-card',
        headerClassName: 'sticky right-0 bg-raised',
        render: (_, record) => (
            <div className="flex items-center gap-1">
                <Button
                    variant="ghost"
                    size="sm"
                    className={`${TOUCH} text-primary-ink`}
                    icon={<Pencil size={16} />}
                    aria-label={`Editar el registro ${record.id}`}
                    onClick={async () => {
                        setLoading(true);
                        await loadRelations();
                        setRecordToProcess([record]);
                        setViewMode('EDIT');
                        setLoading(false);
                    }}
                />
                <Button
                    variant="ghost"
                    size="sm"
                    className={`${TOUCH} text-danger`}
                    icon={<Trash2 size={16} />}
                    aria-label={`Eliminar el registro ${record.id}`}
                    onClick={() => { setRecordToProcess(record); setOpenDeleteModal(true); }}
                />
                {table === 'users' && (
                    <Popconfirm
                        title="¿Restablecer contraseña?"
                        placement="left"
                        onConfirm={async () => {
                            await API.put(`/users/resetPassword/${record.id}`);
                            showAlert('success', 'Contraseña restablecida');
                        }}
                    >
                        <Button
                            variant="ghost"
                            size="sm"
                            className={`${TOUCH} text-warning`}
                            icon={<KeyRound size={16} />}
                            aria-label={`Restablecer la contraseña de ${record.username}`}
                        />
                    </Popconfirm>
                )}
            </div>
        ),
    };

    // ── Search ────────────────────────────────────────────────────────────────
    const filteredData = useMemo(() => {
        const lower = query.toLowerCase();
        if (!lower) return data;
        return data.filter(item =>
            Object.values(item).some(val => val?.toString().toLowerCase().includes(lower))
        );
    }, [data, query]);

    const handleActionSuccess = () => { setViewMode('TABLE'); fetchData(); };

    // ── Modo masivo ───────────────────────────────────────────────────────────
    //
    // Sirve para meter de un tirón las cosas que siempre vienen en tanda: los cinco
    // partidos de una jornada, las dos preguntas de la semana. Se van añadiendo a
    // una lista sin salir del formulario y se mandan todas al final.

    /** Un resumen legible de una fila en cola, resolviendo ids a nombres si se puede. */
    const summarize = (payload) => {
        const etiqueta = (clave, valor) => {
            if (valor === null || valor === undefined || valor === '') return null;
            // Una URL de imagen no dice nada en una línea de texto.
            if (clave === 'logo_url') return null;
            if (clave === 'round_id') return roundLabels[valor] ? String(roundLabels[valor]) : `Jornada #${valor}`;

            // league_id viene de la relación `leagues`; los equipos, de `teams`.
            const rel = clave === 'league_id' ? 'leagues' : (clave === 'teams' ? 'teams' : null);
            const opciones = rel ? selectData.find(d => d.name === rel)?.data : null;
            const nombre = (v) => opciones?.find(o => o.value === v)?.label ?? v;

            if (Array.isArray(valor)) {
                // «vs» solo entre equipos; en cualquier otra lista sería un disparate.
                return valor.map(nombre).join(clave === 'teams' ? ' vs ' : ', ');
            }
            if (clave.includes('date') || clave.endsWith('_at')) {
                const d = dayjs(valor);
                if (d.isValid()) return d.format('DD-MM-YYYY HH:mm');
            }
            return String(nombre(valor));
        };

        return Object.entries(payload)
            .map(([k, v]) => etiqueta(k, v))
            .filter(Boolean)
            .join(' · ');
    };

    /** Manda la cola entera, una a una, y se queda con lo que haya fallado. */
    const sendQueue = async () => {
        setSending(true);
        const endpoint = table === 'users' ? '/users/register' : `/${table}/set`;
        const fallidas = [];

        for (const item of queue) {
            try {
                await API.post(endpoint, item.payload);
            } catch (err) {
                console.error('Bulk create failed for', item.payload, err);
                fallidas.push(item);
            }
        }

        const enviadas = queue.length - fallidas.length;
        setQueue(fallidas);
        setSending(false);

        if (fallidas.length === 0) {
            showAlert('success', `${enviadas} registros creados`);
            setViewMode('TABLE');
            fetchData();
        } else {
            // Las que fallaron se quedan en la lista para reintentarlas. Decir «hecho»
            // cuando tres de cinco han entrado sería mentir, y encima sin dejar
            // manera de saber cuáles.
            showAlert('error', `${enviadas} creados, ${fallidas.length} con error. Los que fallaron siguen en la lista.`);
            fetchData();
        }
    };

    // ── Render ────────────────────────────────────────────────────────────────
    if (viewMode === 'BULK') {
        return (
            <Card
                padding="sm"
                title={<span className="flex items-center gap-2"><List size={18} aria-hidden="true" />Crear en tanda</span>}
            >
                <Text as="p" tone="soft" size="xs" className="m-0 mb-4">
                    Rellena, añade a la lista y repite. Al final se envía todo.
                </Text>
                {/* Formulario a la izquierda, cola a la derecha. En móvil se apila,
                    con la cola debajo: ahí no hay sitio para dos columnas. */}
                <div className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
                    <BasicForm
                        optional={optional}
                        fields={fields}
                        names={names}
                        table={table}
                        selectData={selectData}
                        maxTagCount={maxTagCount}
                        onCancel={() => { setQueue([]); setViewMode('TABLE'); }}
                        onCollect={(payload) => setQueue(prev => [...prev, { id: Date.now() + Math.random(), payload }])}
                    />

                    <section aria-label="Lista por enviar" className="self-start rounded-[12px] border-2 border-line bg-field p-3.5">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
                            <Text strong size="sm">
                                En la lista{queue.length > 0 ? ` (${queue.length})` : ''}
                            </Text>
                            <div className="flex gap-2">
                                <Button
                                    size="sm"
                                    className={TOUCH}
                                    disabled={queue.length === 0 || sending}
                                    onClick={() => setQueue([])}
                                >
                                    Vaciar
                                </Button>
                                <Button
                                    variant="primary"
                                    size="sm"
                                    className={TOUCH}
                                    icon={<Send size={14} />}
                                    loading={sending}
                                    disabled={queue.length === 0}
                                    onClick={sendQueue}
                                >
                                    Enviar {queue.length > 0 ? queue.length : ''}
                                </Button>
                            </div>
                        </div>

                        {queue.length === 0 ? (
                            <Empty compact description="Todavía no has añadido nada" />
                        ) : (
                            // Con tope de altura: una tanda larga no debe estirar
                            // la página y dejar el formulario fuera de pantalla.
                            <ul className="m-0 flex max-h-[420px] list-none flex-col gap-1.5 overflow-y-auto p-0">
                                {queue.map((item, i) => (
                                    <li key={item.id} className="flex items-center gap-2">
                                        <Tag>{i + 1}</Tag>
                                        <Text size="xs" className="min-w-0 flex-1 break-words">{summarize(item.payload)}</Text>
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className={`${TOUCH} text-danger`}
                                            disabled={sending}
                                            icon={<X size={16} />}
                                            aria-label={`Quitar el ${i + 1} de la lista`}
                                            onClick={() => setQueue(prev => prev.filter(q => q.id !== item.id))}
                                        />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            </Card>
        );
    }

    if (viewMode === 'CREATE' || viewMode === 'EDIT') {
        return (
            <Card
                padding="sm"
                title={<span className="flex items-center gap-2"><Table2 size={18} aria-hidden="true" />{viewMode === 'CREATE' ? 'Nuevo Registro' : 'Editar Registro'}</span>}
            >
                <BasicForm
                    optional={optional}
                    fields={fields}
                    names={names}
                    record={recordToProcess}
                    table={table}
                    selectData={selectData}
                    maxTagCount={maxTagCount}
                    onCancel={() => setViewMode('TABLE')}
                    onSuccess={handleActionSuccess}
                />
            </Card>
        );
    }

    return (
        <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-3">
                    <Button
                        variant="primary"
                        icon={<Plus size={16} />}
                        onClick={async () => {
                            setLoading(true);
                            await loadRelations();
                            setRecordToProcess(null);
                            setViewMode('CREATE');
                            setLoading(false);
                        }}
                    >
                        Crear
                    </Button>
                    <Button
                        icon={<List size={16} />}
                        onClick={async () => {
                            setLoading(true);
                            await loadRelations();
                            setRecordToProcess(null);
                            setQueue([]);
                            setViewMode('BULK');
                            setLoading(false);
                        }}
                    >
                        Crear en tanda
                    </Button>
                </div>
                <Input
                    className="sm:max-w-[280px]"
                    prefix={<Search size={16} />}
                    suffix={query && (
                        <button
                            type="button"
                            aria-label="Borrar la búsqueda"
                            onClick={() => setQuery('')}
                            className="pg-focus grid size-8 place-items-center rounded-[8px] border-0 bg-transparent p-0 text-ink-soft hover:text-ink pointer-coarse:size-11"
                        >
                            <X size={16} aria-hidden="true" />
                        </button>
                    )}
                    placeholder="Buscar..."
                    aria-label={`Buscar en ${table}`}
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                />
            </div>

            <AdminTable
                rowKey="id"
                loading={loading}
                data={filteredData}
                columns={columns.length ? [...columns, actions] : [actions]}
                pageSize={8}
            />

            <ModalInfo
                open={openDeleteModal}
                title="Confirmar Eliminación"
                description={table === 'leagues'
                    // Borrar una liga se lleva todo lo suyo (server: LEAGUE_CASCADE en
                    // leagueController). Mejor decirlo antes que después.
                    ? '¿Eliminar esta liga? Se borrarán también sus jornadas, partidos, resultados, predicciones, preguntas y respuestas, estadísticas, normas, sus títulos del Hall of Flame y sus puntos de la Pachanga. Los equipos y los jugadores se quedan. No se puede deshacer.'
                    : `¿Eliminar este registro de ${table}? Esta acción no se puede deshacer.`}
                okText="Eliminar"
                cancelText="Cancelar"
                onSuccess={async () => {
                    if (deleting) return;
                    setDeleting(true);
                    try {
                        await API.delete(`/${table}/delete/${recordToProcess.id}`);
                        showAlert('success', 'Registro eliminado');
                        setOpenDeleteModal(false);
                        fetchData();
                    } catch {
                        showAlert('error', 'No se pudo eliminar el registro');
                    } finally {
                        setDeleting(false);
                    }
                }}
                onClose={() => setOpenDeleteModal(false)}
                confirmLoading={deleting}
            />
        </div>
    );
};

export default AdminPanel;
