import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { Button, Card, Divider, Select, Skeleton, StickerTitle, Table, Tabs, cx } from '../ui';
import { API } from '../../services/api';
import useIsMobile from '../../hooks/useIsMobile';
import { useTheme as useAppTheme } from '../../context/ThemeContext';
import { paletteFor, colorForUser, distinctColorsFor } from '../../styles/theme';
import KpiTile from '../atoms/stats/KpiTile';
import BulletBar from '../atoms/stats/BulletBar';
import LineChart from '../atoms/stats/LineChart';
import StackedPointsBar from '../atoms/stats/StackedPointsBar';
import Heatmap from '../atoms/stats/Heatmap';
import DotPlot from '../atoms/stats/DotPlot';
import CompareRow from '../atoms/stats/CompareRow';
import SortableStatsTable from '../atoms/stats/SortableStatsTable';
import EmptyState from '../atoms/stats/EmptyState';
import { CHIP, Cap, Face, GOLD, KpiGrid, LeaderRow, Legend, LegendItem, Moment, Note, Panel, PanelHead } from '../atoms/stats/parts';

const TABS = [
    { key: 'jugadores', label: 'Jugadores' },
    { key: 'resumen', label: 'Resumen' },
    { key: 'ligas', label: 'Ligas' },
    { key: 'jugador', label: 'Ficha de jugador' },
    { key: 'comparar', label: 'Comparar' },
];

const num = (n) => (n == null ? '—' : n.toLocaleString('es-ES'));
const pct = (n) => (n == null ? '—' : `${(n * 100).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`);
const dec = (n, d = 2) => (n == null ? '—' : n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }));
/** Valor de un líder. Lo dice el servidor (`format`); sin él, se adivina como antes. */
const leaderValue = (l) => (l.format === 'pct' || (!l.format && l.value > 0 && l.value < 1) ? pct(l.value) : num(l.value));
/** Para ordenar columnas que pueden no aplicar: «—» siempre al fondo. */
const orBottom = (v) => (v == null ? -1 : v);
const signed = (n, d = 1) => (n == null ? '—' : `${n >= 0 ? '+' : '−'}${Math.abs(n).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })}`);

/**
 * La vista completa de estadísticas.
 *
 * Una sola ruta para los dos botones: el selector de ámbito decide si estás mirando la
 * Pachanga entera o una liga suelta, y las cinco pestañas son las mismas en ambos
 * casos. Lo único que cambia es el conjunto de partidos.
 *
 * El estado vive en la URL (?liga=, ?year=, ?tab=, ?jugador=, ?a=, ?b=), así que un
 * enlace a una ficha o a un comparador concreto se puede pegar en el grupo y abre
 * exactamente lo mismo.
 */
