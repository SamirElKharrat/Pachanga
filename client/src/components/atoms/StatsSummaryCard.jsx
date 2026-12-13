import React, { useEffect, useState } from 'react';
import { ArrowRight, ChartColumn } from 'lucide-react';
import { Button, Card, Empty, Skeleton } from '../ui';
import { API } from '../../services/api';
import { useTheme as useAppTheme } from '../../context/ThemeContext';
import { paletteFor, distinctColorsFor } from '../../styles/theme';
import KpiTile from './stats/KpiTile';
import BulletBar from './stats/BulletBar';
import LineChart from './stats/LineChart';
import MomentCard from './stats/MomentCard';
import { Cap, Face, KpiGrid, LeaderRow, Legend, LegendItem, Note, Panel, PanelHead } from './stats/parts';

/** Con menos partidos que esto, una media no es una media. */
const MIN_MATCHES = 5;

const num = (n) => (n == null ? '—' : n.toLocaleString('es-ES'));
const pct = (n) => (n == null ? '—' : (n * 100).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const dec = (n, d = 1) => (n == null ? '—' : n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }));

/**
 * El módulo compacto de estadísticas. Rellena los dos huecos que había:
 * el de la clasificación de la Pachanga y el de la ficha de una liga.
 *
 * Mismo esqueleto en los dos casos —cifras arriba, dos paneles debajo— para que se
 * lean igual, pero el contenido cambia de naturaleza: en la Pachanga interesa quién
 * acumula, y dentro de una liga interesa qué pasó.
 *
 * @param {Object} props
 * @param {'pachanga'|'league'} props.variant
 * @param {number} [props.year]     - Temporada, en la variante pachanga.
 * @param {number} [props.leagueId] - Liga, en la variante league.
 * @param {string} [props.leagueName]
 * @param {Function} [props.onSeeMore] - Si falta, el botón queda deshabilitado.
 */
