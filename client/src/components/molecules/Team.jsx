import React, { useEffect, useState } from 'react';
import { API } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import { Button, Card, Divider, Empty, Skeleton, SkeletonBlock, StickerTitle, Title } from '../ui';
import YearFilter from '../atoms/YearFilter';
import SegmentedControl from '../atoms/SegmentedControl';

/**
 * Team component for viewing available teams within a selected league. a
 * 
 * @returns {React.ReactElement} The Team page component.
 */
export default function Team() {
    const [teams, setTeams] = useState([]);
    const [leagues, setLeagues] = useState([]);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [selectedLeague, setSelectedLeague] = useState(null);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();

    /**
     * Fetches leagues and teams data.
     */
    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                const response = await API.get('/leagueParticipations/get/');
                const leaguePromises = response.map(participation =>
                    API.get('/leagues/get/' + participation.league_id)
                );
                const leagueArray = await Promise.all(leaguePromises);
                const sortedLeagues = leagueArray.sort((a, b) => b.id - a.id);
                setLeagues(sortedLeagues);

                if (sortedLeagues.length > 0) {
                    const leagueId = selectedLeague || sortedLeagues[0].id;
                    if (!selectedLeague) setSelectedLeague(leagueId);

                    const currentLeague = leagueArray.find(l => l.id == leagueId);
                    if (currentLeague) {
                        setTeams(currentLeague.Teams || []);
                    }
                }
            } catch (error) {
                console.error('Error fetching team data:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [selectedLeague]);

    const filteredLeagues = selectedYear
        ? leagues.filter(l => new Date(l.start_date).getFullYear() === selectedYear)
        : leagues;

    // Auto-select first league when year changes and current selection is outside filtered set
    useEffect(() => {
        if (filteredLeagues.length > 0 && selectedLeague && !filteredLeagues.find(l => l.id === selectedLeague)) {
            setSelectedLeague(filteredLeagues[0].id);
        }
    }, [filteredLeagues]);

    const handleYearChange = (year) => {
        setSelectedYear(year);
    };

    if (!loading && leagues.length === 0) {
        return (
            <div className="grid min-h-[60vh] place-items-center">
                <Empty
                    description={
                        <>
                            <span className="pg-title block text-xl text-ink">No estás en ninguna liga</span>
                            <span className="mt-2 block">Únete a una liga para ver los equipos participantes.</span>
                        </>
                    }
                    action={<Button variant="primary" size="lg" onClick={() => navigate('/leagues/')}>Buscar Ligas</Button>}
                />
            </div>
        );
    }

    const GRID = 'grid gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4';

    return (
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-5 px-3 pb-12 pt-4 sm:px-5">
            <StickerTitle as="h1" size="lg" className="self-start">Equipos de la Liga</StickerTitle>

            <YearFilter
                leagues={leagues}
                selectedYear={selectedYear}
                onYearChange={handleYearChange}
            />
            <Card>
                <span className="mb-2.5 block text-xs font-bold text-ink-soft">Liga Seleccionada</span>
                {loading && leagues.length === 0 ? <SkeletonBlock className="h-10 w-40" /> : (
                    <SegmentedControl
                        aria-label="Liga Seleccionada"
                        options={filteredLeagues.map(l => ({ value: l.id, label: l.name }))}
                        value={selectedLeague}
                        onChange={setSelectedLeague}
                        disabled={loading && leagues.length === 0}
                    />
                )}
            </Card>

            <Divider />

            {loading ? (
                <div className={GRID}>
                    {[1, 2, 3, 4].map(i => <Card key={i}><Skeleton avatar lines={1} /></Card>)}
                </div>
            ) : teams.length > 0 ? (
                <div className={GRID}>
                    {teams.map((team) => (
                        <Card key={team.id} as="article" hover padding="none" bodyClassName="flex flex-col items-center gap-3 pb-4 text-center">
                            <div className="grid h-40 w-full place-items-center rounded-t-[12px] bg-raised p-4">
                                <img
                                    src={team.logo_url}
                                    alt=""
                                    className="max-h-30 max-w-30 object-contain pg-crest"
                                />
                            </div>
                            <Title level={4} as="h2" className="px-4">{team.name}</Title>
                            <Button
                                variant="ghost"
                                icon={<Users size={16} />}
                                onClick={() => window.open("https://lol.fandom.com/wiki/" + team.name)}
                            >
                                Ver detalles
                            </Button>
                        </Card>
                    ))}
                </div>
            ) : (
                <Empty description="No se encontraron equipos para esta liga." />
            )}
        </div>
    );
}
