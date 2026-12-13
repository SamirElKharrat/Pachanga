import React, { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Crown, Trophy, User, Users } from 'lucide-react';
import { Avatar, Button, Card, Empty, Skeleton, Tag, Title, cx } from '../ui';
import { useNavigate } from 'react-router-dom';
import { API } from '../../services/api';
import { useTheme as useAppTheme } from '../../context/ThemeContext';
import StatsSummaryCard from './StatsSummaryCard';

/** Fondo del puesto en la tabla: los tres primeros, con su metal. */
const RANK = { 1: 'bg-rank-1 text-on-rank', 2: 'bg-rank-2 text-on-rank', 3: 'bg-rank-3 text-on-rank' };

/** Dato suelto de la cabecera: icono y texto. */
const Fact = ({ icon, children }) => (
    <span className="inline-flex items-center gap-2">
        <span aria-hidden="true" className="inline-flex text-primary-ink">{icon}</span>
        {children}
    </span>
);

/** Título de tarjeta con su icono. */
const Heading = ({ icon, children }) => (
    <span className="flex items-center gap-2">
        <span aria-hidden="true" className="inline-flex text-primary-ink">{icon}</span>
        {children}
    </span>
);

/**
 * Component for viewing detailed information about a specific league,
 * including final classification (if finished) and modern team grid.
 * 
 * @param {Object} props - Component props.
 * @param {string|number} props.leagueId - The ID of the league to display.
 */