export default function Stats() {
    const [params, setParams] = useSearchParams();
    const navigate = useNavigate();
    const { resolvedTheme, getAvatarSrc } = useAppTheme();
    const chart = paletteFor(resolvedTheme);
    const esMovil = useIsMobile();

    const leagueId = params.get('liga');
    const year = params.get('year');
    const tab = TABS.some(t => t.key === params.get('tab')) ? params.get('tab') : 'jugadores';

    const [meta, setMeta] = useState(null);      // ligas y temporadas disponibles
    const [data, setData] = useState(null);      // overview + players del ámbito
    // La ficha o la comparación, con la `key` de la petición que la trajo. Solo se
    // enseña si coincide con lo que se mira ahora: antes, al cambiar de jugador, la
    // ficha del anterior seguía en pantalla con el nombre del nuevo en el selector
    // hasta que llegaba la respuesta. Lo mismo con el fallo.
    const [detailState, setDetailState] = useState({ key: null, status: 'idle', data: null });
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    const scopeQuery = leagueId
        ? `leagueId=${leagueId}`
        : `scope=pachanga&year=${year || new Date().getFullYear()}`;

    const setParam = useCallback((patch) => {
        const next = new URLSearchParams(params);
        Object.entries(patch).forEach(([k, v]) => {
            if (v === null || v === undefined || v === '') next.delete(k);
            else next.set(k, String(v));
        });
        setParams(next, { replace: false });
    }, [params, setParams]);

    // ── El ámbito: una carga para todo lo que las cinco pestañas comparten ──
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                setFailed(false);
                const [overview, players, leagues] = await Promise.all([
                    API.get(`/stats/overview?${scopeQuery}`),
                    API.get(`/stats/players?${scopeQuery}`),
                    API.get(`/stats/leagues?year=${year || overviewYear(params) || new Date().getFullYear()}`),
                ]);
                if (cancelled) return;
                setData({ overview, players: players.players || [] });
                setMeta({ leagues: leagues.leagues || [], years: leagues.years || [] });
            } catch (error) {
                console.error('Error cargando estadísticas:', error);
                if (!cancelled) setFailed(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => { cancelled = true; };
    }, [scopeQuery]); // eslint-disable-line react-hooks/exhaustive-deps

    const players = data ? data.players : [];
    const allIds = players.map(p => p.user.id);
    const colorOf = useCallback((id) => colorForUser(id, allIds, resolvedTheme), [allIds, resolvedTheme]);

    // Quién se mira en la ficha y quiénes se comparan, con el primero como defecto.
    const focusId = Number(params.get('jugador')) || (players[0] && players[0].user.id);
    const aId = Number(params.get('a')) || (players[0] && players[0].user.id);
    const bId = Number(params.get('b')) || (players[1] && players[1].user.id);

    // ── El detalle de la pestaña abierta ──
    // Qué detalle toca ahora mismo; null si la pestaña no lleva.
    const detailKey = !players.length ? null
        : tab === 'jugador' && focusId ? `jugador|${focusId}|${scopeQuery}`
        : tab === 'comparar' && aId && bId && aId !== bId ? `comparar|${aId}|${bId}|${scopeQuery}`
        : null;

    useEffect(() => {
        if (!detailKey) return undefined;
        let cancelled = false;
        setDetailState({ key: detailKey, status: 'loading', data: null });

        (async () => {
            try {
                const r = tab === 'jugador'
                    ? { kind: 'jugador', ...await API.get(`/stats/player/${focusId}?${scopeQuery}`) }
                    : { kind: 'comparar', ...await API.get(`/stats/compare?${scopeQuery}&a=${aId}&b=${bId}`) };
                if (!cancelled) setDetailState({ key: detailKey, status: 'ready', data: r });
            } catch (error) {
                // Sin esto, un jugador sin datos en el ámbito deja el esqueleto girando
                // para siempre: «cargando» y «no hay nada» se veían igual.
                console.error('Error cargando el detalle:', error);
                if (!cancelled) setDetailState({ key: detailKey, status: 'error', data: null });
            }
        })();
        return () => { cancelled = true; };
    }, [detailKey]); // eslint-disable-line react-hooks/exhaustive-deps -- la key ya los recoge todos

    const current = detailState.key === detailKey ? detailState : null;
    const detail = current && current.status === 'ready' ? current.data : null;
    const detailFailed = !!current && current.status === 'error';

    if (loading) {
        return <div className={WRAP}><Card><Skeleton lines={10} /></Card></div>;
    }

    if (failed || !data || !data.overview) {
        return (
            <div className={WRAP}>
                <Card>
                    <EmptyState
                        title="No se pudieron cargar las estadísticas"
                        detail="Puede ser un corte momentáneo del servidor. Si vuelve a pasar, avisa."
                        actionLabel="Reintentar"
                        onAction={() => window.location.reload()}
                    />
                </Card>
            </div>
        );
    }

    const { overview } = data;
    const { totals, scope, reliable } = overview;

    // Qué clase de vacío es, si es que lo es. Un cero no explica nada por sí solo:
    // «0 partidos» puede ser una liga que no ha empezado, una temporada sin ligas o
    // una liga en la que nadie ha votado todavía, y cada una se arregla distinto.
    const nothing = (() => {
        if (!scope.leagues.length) {
            return {
                title: `No hay competiciones en ${scope.year}`,
                detail: 'Esa temporada no tiene ninguna liga dada de alta. Prueba con otra en el selector de arriba.',
            };
        }
        if (!totals || totals.matches === 0) {
            return scope.type === 'league'
                ? {
                    title: 'Esta liga todavía no ha empezado',
                    detail: 'En cuanto se cierre el primer resultado aparecerán aquí los aciertos, los plenos y la progresión.',
                    actionLabel: 'Ver la Pachanga entera',
                    onAction: () => setParam({ liga: null }),
                }
                : {
                    title: `La temporada ${scope.year} todavía no ha empezado`,
                    detail: 'Hay competiciones dadas de alta pero ningún partido cerrado. Vuelve cuando ruede la bola.',
                };
        }
        if (!players.length) {
            return {
                title: 'Nadie ha votado todavía',
                detail: 'Hay partidos jugados pero ninguna predicción enviada, así que no hay nada que medir.',
            };
        }
        if (!reliable) {
            return {
                title: `Solo hay ${totals.matches} ${totals.matches === 1 ? 'partido cerrado' : 'partidos cerrados'}`,
                detail: 'Con tan pocos, una media dice más del azar que de nadie. A partir de cinco se enseñan los porcentajes.',
                ...(scope.type === 'league'
                    ? { actionLabel: 'Ver la Pachanga entera', onAction: () => setParam({ liga: null }) }
                    : {}),
            };
        }
        return null;
    })();

    // Solo se monta la pestaña abierta: las demás dibujan cuando toca.
    const content = nothing ? (
        <Panel><EmptyState {...nothing} /></Panel>
    ) : (
        <>
            {tab === 'jugadores' && <TabJugadores players={players} scope={scope} getAvatarSrc={getAvatarSrc} />}
            {tab === 'resumen' && <TabResumen overview={overview} players={players} allIds={allIds} getAvatarSrc={getAvatarSrc} chart={chart} themeName={resolvedTheme} esMovil={esMovil} />}
            {tab === 'ligas' && <TabLigas meta={meta} year={year || scope.year} getAvatarSrc={getAvatarSrc} onPick={(id) => setParam({ liga: id })} />}
            {tab === 'jugador' && (
                <TabJugador
                    detail={detail} detailFailed={detailFailed} players={players}
                    focusId={focusId} scope={scope} colorOf={colorOf}
                    getAvatarSrc={getAvatarSrc} chart={chart}
                    onPick={(id) => setParam({ jugador: id })}
                    onCompare={(id) => setParam({ tab: 'comparar', a: id })}
                    onScope={() => setParam({ liga: null })}
                />
            )}
            {tab === 'comparar' && (
                <TabComparar
                    detail={detail} detailFailed={detailFailed} players={players}
                    aId={aId} bId={bId} scope={scope}
                    allIds={allIds} themeName={resolvedTheme} getAvatarSrc={getAvatarSrc}
                    onPick={(which, id) => setParam({ [which]: id })}
                    onScope={() => setParam({ liga: null })}
                />
            )}
        </>
    );

    return (
        <div className={WRAP}>
            {/* ─── Cabecera ─── */}
            <div>
                <StickerTitle
                    as="h1"
                    size="lg"
                    extra={<Button icon={<ArrowLeft size={16} />} onClick={() => navigate(-1)}>Volver</Button>}
                >
                    Estadísticas
                </StickerTitle>
                <p className="mb-0 mt-3 text-sm text-ink-soft">
                    {scope.type === 'league'
                        ? scope.leagues[0] && scope.leagues[0].name
                        : `Pachanga ${scope.year} · ${scope.leagues.length} competiciones`}
                    {totals ? ` · ${totals.matches} partidos · ${totals.players} jugadores` : ''}
                </p>
            </div>

            {/* ─── Una sola barra de filtros, para las cinco pestañas ─── */}
            <Card padding="sm" bodyClassName="flex flex-wrap items-center gap-x-4 gap-y-3">
                <Filter label="Ámbito">
                    <Select
                        aria-label="Ámbito"
                        className="sm:w-56"
                        value={leagueId || 'pachanga'}
                        onChange={(v) => setParam({ liga: v === 'pachanga' ? null : v })}
                        options={conHuerfana([
                            { value: 'pachanga', label: 'Pachanga' },
                            ...(meta ? meta.leagues : []).map(l => ({ value: String(l.id), label: l.name })),
                        ], leagueId, () => (scope.leagues[0] && scope.leagues[0].name) || `Liga ${leagueId}`)}
                    />
                </Filter>
                <Filter label="Temporada">
                    <Select
                        aria-label="Temporada"
                        className="sm:w-40"
                        value={Number(year || scope.year)}
                        onChange={(v) => setParam({ year: v, liga: null })}
                        options={conHuerfana(
                            (meta && meta.years.length ? meta.years : [scope.year]).map(y => ({ value: y, label: String(y) })),
                            Number(year || scope.year),
                            (v) => `${v} · sin datos`
                        )}
                    />
                </Filter>
                <Cap className="sm:ml-auto">Todo lo de abajo responde a estos dos filtros</Cap>
            </Card>

            {/* ─── Pestañas (flechas, Inicio y Fin los pone el kit) ─── */}
            <Tabs
                aria-label="Secciones de estadísticas"
                activeKey={tab}
                onChange={(key) => setParam({ tab: key })}
                className="min-w-0 [&>[role=tablist]]:mb-3 [&>[role=tablist]]:flex-wrap"
                items={TABS.map(t => ({ ...t, children: t.key === tab ? content : null }))}
            />
        </div>
    );
}