function StatsSummaryCard({ variant, year, leagueId, leagueName, onSeeMore }) {
    const { resolvedTheme, getAvatarSrc } = useAppTheme();
    const chart = paletteFor(resolvedTheme);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            try {
                setLoading(true);
                setFailed(false);

                const scope = variant === 'league'
                    ? `leagueId=${leagueId}`
                    : `scope=pachanga&year=${year || new Date().getFullYear()}`;

                const [overview, players, moments] = await Promise.all([
                    API.get(`/stats/overview?${scope}`),
                    API.get(`/stats/players?${scope}`),
                    variant === 'league' ? API.get(`/stats/moments?leagueId=${leagueId}`) : Promise.resolve(null)
                ]);

                if (!cancelled) setData({ overview, players: players.players || [], moments: moments ? moments.moments : [] });
            } catch (error) {
                console.error('Error cargando estadísticas:', error);
                if (!cancelled) setFailed(true);
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        if (variant === 'league' ? leagueId : true) load();
        return () => { cancelled = true; };
    }, [variant, year, leagueId]);

    if (loading) {
        return <Card><Skeleton lines={6} /></Card>;
    }

    if (failed || !data || !data.overview || !data.overview.totals) {
        return (
            <Card>
                <Empty
                    compact
                    icon={<ChartColumn size={28} />}
                    description={failed
                        ? 'No se pudieron cargar las estadísticas.'
                        : 'Todavía no hay partidos resueltos aquí.'}
                />
            </Card>
        );
    }

    const { totals, leaders, progression, scope, reliable } = data.overview;
    const allIds = data.players.map(p => p.user.id);

    // Marco común: título con su coletilla y, a la derecha, el salto a la vista completa.
    const frame = (title, sub, children, action = true) => (
        <Card
            title={(
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <ChartColumn size={18} aria-hidden="true" className="shrink-0 text-primary-ink" />
                    {title}
                </span>
            )}
            extra={action && (
                <Button
                    size="sm"
                    onClick={onSeeMore}
                    disabled={!onSeeMore}
                    title={onSeeMore ? undefined : 'Disponible en la próxima entrega'}
                    aria-label={variant === 'league' ? 'Ver más estadísticas de la liga' : 'Ver todas las estadísticas'}
                    iconRight={<ArrowRight size={14} />}
                >
                    {variant === 'league' ? 'Ver más' : (
                        <>
                            <span className="sm:hidden">Ver todas</span>
                            <span className="hidden sm:inline">Ver todas las estadísticas</span>
                        </>
                    )}
                </Button>
            )}
        >
            <Cap className="mb-4">{sub}</Cap>
            {children}
        </Card>
    );

    // Sin partidos suficientes las medias engañan: se enseña participación y se dice.
    if (!reliable) {
        return frame(
            variant === 'league' ? `Estadísticas · ${leagueName || scope.leagues[0]?.name || ''}` : 'Estadísticas de la Pachanga',
            `${totals.matches} ${totals.matches === 1 ? 'partido resuelto' : 'partidos resueltos'}`,
            <>
                <KpiGrid dos>
                    <KpiTile hero label="Predicciones" value={num(totals.predictions)}
                             foot={`de ${num(totals.possible)} posibles`} />
                    <KpiTile label="Participación" value={pct(totals.participation)} unit="%"
                             foot={`${totals.players} jugadores`} />
                </KpiGrid>
                <Note>
                    Con menos de {MIN_MATCHES} partidos resueltos no se enseñan medias:
                    con dos partidos, un 100 % de acierto no significa nada.
                </Note>
            </>,
            false,
        );
    }

    // ── Variante Pachanga ────────────────────────────────────────────────────
    if (variant === 'pachanga') {
        // Distancia a la media, no acumulado en bruto: con totales tan pegados
        // (339, 337, 328) las tres lineas acumuladas se solapan en una sola banda.
        // Restando la media se separan y ademas se lee de un vistazo quien va por
        // encima y quien por debajo.
        const shown = (progression.series || []).slice(0, 3);
        const palette = distinctColorsFor(shown.map(s => s.user.id), allIds, resolvedTheme);
        const top = shown.map(s => {
            const c = palette[s.user.id];
            return {
                name: s.user.username,
                values: s.cumulative.map((v, i) => Math.round(v - (progression.average[i] ?? 0))),
                mark: c.mark,
                text: c.text
            };
        });

        const best = leaders.find(l => l.metric === 'bestRun');

        return frame(
            'Estadísticas de la Pachanga',
            `Temporada ${scope.year} · ${scope.leagues.length} competiciones puntuables`,
            <>
                <KpiGrid>
                    <KpiTile hero label="Predicciones" value={num(totals.predictions)}
                             foot={<>de {num(totals.possible)} posibles · <b>{pct(totals.participation)} %</b></>} />
                    <KpiTile label="Acierto" value={pct(totals.accuracy)} unit="%"
                             foot={`${num(totals.exactScores)} de ${num(totals.possible)} posibles`} />
                    <KpiTile label="Acierto parcial" value={pct(totals.partialAccuracy)} unit="%"
                             foot={`solo el ganador · ${num(totals.wins)} de ${num(totals.possible)}`} />
                    <KpiTile label="Mejor pleno" value={best ? best.value : '—'}
                             foot={best ? (
                                 <span className="inline-flex items-center gap-1.5">
                                     <Face user={best.user} getAvatarSrc={getAvatarSrc} size={20} />{best.user.username}
                                 </span>
                             ) : null} />
                </KpiGrid>

                <div className="mt-4 grid gap-4 min-[901px]:grid-cols-[1.55fr_1fr]">
                    <Panel nested>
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
                            baselineLabel="media"
                            ariaLabel={
                                `Puntos por encima o por debajo de la media de los ${totals.players}, ` +
                                `tras cada ${progression.axis === 'week' ? 'jornada' : 'competición'}. ` +
                                top.map(s => {
                                    const v = s.values[s.values.length - 1];
                                    return `${s.name} termina ${v >= 0 ? v + ' por encima' : Math.abs(v) + ' por debajo'}`;
                                }).join('; ') + '.'
                            }
                        />
                    </Panel>

                    <Panel nested>
                        <PanelHead title="Líderes por métrica" />
                        <div className="flex flex-col gap-2">
                            {leaders.slice(0, 4).map((l, i) => (
                                <LeaderRow
                                    key={l.metric}
                                    user={l.user}
                                    label={l.label}
                                    top={i === 0}
                                    getAvatarSrc={getAvatarSrc}
                                    value={l.format === 'pct' || (!l.format && l.value < 1 && l.value > 0) ? `${pct(l.value)} %` : num(l.value)}
                                />
                            ))}
                        </div>
                        <Note>
                            Se ordena por la métrica, no por el ranking general: un jugador puede
                            liderar aquí y ser cuarto en la tabla.
                        </Note>
                    </Panel>
                </div>
            </>,
        );
    }

    // ── Variante Liga ────────────────────────────────────────────────────────
    const byAccuracy = [...data.players].sort((a, b) => b.accuracy - a.accuracy);
    const momentMark = { divided: 2, upset: 4, unanimous: 3, bestRun: 1, lonelyQuestion: 0, hardestQuestion: 4 };

    return frame(
        `Estadísticas · ${leagueName || scope.leagues[0]?.name}`,
        `${totals.matches} partidos resueltos · ${totals.players} participantes`,
        <>
            <KpiGrid>
                <KpiTile hero label="Acierto medio de la liga" value={pct(totals.accuracy)} unit="%"
                         foot={`ganador y marcador · ${num(totals.exactScores)} de ${num(totals.possible)}`} />
                <KpiTile label="Acierto parcial" value={pct(totals.partialAccuracy)} unit="%"
                         foot={`solo el ganador · ${num(totals.wins)} de ${num(totals.possible)}`} />
                <KpiTile label="Puntos medios" value={dec(totals.pointsAverage)}
                         foot={byAccuracy.length ? `líder ${data.players[0].user.username} con ${num(data.players[0].pointsOfficial)}` : null} />
                <KpiTile label="Participación" value={pct(totals.participation)} unit="%"
                         foot={`${num(totals.predictions)} predicciones de ${num(totals.possible)} posibles`} />
            </KpiGrid>

            <div className="mt-4 grid gap-4 min-[901px]:grid-cols-[1fr_1.25fr]">
                <Panel nested>
                    <PanelHead
                        title="Acierto en la liga"
                        caption={`Los ${byAccuracy.length} participantes · ganador y marcador, sobre todos los partidos y no solo los votados`}
                    />
                    {byAccuracy.map(p => (
                        <BulletBar
                            key={p.user.id}
                            label={<><Face user={p.user} getAvatarSrc={getAvatarSrc} size={22} /><span className="truncate">{p.user.username}</span></>}
                            value={p.accuracy}
                            max={1}
                            marker={totals.accuracy}
                            display={`${pct(p.accuracy)} %`}
                            title={`${p.user.username} — ${pct(p.accuracy)} %`}
                        />
                    ))}
                    <Legend className="mt-3.5">
                        <LegendItem muted shape="tick" color="var(--pg-ink)">Media de la liga ({pct(totals.accuracy)} %)</LegendItem>
                    </Legend>
                </Panel>

                <Panel nested>
                    <PanelHead title="Momentos de la liga" />
                    {data.moments.length === 0 ? (
                        <Empty compact description="Todavía no hay momentos que contar." />
                    ) : (
                        <div className="flex flex-col gap-3">
                            {data.moments.map(m => {
                                const i = momentMark[m.kind] ?? 0;
                                return (
                                    <MomentCard
                                        key={m.kind + (m.questionId || m.matchId || '')}
                                        kind={m.kind}
                                        moment={m}
                                        mark={chart.series[i]}
                                        text={chart.text[i]}
                                    />
                                );
                            })}
                        </div>
                    )}
                    <Note>
                        Se recalculan al cerrar cada jornada. Si una semana no da ninguno, la tarjeta
                        se salta el hueco en vez de inventarse un dato.
                    </Note>
                </Panel>
            </div>
        </>,
    );
}

export default StatsSummaryCard;