const LeagueInfo = ({ leagueId }) => {
    const [league, setLeague] = useState(null);
    const [teams, setTeams] = useState([]);
    const [participants, setParticipants] = useState([]);
    const [loading, setLoading] = useState(true);
    const nav = useNavigate();
    const { getAvatarSrc } = useAppTheme();

    useEffect(() => {
        const fetchLeagueData = async () => {
            try {
                setLoading(true);
                const [leagueRes, participantsRes] = await Promise.all([
                    API.get(`/leagues/get/${leagueId}`),
                    API.get(`/leagueParticipations/get/participants/${leagueId}`).catch(() => [])
                ]);

                setLeague(leagueRes);
                setTeams(leagueRes?.Teams || []);
                setParticipants(participantsRes || []);
            } catch (error) {
                console.error("Error loading league details:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchLeagueData();
    }, [leagueId]);

    if (loading && !league) {
        return <Card><Skeleton avatar lines={12} /></Card>;
    }

    if (!league) {
        return (
            <Empty
                description="Liga no encontrada."
                action={<Button variant="primary" onClick={() => nav('/leagues')}>Volver a Ligas</Button>}
            />
        );
    }

    const isFinished = league.status === 'finished';
    const isLive = league.status === 'live';
    const champion = isFinished && participants.length > 0 ? participants[0] : null;

    return (
        <div className="flex flex-col gap-5">
            {/* ─── Back Button ─── */}
            <Button variant="ghost" className="self-start" icon={<ArrowLeft size={18} />} onClick={() => nav('/leagues')}>
                Volver al listado de Ligas
            </Button>

            {/* ─── Hero Header ─── */}
            <Card bodyClassName="flex flex-col items-center gap-6 sm:flex-row">
                {league.logo_url && (
                    <img
                        src={league.logo_url}
                        alt=""
                        className="pg-logo size-32 shrink-0 object-contain"
                    />
                )}
                <div className="w-full min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                        <Title level={1} className="min-w-0 break-words">{league.name}</Title>
                        <Tag tone={isFinished ? 'warning' : isLive ? 'success' : undefined} dot={isLive}>
                            {isFinished ? 'Finalizada' : isLive ? 'En curso' : 'Programada'}
                        </Tag>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] tabular-nums text-ink-soft">
                        <Fact icon={<CalendarDays size={16} />}>
                            {new Date(league.start_date).toLocaleDateString()} — {new Date(league.end_date).toLocaleDateString()}
                        </Fact>
                        <Fact icon={<Users size={16} />}>{teams.length} Equipos</Fact>
                        <Fact icon={<User size={16} />}>{participants.length} Jugadores</Fact>
                    </div>
                </div>
            </Card>

            {/* ─── Champion Banner (if Finished) ─── */}
            {champion && champion.User && (
                <Card bodyClassName="flex items-center justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-5">
                        <span className="relative inline-flex shrink-0">
                            <Avatar
                                src={getAvatarSrc(champion.User.logo_url)}
                                size={68}
                                aria-hidden="true"
                                className="border-[3px] border-rank-1"
                            />
                            <span className="absolute -right-2 -top-2.5 grid size-7 rotate-12 place-items-center rounded-full border-2 border-edge bg-rank-1 text-on-rank">
                                <Crown size={15} aria-label="Campeón" />
                            </span>
                        </span>
                        <Title level={2} className="min-w-0 break-words">{champion.User.username}</Title>
                    </div>
                    <div className="pg-title shrink-0 rotate-2 rounded-[12px] border-2 border-edge bg-accent px-4 py-2 text-2xl tabular-nums text-on-accent shadow-hard-sm-alt">
                        {champion.points}
                    </div>
                </Card>
            )}

            {/* ─── Classification & Teams Row ─── */}
            <div className="grid items-start gap-5 lg:grid-cols-2">
                <Card
                    padding="none"
                    title={<Heading icon={<Trophy size={18} />}>{isFinished ? 'Clasificación Final' : 'Clasificación Actual'}</Heading>}
                >
                    {participants.length > 0 ? (
                        <ol className="m-0 list-none p-0">
                            {participants.map((item, idx) => {
                                const rank = item.rank || (idx + 1);
                                return (
                                    <li
                                        key={item.id || item.user_id}
                                        className={cx(
                                            'flex items-center gap-3 border-0 border-b border-solid border-line px-4 py-2.5 last:border-b-0 sm:px-5',
                                            rank === 1 && 'bg-rank-1/10',
                                        )}
                                    >
                                        <span className={cx('grid size-7 shrink-0 place-items-center rounded-[6px] text-xs font-extrabold tabular-nums', RANK[rank] || 'bg-raised text-ink')}>
                                            {rank}
                                        </span>
                                        <Avatar src={getAvatarSrc(item.User?.logo_url)} size={34} aria-hidden="true" />
                                        <span className="min-w-0 flex-1 truncate font-semibold text-ink">
                                            {item.User?.username || 'Usuario'}
                                        </span>
                                        <span className="shrink-0 rounded-chip bg-tag px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-tag-ink">
                                            {item.points} pts
                                        </span>
                                    </li>
                                );
                            })}
                        </ol>
                    ) : (
                        <Empty description="No hay participantes registrados en esta liga." />
                    )}
                </Card>

                <Card title={<Heading icon={<Users size={18} />}>Equipos Participantes ({teams.length})</Heading>}>
                    {teams.length > 0 ? (
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-3">
                            {teams.map(team => (
                                <a
                                    key={team.id}
                                    href={`https://lol.fandom.com/wiki/${encodeURIComponent(team.name)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={`Ver ${team.name} en Leaguepedia`}
                                    className="pg-focus flex flex-col items-center gap-2 rounded-[12px] border-2 border-line p-3 text-center text-ink no-underline transition-colors hover:border-edge hover:bg-raised hover:no-underline motion-reduce:transition-none"
                                >
                                    {team.logo_url ? (
                                        <img src={team.logo_url} alt="" className="pg-crest size-12 object-contain" />
                                    ) : (
                                        <span className="grid size-12 place-items-center text-ink-soft">
                                            <Users size={28} aria-hidden="true" />
                                        </span>
                                    )}
                                    <span className="text-xs font-semibold leading-tight">{team.name}</span>
                                </a>
                            ))}
                        </div>
                    ) : (
                        <Empty description="No hay equipos registrados en esta liga." />
                    )}
                </Card>
            </div>

            {/* ─── League Statistics ─── */}
            <StatsSummaryCard
                variant="league"
                leagueId={leagueId}
                leagueName={league.name}
                onSeeMore={() => nav(`/estadisticas?liga=${leagueId}`)}
            />
        </div>
    );
};

export default LeagueInfo;