const WRAP = 'mx-auto flex w-full max-w-[1180px] flex-col gap-5 px-3 pb-14 pt-4 sm:px-5';

/** Dos columnas que se apilan por debajo de 900 px. */
const TWO = 'mt-4 grid gap-4 min-[901px]:grid-cols-2';

/** Etiqueta y desplegable, en línea; a todo lo ancho en móvil. */
const Filter = ({ label, children }) => (
    <div className="flex w-full items-center gap-2.5 sm:w-auto">
        <span aria-hidden="true" className="w-20 shrink-0 text-xs font-bold text-ink-soft sm:w-auto">{label}</span>
        {children}
    </div>
);

/**
 * Añade la opción que falta cuando el valor de la URL no está entre las disponibles.
 *
 * Un desplegable cuyo valor no coincide con ninguna opción se queda en blanco o enseña
 * otra cosa: el filtro decía «2026» mientras la página hablaba de 1999, o «Karim»
 * mientras el mensaje hablaba de otro. Mejor que el control diga la verdad aunque la
 * verdad sea rara.
 *
 * @param {Array<{value: *, label: string}>} options
 * @param {*} value - Lo que hay seleccionado ahora.
 * @param {Function} [label] - Cómo llamar a la opción huérfana.
 */
const conHuerfana = (options, value, label = () => '— sin datos aquí —') => {
    const actual = value === '' || value == null ? null : value;
    if (actual === null || options.some(o => String(o.value) === String(actual))) return options;
    return [{ value: actual, label: label(actual), disabled: true }, ...options];
};

/** Saca el año del ámbito cuando no viene explícito en la URL. */
const overviewYear = (params) => (params.get('year') ? Number(params.get('year')) : null);

// ═══════════════════════════════════════════════════════════════════════════
//  Jugadores
// ═══════════════════════════════════════════════════════════════════════════

