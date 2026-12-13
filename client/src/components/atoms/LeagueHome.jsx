import React, { useEffect, useState } from 'react';
import CardInfo from './CardInfo';
import YearFilter from './YearFilter';
import { API } from '../../services/api';
import { Card, Empty, Skeleton, StickerTitle, Tooltip, cx } from '../ui';
import ModalInfo from './ModalInfo';
import { useNavigate } from 'react-router-dom';
import { showAlert } from './AlertInfo';

/**
 * Component for exploring available leagues and joining them.
 * 
 * @returns {React.ReactElement} The LeagueHome component.
 */
const LeagueHome = () => {
    const [leagues, setLeagues] = useState([]);
    const [openModal, setOpenModal] = useState(false);
    const [teams, setTeams] = useState([]);
    const [selectedTeam, setSelectedTeam] = useState(null);
    const [selectedLeague, setSelectedLeague] = useState(null);
    const [user, setUser] = useState(null);
    const [joinedLeagues, setJoinedLeagues] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    // Mientras se envía la unión: bloquea el OK para que dos clics no unan dos veces.
    const [joining, setJoining] = useState(false);
    const nav = useNavigate();

    /**
     * Loads initial data for leagues and user participation.
     */
    useEffect(() => {
        const fetchInitialData = async () => {
            try {
                setLoading(true);
                const currentUser = await API.getUserByToken();
                setUser(currentUser);

                const [participations, allLeagues] = await Promise.all([
                    API.get('/leagueParticipations/get/'),
                    API.get('/leagues/get')
                ]);

                setJoinedLeagues(participations);
                setLeagues(allLeagues);
            } catch (error) {
                console.error("Error loading leagues:", error);
                //showAlert('error', "No se pudieron cargar las ligas");
            } finally {
                setLoading(false);
            }
        };

        fetchInitialData();
    }, []);

    /**
     * Handles the logic for a user wanting to join a league.
     * @param {Object} league - The league object to join.
     */
    const handleJoinLeague = async (league) => {
        try {
            const res = await API.get(`/leagues/getTeams/${league.id}`);
            const teamPromises = res.Teams.map(team => API.get(`/teams/get/${team.value}`));
            const resTeams = await Promise.all(teamPromises);

            setTeams(resTeams);
            setSelectedLeague(league);
            // El favorito elegido para otra liga no vale aquí: si quedaba marcado, se
            // podía enviar un equipo que esta liga ni tiene.
            setSelectedTeam(null);
            setOpenModal(true);
        } catch (e) {
            console.error(e);
            showAlert('error', "Error al cargar los equipos de la liga");
        }
    };

    /**
     * Finalizes the league joining process.
     */
    const handleSuccess = async () => {
        if (joining) return;
        if (!selectedTeam) {
            showAlert('error', "Debes seleccionar un equipo favorito");
            return;
        }

        setJoining(true);
        try {
            await Promise.all([
                API.post('/favoriteTeams/set', {
                    user_id: user.id,
                    team_id: selectedTeam,
                    league_id: selectedLeague.id
                }),
                API.post('/leagueParticipations/join', {
                    user_id: user.id,
                    league_id: selectedLeague.id,
                })
            ]);

            showAlert('success', "¡Bienvenido a la liga!");
            setOpenModal(false);
            nav(`/`, { state: { leagueId: selectedLeague.id } });
        } catch (error) {
            console.error("Error joining league:", error);
            showAlert('error', "Hubo un problema al unirte a la liga");
        } finally {
            setJoining(false);
        }
    };

    const filteredLeagues = selectedYear
        ? leagues.filter(l => new Date(l.start_date).getFullYear() === selectedYear).sort((a, b) => new Date(b.start_date) - new Date(a.start_date))
        : leagues.sort((a, b) => new Date(b.start_date) - new Date(a.start_date));

    const handleYearChange = (year) => {
        setSelectedYear(year);
    };

    const GRID = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';

    return (
        <div className="flex flex-col gap-6">
            <StickerTitle as="h1" size="lg" className="self-start">Explorar Ligas</StickerTitle>

            {!loading && leagues.length > 0 && (
                <YearFilter
                    leagues={leagues}
                    selectedYear={selectedYear}
                    onYearChange={handleYearChange}
                />
            )}

            {loading ? (
                <div className={GRID}>
                    {[1, 2, 3].map(i => <Card key={i}><Skeleton avatar lines={3} /></Card>)}
                </div>
            ) : filteredLeagues.length > 0 ? (
                <div className={GRID}>
                    {filteredLeagues.map((league) => {
                        const isJoined = joinedLeagues.some(p => p.league_id === league.id);
                        return (
                            <CardInfo
                                key={league.id}
                                title={league.name}
                                image={league.logo_url}
                                status={league.status || 'scheduled'}
                                date={{
                                    dates: [league.start_date, league.end_date]
                                }}
                                onAction={() => isJoined ? nav(`/leagues/${league.id}`) : handleJoinLeague(league)}
                                actionText={isJoined ? "Ver Liga" : "Unirse ahora"}
                            />
                        );
                    })}
                </div>
            ) : (
                <Empty description="No hay ligas disponibles en este momento." />
            )}

            <ModalInfo
                open={openModal}
                okText="Unirse ahora"
                cancelText="Cancelar"
                title="Selecciona tu equipo favorito"
                description={
                    <div>
                        <p className="mb-4 mt-0 text-sm text-ink-soft">
                            Para unirte a <strong className="text-ink">{selectedLeague?.name}</strong>, elige el equipo al que apoyarás.
                        </p>
                        <div className="grid grid-cols-3 justify-items-center gap-3 sm:grid-cols-4 md:grid-cols-6">
                            {teams.map((team) => {
                                const picked = selectedTeam === team.id;
                                return (
                                    <Tooltip key={team.id} title={team.name}>
                                        <button
                                            type="button"
                                            aria-label={team.name}
                                            aria-pressed={picked}
                                            onClick={() => setSelectedTeam(picked ? null : team.id)}
                                            className={cx(
                                                'pg-focus grid size-21 cursor-pointer place-items-center rounded-[12px] border-2 p-2 transition-colors motion-reduce:transition-none',
                                                picked
                                                    ? 'border-transparent bg-accent shadow-key-accent'
                                                    : 'border-transparent bg-raised hover:border-line',
                                            )}
                                        >
                                            <img src={team.logo_url} alt="" className="pg-crest size-15 object-contain" />
                                        </button>
                                    </Tooltip>
                                );
                            })}
                        </div>
                    </div>
                }
                onSuccess={handleSuccess}
                onClose={() => setOpenModal(false)}
                confirmLoading={joining}
            />
        </div>
    );
};

export default LeagueHome;
