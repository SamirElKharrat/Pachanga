import React, { useEffect, useState } from 'react';
import { API } from '../../services/api';
import { useLocation, useNavigate } from 'react-router-dom';
import MatchCard from './MatchCard';
import { SkeletonBlock } from '../ui';

/**
 * Component that displays a scrollable compact row of upcoming and live matches.
 * The server keeps match statuses current (scheduled → live → finished); this only reads them.
 * Con más de cuatro partidos, la fila es una marquesina continua que se para al
 * pasar el ratón; con movimiento reducido no se mueve y se desplaza a mano.
 *
 * @returns {React.ReactElement|null} The NextGames horizontal list or null if no games.
 */
const NextGames = () => {
    const [loading, setLoading] = useState(false);
    // Si ya se cargó una vez. El esqueleto solo se enseña la primera: en las siguientes
    // se deja lo que ya hay en pantalla mientras se refresca por detrás.
    const [yaCargado, setYaCargado] = useState(false);
    const [nextGames, setNextGames] = useState([]);
    const location = useLocation();
    const nav = useNavigate();

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            try {
                // Los estados ya vienen al día: el servidor pasa a `live` los
                // empezados antes de responder (server/utils/lifecycle.js).
                const response = await API.get('/matches/getByWeek/');
                const updatedGames = Array.isArray(response) ? response : [];

                const participationsRes = await API.get('/leagueParticipations/get/').catch(() => []);
                const participations = Array.isArray(participationsRes) ? participationsRes : [];
                const leagueIds = participations.map(p => p.league_id);

                const filtered = updatedGames
                    .filter(g => g.status !== 'finished' && leagueIds.includes(g.league_id))
                    .sort((a, b) => {
                        if (a.status === 'live' && b.status !== 'live') return -1;
                        if (a.status !== 'live' && b.status === 'live') return 1;
                        return new Date(a.date) - new Date(b.date);
                    });

                // Get only up to 6 games to prevent huge lists
                setNextGames(filtered.slice(0, 6));
            } catch (error) {
                console.error("Error fetching next games:", error);
            } finally {
                setLoading(false);
                setYaCargado(true);
            }
        };
        fetchData();
        // Por ruta, no por `location.key`. Con la clave, cualquier cambio en la URL
        // contaba como navegación —incluido pinchar una pestaña de Estadísticas, que
        // solo toca la query— y volvía a pedir los partidos. Los de esta semana no
        // cambian por eso.
    }, [location.pathname]);

    // El esqueleto solo la primera vez. Enseñándolo en cada refresco, el bloque pasaba
    // de 0 a 60 px y otra vez a su altura, y todo lo de debajo daba un salto: eso era
    // el aparecer y desaparecer al cambiar de pestaña.
    if (loading && !yaCargado) {
        return (
            <div className="my-4 px-4">
                <SkeletonBlock className="h-[60px] w-full rounded-[14px]" />
            </div>
        );
    }
    if (nextGames.length === 0) return null;

    const renderMatchCard = (match, keyPrefix) => (
        <MatchCard
            key={`${keyPrefix}-${match.id}`}
            match={match}
            onClick={() => {
                if (match.status === 'live') {
                    window.open('https://www.twitch.tv/caedrel', '_blank');
                } else {
                    nav('/predictions/');
                }
            }}
        />
    );

    const isAnimated = nextGames.length > 4;
    const duration = Math.max(25, nextGames.length * 8);

    return (
        <div data-tour="next-games" className="my-4 px-4">
            <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-ink-soft">
                Próximos Partidos
            </span>

            {/* El margen negativo con relleno deja sitio a la tarjeta cuando se levanta con el
                ratón y a la pegatina «EN VIVO»: si no, el recorte de la fila les comía el borde. */}
            {isAnimated ? (
                <div className="group -mx-1.5 -mt-2 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_1.5%,black_98.5%,transparent)] motion-reduce:overflow-x-auto">
                    {/* Dos copias seguidas y la pista se desplaza la mitad: el bucle no tiene costura. */}
                    <div
                        className="pg-marquee flex w-max animate-[pg-marquee_var(--marquee-dur)_linear_infinite] pb-1.5 pt-[18px] will-change-transform group-hover:[animation-play-state:paused] group-active:[animation-play-state:paused] motion-reduce:animate-none"
                        style={{ '--marquee-dur': `${duration}s` }}
                    >
                        <div className="flex gap-3 pr-3">
                            {nextGames.map((match) => renderMatchCard(match, 'g1'))}
                        </div>
                        <div className="flex gap-3 pr-3 motion-reduce:hidden" aria-hidden="true" inert>
                            {nextGames.map((match) => renderMatchCard(match, 'g2'))}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="-mx-1.5 -mt-2 flex gap-3 overflow-x-auto p-1.5 pt-[18px] [scrollbar-width:none]">
                    {nextGames.map((match) => renderMatchCard(match, 'static'))}
                </div>
            )}
        </div>
    );
};

export default NextGames;