function TabJugadores({ players, scope, getAvatarSrc }) {
    const spark = (row) => {
        const values = scope.leagues.map(l => {
            const b = row.byLeague.find(x => x.leagueId === l.id);
            return b ? b.pointsOfficial : 0;
        });
        if (values.length < 2) return null;
        const top = Math.max(...values, 1);
        const points = values.map((v, i) =>
            `${(i / (values.length - 1)) * 60},${18 - (v / top) * 16}`).join(' ');
        return (
            <svg width="62" height="20" viewBox="0 0 62 20" role="img" className="text-primary-ink" aria-label={`Por competición: ${values.join(', ')} puntos`}>
                <polyline fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" points={points} />
            </svg>
        );
    };

    const columns = [
        { key: 'rank', label: '#', align: 'left', sortable: false, render: (r, i) => <span className="grid size-6 place-items-center rounded-[6px] bg-raised text-[11px] font-extrabold">{i + 1}</span> },
        {
            key: 'name', label: 'Jugador', align: 'left',
            sortValue: (r) => r.user.username,
            render: (r) => <span className="flex items-center gap-2 whitespace-nowrap font-semibold"><Face user={r.user} getAvatarSrc={getAvatarSrc} size={24} />{r.user.username}</span>
        },
        { key: 'predictions', label: 'Preds', title: 'Predicciones enviadas' },
        { key: 'participation', label: 'Partic.', render: (r) => pct(r.participation) },
        { key: 'accuracy', label: 'Acierto', title: 'Ganador y marcador, sobre todos los partidos', render: (r) => <span className="font-bold">{pct(r.accuracy)}</span> },
        { key: 'partialAccuracy', label: 'Parcial', title: 'Solo el ganador', render: (r) => pct(r.partialAccuracy) },
        { key: 'exactScores', label: 'Aciertos', title: 'Ganador y marcador' },
        { key: 'wins', label: 'Parciales', title: 'Solo el ganador' },
        { key: 'plenos', label: 'Plenos' },
        { key: 'bestRun', label: 'Mejor pleno' },
        { key: 'pointsOfficial', label: 'Puntos', render: (r) => <span className="font-bold">{num(r.pointsOfficial)}</span> },
        { key: 'pointsPerPrediction', label: 'Pts/pred', render: (r) => dec(r.pointsPerPrediction) },
        // Aparte del acierto en partidos, a propósito: no se mezclan.
        {
            key: 'questionAccuracy', label: 'Preguntas', title: 'Preguntas acertadas, sobre todas las que hubo',
            sortValue: (r) => orBottom(r.questionAccuracy),
            render: (r) => (r.questionAccuracy == null ? '—' : (
                <span title={`${r.questionsCorrect} de ${r.questionsAvailable} · respondió ${r.questionsAnswered}`}>
                    {pct(r.questionAccuracy)}
                </span>
            ))
        },
        { key: 'byLeague', label: 'Por liga', sortable: false, render: spark },
    ];

    /**
     * Exporta la tabla tal y como está, generada aquí a partir de lo que ya se cargó.
     *
     * Separador de punto y coma y coma decimal, que es lo que espera el Excel español;
     * con el punto decimal, «0.685» le entra como texto y no se puede ni sumar. Los
     * porcentajes van como número de 0 a 100 con su unidad en la cabecera, en vez de la
     * fracción, para que la columna se lea sin traducir nada mentalmente.
     */
    const csv = () => {
        const esc = (v) => {
            const s = String(v == null ? '' : v);
            return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        const dec2 = (n) => (n == null ? '' : (Math.round(n * 100) / 100).toString().replace('.', ','));
        const pc = (n) => (n == null ? '' : (Math.round(n * 1000) / 10).toString().replace('.', ','));

        const head = ['Jugador', 'Puesto', 'Predicciones', 'Participacion (%)', 'Acierto (%)',
                      'Acierto parcial (%)', 'Aciertos', 'Parciales', 'Plenos', 'Mejor pleno',
                      'Puntos', 'Puntos por prediccion', 'Preguntas acertadas', 'Preguntas posibles',
                      'Acierto en preguntas (%)'];

        const lines = players.map((p, i) => [
            p.user.username, p.rank || i + 1, p.predictions, pc(p.participation), pc(p.accuracy),
            pc(p.partialAccuracy), p.exactScores, p.wins, p.plenos, p.bestRun,
            p.pointsOfficial, dec2(p.pointsPerPrediction), p.questionsCorrect, p.questionsAvailable,
            pc(p.questionAccuracy)
        ].map(esc).join(';'));

        // El BOM es lo que hace que Excel abra el archivo como UTF-8 y no parta las tildes.
        const texto = '﻿' + [head.join(';'), ...lines].join('\r\n');
        const blob = new Blob([texto], { type: 'text/csv;charset=utf-8' });

        const nombre = scope.type === 'league'
            ? (scope.leagues[0] || {}).name || 'liga'
            : `pachanga-${scope.year}`;

        const a = document.createElement('a');
        const url = URL.createObjectURL(blob);
        a.href = url;
        a.download = `estadisticas-${nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        // Revocar en el mismo tick corta la descarga en algunos navegadores.
        setTimeout(() => URL.revokeObjectURL(url), 0);
    };

    return (
        <Panel>
            <PanelHead
                title={`Los ${players.length} jugadores, todas las métricas`}
                caption="Pincha una cabecera para ordenar · esta tabla es también la versión legible de las gráficas"
                extra={<Button icon={<Download size={16} />} onClick={csv}>Exportar CSV</Button>}
            />

            <SortableStatsTable
                columns={columns}
                rows={players}
                initialSort="pointsOfficial"
                rowKey={(r) => r.user.id}
            />

            <Note>
                <b>Acierto</b> es acertar el ganador <em>y</em> el marcador; <b>parcial</b> es solo el
                ganador. Los dos se miden sobre todos los partidos que había, así que saltarse una
                jornada baja el porcentaje: es lo que separa a quien acierta de quien acierta poco pero
                elige bien cuándo votar.
            </Note>
        </Panel>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
//  Resumen
// ═══════════════════════════════════════════════════════════════════════════

function TabResumen({ overview, players, allIds, getAvatarSrc, chart, themeName, esMovil }) {
    const { totals, leaders, progression, byFormat } = overview;

    // Los colores se reparten entre los tres que se pintan, no por índice global: con
    // más de seis jugadores los índices dan la vuelta y salían dos líneas iguales.
    const shown = (progression.series || []).slice(0, 3);
    const palette = distinctColorsFor(shown.map(s => s.user.id), allIds, themeName);
    const top = shown.map(s => {
        const c = palette[s.user.id];
        return {
            name: s.user.username,
            values: s.cumulative.map((v, i) => Math.round(v - (progression.average[i] ?? 0))),
            mark: c.mark,
            text: c.text,
        };
    });

    const origins = [
        { key: 'base', name: 'Ganador', color: chart.series[0] },
        { key: 'exact', name: 'Marcador', color: chart.series[1] },
        { key: 'streak', name: 'Pleno', color: chart.series[2] },
        { key: 'favorite', name: 'Favorito', color: chart.series[3] },
        // El `key` es lo que da el campo (`points` + Question), así que esta lista y
        // la del detalle de jugador tienen que decir lo mismo.
        { key: 'question', name: 'Preguntas', color: chart.series[4] },
        // Cartas y duelos de puntos, juntos: los dos son la capa de juego de la liga.
        { key: 'card', name: 'Cartas y duelos', color: chart.series[5] },
    ];

    return (
        <>
            <KpiGrid>
                <KpiTile hero label="Puntos repartidos" value={num(totals.pointsOfficial)}
                         foot={`${dec(totals.pointsAverage, 1)} de media`} />
                <KpiTile label="Predicciones" value={num(totals.predictions)}
                         foot={`${pct(totals.participation)} de participación`} />
                <KpiTile label="Acierto" value={pct(totals.accuracy)}
                         foot={`ganador y marcador · ${num(totals.exactScores)} de ${num(totals.possible)}`} />
                <KpiTile label="Acierto parcial" value={pct(totals.partialAccuracy)}
                         foot={`solo el ganador · ${num(totals.wins)} de ${num(totals.possible)}`} />
            </KpiGrid>

            {/* Las preguntas, en su propia fila: su acierto no se suma al de los
                partidos. Sin preguntas en el ámbito (ligas de antes), la fila no sale. */}
            {totals.questions > 0 && (
                <KpiGrid tres className="mt-3">
                    <KpiTile label="Acierto en preguntas" value={pct(totals.questionAccuracy)}
                             foot={`${num(totals.questionsCorrect)} de ${num(totals.questions * totals.players)} posibles`} />
                    <KpiTile label="Preguntas corregidas" value={num(totals.questions)}
                             foot="en este ámbito" />
                    <KpiTile label="Respondidas" value={pct(totals.questionParticipation)}
                             foot={`${num(totals.questionsAnswered)} respuestas`} />
                </KpiGrid>
            )}

            <Panel className="mt-4">
                <PanelHead
                    title="Distancia a la media"
                    caption={`Podio · puntos por encima de la media, tras cada ${progression.axis === 'week' ? 'jornada' : 'competición'}`}
                    extra={(
                        <Legend>
                            {top.map(s => <LegendItem key={s.name} color={s.mark}>{s.name}</LegendItem>)}
                            <LegendItem muted shape="line" color="var(--pg-ink-soft)">La línea de 0 es la media</LegendItem>
                        </Legend>
                    )}
                />
                <LineChart
                    labels={progression.labels}
                    series={top}
                    signed
                    wide={!esMovil}
                    baselineLabel="media"
                    ariaLabel={
                        `Puntos por encima o por debajo de la media. ` +
                        top.map(s => {
                            const v = s.values[s.values.length - 1];
                            return `${s.name} termina ${v >= 0 ? v + ' por encima' : Math.abs(v) + ' por debajo'}`;
                        }).join('; ') + '.'
                    }
                />
            </Panel>

            <div className="mt-4 grid gap-4 min-[901px]:grid-cols-[1.5fr_1fr] min-[901px]:items-start">
                <Panel>
                    <PanelHead
                        title="De dónde sale cada punto"
                        caption="Proporción, no escala común · el total va a la derecha"
                        extra={<Legend>{origins.map(o => <LegendItem key={o.key} color={o.color}>{o.name}</LegendItem>)}</Legend>}
                    />
                    {players.map(p => (
                        <StackedPointsBar
                            key={p.user.id}
                            label={<><Face user={p.user} getAvatarSrc={getAvatarSrc} size={22} /><span className="truncate">{p.user.username}</span></>}
                            parts={origins.map(o => ({
                                key: o.key, name: o.name, color: o.color,
                                value: o.key === 'card'
                                    ? (p.pointsCard || 0) + (p.pointsDuel || 0)
                                    : p[`points${o.key[0].toUpperCase()}${o.key.slice(1)}`] || 0,
                            }))}
                            total={num(p.points)}
                        />
                    ))}
                </Panel>

                <div className="grid min-w-0 gap-4">
                    <Panel>
                        <PanelHead title="Líderes por métrica" />
                        <div className="flex flex-col gap-2">
                            {leaders.map((l, i) => (
                                <LeaderRow
                                    key={l.metric}
                                    user={l.user}
                                    label={l.label}
                                    value={leaderValue(l)}
                                    top={i === 0}
                                    getAvatarSrc={getAvatarSrc}
                                />
                            ))}
                        </div>
                    </Panel>

                    <Panel>
                        <PanelHead title="Por formato" caption="En BO1 acertar el ganador ya es clavar el marcador" />
                        {byFormat.map(f => (
                            <BulletBar
                                key={f.format}
                                label={<span>{f.format}</span>}
                                value={f.accuracy}
                                max={1}
                                marker={f.partialAccuracy}
                                display={pct(f.accuracy)}
                                title={`${f.format} — ${pct(f.accuracy)} de acierto, ${pct(f.partialAccuracy)} parcial · ${f.matches} partidos`}
                            />
                        ))}
                        <Legend className="mt-3">
                            <LegendItem color="var(--pg-chart-1)">Acierto</LegendItem>
                            <LegendItem muted shape="tick" color="var(--pg-ink)">Acierto parcial</LegendItem>
                        </Legend>
                    </Panel>
                </div>
            </div>
        </>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
//  Ligas
// ═══════════════════════════════════════════════════════════════════════════

function TabLigas({ meta, year, getAvatarSrc, onPick }) {
    const leagues = (meta ? meta.leagues : []).filter(l => l.players > 0);
    if (!leagues.length) {
        return (
            <Panel>
                <EmptyState
                    title={`No hay competiciones en ${year}`}
                    detail="Esa temporada no tiene ninguna liga dada de alta todavía."
                />
            </Panel>
        );
    }

    const withRange = leagues.filter(l => l.accuracyRange);
    const from = withRange.length ? Math.max(0, Math.min(...withRange.map(l => l.accuracyRange.min)) - 0.05) : 0;
    const to = withRange.length ? Math.min(1, Math.max(...withRange.map(l => l.accuracyRange.max)) + 0.05) : 1;

    const columns = [
        { key: 'name', label: 'Competición', align: 'left', sortValue: (r) => r.name,
          render: (r) => (
              <button type="button" className="pg-focus cursor-pointer rounded border-0 bg-transparent p-0 text-left text-sm font-bold text-ink underline-offset-[3px] hover:text-primary-ink hover:underline pointer-coarse:min-h-11" onClick={() => onPick(r.id)}>
                  {r.name}{r.countsForPachanga ? '' : ' ·'}
                  {!r.countsForPachanga && <span className={cx(CHIP, 'ml-1.5 line-through')}>no puntúa</span>}
              </button>
          ) },
        { key: 'matches', label: 'Partidos' },
        { key: 'predictions', label: 'Preds' },
        { key: 'participation', label: 'Partic.', render: (r) => pct(r.participation) },
        { key: 'accuracy', label: 'Acierto', render: (r) => <span className="font-bold">{pct(r.accuracy)}</span> },
        { key: 'partialAccuracy', label: 'Parcial', render: (r) => pct(r.partialAccuracy) },
        { key: 'questionAccuracy', label: 'Preguntas', title: 'Acierto medio en preguntas · — si no hubo',
          sortValue: (r) => orBottom(r.questionAccuracy), render: (r) => pct(r.questionAccuracy) },
        { key: 'pointsAverage', label: 'Pts medios', render: (r) => dec(r.pointsAverage, 1) },
        { key: 'winner', label: 'Ganador', align: 'left', sortValue: (r) => (r.winner ? r.winner.username : ''),
          render: (r) => (r.winner
              ? <span className="flex items-center gap-2 whitespace-nowrap font-semibold"><Face user={r.winner} getAvatarSrc={getAvatarSrc} size={22} />{r.winner.username}</span>
              : '—') },
    ];

    return (
        <>
            <Panel>
                <PanelHead
                    title={`Las competiciones de ${year}`}
                    caption="Pincha una para meterte en su ámbito · las que no puntúan salen igual, marcadas"
                />
                <SortableStatsTable columns={columns} rows={leagues} initialSort="matches" rowKey={(r) => r.id} />
            </Panel>

            {withRange.length > 0 && (
                <Panel className="mt-4">
                    <PanelHead
                        title="Qué competición se os da mejor"
                        caption="Recorrido del acierto: del peor al mejor de cada liga"
                        extra={(
                            <Legend>
                                <LegendItem shape="dot" color="var(--pg-chart-1)">Media</LegendItem>
                                <LegendItem muted shape="dot" color="var(--pg-ink-soft)">Peor y mejor</LegendItem>
                            </Legend>
                        )}
                    />
                    <DotPlot
                        rows={[...withRange]
                            .sort((a, b) => b.accuracy - a.accuracy)
                            .map(l => ({ label: l.name, min: l.accuracyRange.min, avg: l.accuracy, max: l.accuracyRange.max }))}
                        from={from}
                        to={to}
                        format={pct}
                    />
                    <Note>
                        Un recorrido corto es una competición en la que todos andáis parecido. Las que
                        abren distancia son donde se decide la Pachanga.
                    </Note>
                </Panel>
            )}
        </>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
//  Ficha de jugador
// ═══════════════════════════════════════════════════════════════════════════

function TabJugador({ detail, detailFailed, players, focusId, scope, colorOf, getAvatarSrc, chart, onPick, onCompare, onScope }) {
    const picker = (
        <div className="mb-4 flex">
            <Filter label="Jugador">
                <Select
                    aria-label="Jugador"
                    className="sm:w-56"
                    value={focusId || null}
                    onChange={onPick}
                    options={conHuerfana(
                        players.map(p => ({ value: p.user.id, label: p.user.username })),
                        focusId
                    )}
                />
            </Filter>
        </div>
    );

    if (detailFailed) {
        const quien = (players.find(p => p.user.id === Number(focusId)) || {}).user;
        return (
            <>
                {picker}
                <Panel>
                    <EmptyState
                        title={`${quien ? quien.username : 'Ese jugador'} no tiene datos en este ámbito`}
                        detail={scope && scope.type === 'league'
                            ? 'No envió ninguna predicción en esta competición. En la Pachanga entera puede que sí aparezca.'
                            : 'No envió ninguna predicción en esta temporada.'}
                        actionLabel={scope && scope.type === 'league' ? 'Ver la Pachanga entera' : undefined}
                        onAction={scope && scope.type === 'league' ? onScope : undefined}
                    />
                </Panel>
            </>
        );
    }

    if (!detail || detail.kind !== 'jugador') {
        return <>{picker}<Panel><Skeleton lines={6} /></Panel></>;
    }

    const { player, rank, of, totals, average, byLeague, breakdown, weeks, teams, lonelyQuestions = [] } = detail;
    const c = colorOf(player.id);

    const origins = [
        { key: 'base', name: 'Ganador', color: chart.series[0], value: breakdown.base },
        { key: 'exact', name: 'Marcador', color: chart.series[1], value: breakdown.exact },
        { key: 'streak', name: 'Pleno', color: chart.series[2], value: breakdown.streak },
        { key: 'favorite', name: 'Favorito', color: chart.series[3], value: breakdown.favorite },
        // Las preguntas de la jornada. Es la única fuente que no sale de un partido,
        // pero sí sale del agregador, así que es una porción más de la barra y no la
        // línea suelta de abajo.
        { key: 'question', name: 'Preguntas', color: chart.series[4], value: breakdown.question ?? 0 },
        { key: 'card', name: 'Cartas y duelos', color: chart.series[5], value: (breakdown.card ?? 0) + (breakdown.duel ?? 0) },
    ];
    const bestLeaguePoints = Math.max(1, ...byLeague.map(b => b.pointsOfficial));

    return (
        <>
            {picker}

            <Panel className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 flex-wrap items-center gap-4">
                    <Face user={player} getAvatarSrc={getAvatarSrc} size={62} />
                    <div className="min-w-0">
                        <h3 className="pg-title break-words text-2xl text-ink">{player.username}</h3>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className={GOLD}>{rank}.º de {of}</span>
                            <span className={CHIP}>{num(totals.pointsOfficial)} pts</span>
                            <span className={CHIP}>{totals.predictions} de {totals.matchesAvailable} partidos</span>
                        </div>
                    </div>
                </div>
                <Button onClick={() => onCompare(player.id)}>Comparar con otro</Button>
            </Panel>

            <KpiGrid className="mt-4">
                <KpiTile hero label="Acierto" value={pct(totals.accuracy)}
                         delta={Number(((totals.accuracy - average.accuracy) * 100).toFixed(1))}
                         deltaLabel={`sobre la media (${pct(average.accuracy)})`} />
                <KpiTile label="Acierto parcial" value={pct(totals.partialAccuracy)}
                         delta={Number(((totals.partialAccuracy - average.partialAccuracy) * 100).toFixed(1))}
                         deltaLabel={`sobre la media (${pct(average.partialAccuracy)})`} />
                <KpiTile label="Puntos por predicción" value={dec(totals.pointsPerPrediction)}
                         delta={Number((totals.pointsPerPrediction - average.pointsPerPrediction).toFixed(2))}
                         deltaLabel={`sobre la media (${dec(average.pointsPerPrediction)})`} />
                <KpiTile label="Participación" value={pct(totals.participation)}
                         delta={Number(((totals.participation - average.participation) * 100).toFixed(1))}
                         deltaLabel={`sobre la media (${pct(average.participation)})`} />
            </KpiGrid>

            {totals.questionsAvailable > 0 && (
                <Panel className="mt-4">
                    <PanelHead title="Preguntas" caption="Aparte de los partidos · solo cuentan las ya corregidas" />
                    <KpiGrid tres>
                        <KpiTile hero label="Acierto en preguntas" value={pct(totals.questionAccuracy)}
                                 delta={average.questionAccuracy == null ? undefined
                                     : Number(((totals.questionAccuracy - average.questionAccuracy) * 100).toFixed(1))}
                                 deltaLabel={`sobre la media (${pct(average.questionAccuracy)})`} />
                        <KpiTile label="Acertadas" value={`${num(totals.questionsCorrect)} de ${num(totals.questionsAnswered)}`}
                                 foot={`${pct(totals.questionAccuracyWhenAnswered)} de las que respondió`} />
                        <KpiTile label="Respondidas" value={pct(totals.questionParticipation)}
                                 foot={`${num(totals.questionsAnswered)} de ${num(totals.questionsAvailable)}`} />
                    </KpiGrid>
                    {lonelyQuestions.length > 0 && (
                        <div className="mt-3.5 flex flex-col gap-2.5">
                            {lonelyQuestions.map(q => (
                                <Moment
                                    key={q.questionId}
                                    mark={chart.series[1]}
                                    text={chart.text[1]}
                                    kind={`Solo la acertó ${player.username}`}
                                    main={q.text}
                                    foot={`«${q.answer}» · ${q.answers} respondieron · ${q.league ? `${q.league}, ` : ''}jornada ${q.week}`}
                                />
                            ))}
                        </div>
                    )}
                </Panel>
            )}

            <div className={TWO}>
                <Panel>
                    <PanelHead title="Rendimiento por competición" caption="Puntos conseguidos y puesto en cada una" />
                    {byLeague.map(b => (
                        <BulletBar
                            key={b.leagueId}
                            label={<span>{b.name || `Liga ${b.leagueId}`}</span>}
                            value={b.pointsOfficial}
                            max={bestLeaguePoints}
                            variant="con-puesto"
                            display={<>{num(b.pointsOfficial)}{b.rank && <span className={b.rank === 1 ? GOLD : CHIP}>{b.rank}.º</span>}</>}
                            color={c.mark}
                            title={`${b.name} — ${b.pointsOfficial} pts`}
                        />
                    ))}

                    <Divider className="my-4.5" />

                    <PanelHead className="mb-2.5" title={`Sus ${num(totals.points)} puntos de predicción`} />
                    <StackedPointsBar
                        label={<span>Origen</span>}
                        parts={origins}
                        total={num(totals.points)}
                    />
                    <Legend className="mt-2.5">
                        {origins.map(o => <LegendItem key={o.key} color={o.color}>{o.name} · {o.value}</LegendItem>)}
                    </Legend>
                    {breakdown.manual !== 0 && (
                        <Note>
                            Además, <b>{signed(breakdown.manual, 0)} pts</b> añadidos a mano al cerrar las
                            ligas —los de dónde quedó su equipo favorito— que no salen de ninguna
                            predicción y por eso van fuera de la barra.
                        </Note>
                    )}
                </Panel>

                <div className="grid min-w-0 content-start gap-4">
                    {(teams.best || teams.worst) && (
                        <Panel>
                            <PanelHead title="Equipos" caption="Acierto parcial cuando ese equipo juega · mínimo 4 partidos" />
                            <div className="flex flex-col gap-2.5">
                                {teams.best && (
                                    <Moment
                                        mark={chart.series[3]}
                                        text={chart.text[3]}
                                        kind="Se le da bien"
                                        main={`${teams.best.name} · ${teams.best.correct} de ${teams.best.appearances}`}
                                        foot={`${pct(teams.best.accuracy)} de acierto parcial`}
                                    />
                                )}
                                {teams.worst && (
                                    <Moment
                                        mark={chart.series[4]}
                                        text={chart.text[4]}
                                        kind="Su bestia negra"
                                        main={`${teams.worst.name} · ${teams.worst.correct} de ${teams.worst.appearances}`}
                                        foot={`${pct(teams.worst.accuracy)} de acierto parcial`}
                                    />
                                )}
                            </div>
                        </Panel>
                    )}

                    {weeks.length > 0 && (
                        <Panel>
                            <PanelHead title="Aciertos semana a semana" caption="Ganador y marcador, por competición y jornada" />
                            <Heatmap rows={weeks} metric="exactScores" metricName="aciertos" />
                        </Panel>
                    )}
                </div>
            </div>
        </>
    );
}

// ═══════════════════════════════════════════════════════════════════════════
//  Comparar
// ═══════════════════════════════════════════════════════════════════════════

function TabComparar({ detail, detailFailed, players, aId, bId, scope, allIds, themeName, getAvatarSrc, onPick, onScope }) {
    const pickers = (which, value) => (
        <Select
            aria-label={which === 'a' ? 'Primer jugador' : 'Segundo jugador'}
            className="w-44 max-w-full"
            value={value || null}
            onChange={(v) => onPick(which, v)}
            options={conHuerfana(
                players.map(p => ({ value: p.user.id, label: p.user.username })),
                value
            )}
        />
    );

    // Los dos huecos con su «VS»; con datos, cada uno lleva además quién es.
    const versus = (left, right) => (
        <div className="mb-4.5 grid items-center gap-3.5 min-[901px]:grid-cols-[1fr_auto_1fr]">
            <div className="flex min-w-0 flex-wrap items-center gap-3">{left}</div>
            <span className="pg-title text-lg text-primary-ink">VS</span>
            <div className="flex min-w-0 flex-wrap items-center gap-3 min-[901px]:flex-row-reverse min-[901px]:text-right">{right}</div>
        </div>
    );
    const who = (p) => (
        <>
            <Face user={p.user} getAvatarSrc={getAvatarSrc} size={48} />
            <div className="min-w-0">
                <div className="text-base font-extrabold text-ink">{p.user.username}</div>
                <Cap>{p.rank}.º · {num(p.pointsOfficial)} pts</Cap>
            </div>
        </>
    );

    if (aId === bId) {
        return (
            <Panel>
                {versus(pickers('a', aId), pickers('b', bId))}
                <p className="m-0 py-6 text-center text-sm text-ink-soft">Elige dos jugadores distintos.</p>
            </Panel>
        );
    }

    if (detailFailed) {
        return (
            <Panel>
                {versus(pickers('a', aId), pickers('b', bId))}
                <EmptyState
                    title="Uno de los dos no tiene datos en este ámbito"
                    detail={scope && scope.type === 'league'
                        ? 'Alguno no votó en esta competición. En la Pachanga entera es probable que coincidáis.'
                        : 'Alguno no votó en esta temporada. Prueba con otra o con otro jugador.'}
                    actionLabel={scope && scope.type === 'league' ? 'Ver la Pachanga entera' : undefined}
                    onAction={scope && scope.type === 'league' ? onScope : undefined}
                />
            </Panel>
        );
    }

    if (!detail || detail.kind !== 'comparar') {
        return <Panel><Skeleton lines={6} /></Panel>;
    }

    const { a, b, headToHead, byLeague, divergent, questionsHeadToHead: qh } = detail;
    const pair = distinctColorsFor([a.user.id, b.user.id], allIds, themeName);
    const ca = pair[a.user.id];
    const cb = pair[b.user.id];

    const metrics = [
        { label: 'Acierto', a: a.accuracy, b: b.accuracy, format: pct },
        { label: 'Parcial', a: a.partialAccuracy, b: b.partialAccuracy, format: pct },
        { label: 'Pts / pred', a: a.pointsPerPrediction, b: b.pointsPerPrediction, format: (v) => dec(v) },
        { label: 'Mejor pleno', a: a.bestRun, b: b.bestRun, format: num },
        { label: 'Plenos', a: a.plenos, b: b.plenos, format: num },
        { label: 'Bonus favorito', a: a.pointsFavorite, b: b.pointsFavorite, format: num },
        { label: 'Particip.', a: a.participation, b: b.participation, format: pct },
        // Las preguntas, como filas propias: nunca dentro del «Acierto» de arriba.
        ...(a.questionAccuracy != null && b.questionAccuracy != null
            ? [{ label: 'Acierto preg.', a: a.questionAccuracy, b: b.questionAccuracy, format: pct }]
            : []),
        ...(qh && qh.together > 0
            ? [{ label: `Preg. comunes (${qh.together})`, a: qh.aCorrect, b: qh.bCorrect, format: num }]
            : []),
    ];

    return (
        <>
            <Panel>
                {versus(<>{who(a)}{pickers('a', aId)}</>, <>{who(b)}{pickers('b', bId)}</>)}
                <KpiGrid tres>
                    <KpiTile label="Partidos en común" value={num(headToHead.together)}
                             foot="ambos enviasteis predicción" />
                    <KpiTile hero label="Duelo directo" value={`${headToHead.aBetter} – ${headToHead.bBetter}`}
                             foot={`${headToHead.draws} empates`} />
                    <KpiTile label="Coincidencia de voto" value={pct(headToHead.agreement)}
                             foot={`${headToHead.sameVote} de ${headToHead.together}`} />
                </KpiGrid>
            </Panel>

            <div className={TWO}>
                <Panel>
                    <PanelHead title="Métrica a métrica" caption="▲ marca quién gana cada una · los números llevan la magnitud" />
                    {metrics.map(m => (
                        <CompareRow key={m.label} label={m.label} a={m.a} b={m.b}
                                    colorA={ca.mark} colorB={cb.mark} format={m.format} />
                    ))}

                    {byLeague.length > 0 && (
                        <>
                            <Divider className="my-4.5" />
                            <PanelHead className="mb-2.5" title="Competición a competición" />
                            {byLeague.map(l => (
                                <CompareRow key={l.leagueId} label={l.name.slice(0, 14)} a={l.a} b={l.b}
                                            colorA={ca.mark} colorB={cb.mark} format={num} />
                            ))}
                        </>
                    )}
                </Panel>

                <Panel>
                    <PanelHead title="Los partidos que os separaron" caption="Votasteis distinto · mayor diferencia de puntos" />
                    {headToHead.together === 0 ? (
                        <EmptyState
                            title="No coincidisteis en ningún partido"
                            detail="No hay ni un partido que hayáis votado los dos, así que no hay duelo que contar."
                        />
                    ) : divergent.length === 0 ? (
                        <EmptyState
                            title="Votasteis igual en todo"
                            detail={`En los ${headToHead.together} partidos que compartisteis pusisteis el mismo ganador siempre. O pensáis parecido, o os copiáis.`}
                        />
                    ) : (
                        <Table
                            size="sm"
                            caption="Partidos en los que votasteis distinto"
                            rowKey="matchId"
                            data={divergent}
                            columns={[
                                {
                                    key: 'match', title: 'Partido', className: 'font-bold',
                                    render: (_, d) => `${d.teams.length ? d.teams.join(' vs ') : `Partido ${d.matchId}`}${d.result ? ` ${d.result}` : ''}`,
                                },
                                { key: 'league', title: 'Liga', className: 'text-ink-soft', render: (_, d) => d.league.slice(0, 16) },
                                { key: 'a', title: a.user.username, dataIndex: 'aPoints', align: 'right' },
                                { key: 'b', title: b.user.username, dataIndex: 'bPoints', align: 'right' },
                                {
                                    key: 'diff', title: 'Dif.', align: 'right',
                                    render: (_, d) => (
                                        <span className="font-extrabold text-(color:--c)" style={{ '--c': d.diff > 0 ? ca.text : cb.text }}>
                                            {d.diff > 0 ? `+${d.diff}` : d.diff}
                                        </span>
                                    ),
                                },
                            ]}
                        />
                    )}
                </Panel>
            </div>
        </>
    );
}
