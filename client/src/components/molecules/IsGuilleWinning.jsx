import React, { useEffect, useState } from 'react';
import { API } from '../../services/api';
import { GUILLE_ID } from '../../constants/pachanga';
import { Empty, cx } from '../ui';
import './css/IsGuilleWinning.css';

/**
 * La cara de Guillermo, recortada en Cloudinary de su foto (`guille_ztqp14`): solo
 * los ojos y la sonrisa, sin el texto que lleva la foto debajo.
 */
const GUILLERMO_FACE = 'https://res.cloudinary.com/dusai4gbp/image/upload/w_800/c_crop,w_460,h_316,x_170,y_306/w_260,f_auto,q_auto/guille_ztqp14';

/** Lo que tarda el «cálculo» antes de dar el veredicto (sin movimiento reducido). */
const SUSPENSE_MS = 1800;

const prefersReducedMotion = () => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

/**
 * ¿Está ganando Guille? Al entrar, «Calculando el destino de Guille...» con una barra
 * que se llena (1,8 s) y después el SÍ o NO gigante, sin nada más debajo. Con movimiento
 * reducido, la respuesta sale directa.
 */
const IsGuilleWinning = () => {
    const [isWinning, setIsWinning] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    // El suspense dura lo mismo aunque la API conteste antes.
    const [reduced] = useState(prefersReducedMotion);
    const [suspense, setSuspense] = useState(() => !prefersReducedMotion());

    useEffect(() => {
        if (!suspense) return undefined;
        const id = setTimeout(() => setSuspense(false), SUSPENSE_MS);
        return () => clearTimeout(id);
    }, [suspense]);

    useEffect(() => {
        const checkGuille = async () => {
            try {
                setLoading(true);
                // 1. Get all leagues to find the current active one
                const leagues = await API.get('/leagues/get');
                if (!leagues || leagues.length === 0) {
                    setIsWinning('NO');
                    return;
                }

                // Get the most recent live league
                const liveLeagues = leagues
                    .filter(l => l.status === 'live')
                    .sort((a, b) => new Date(b.start_date) - new Date(a.start_date));
                let currentLeague = liveLeagues[0];

                // Fallback to the most recent finished league if no live league exists
                if (!currentLeague) {
                    const finishedLeagues = leagues
                        .filter(l => l.status === 'finished')
                        .sort((a, b) => new Date(b.start_date) - new Date(a.start_date));
                    currentLeague = finishedLeagues[0];
                }

                // Ultimate fallback to the overall most recent league (e.g. scheduled)
                if (!currentLeague) {
                    const sortedLeagues = [...leagues].sort((a, b) => new Date(b.start_date) - new Date(a.start_date));
                    currentLeague = sortedLeagues[0];
                }

                // 2. Get participants and their points for this league
                const participants = await API.get(`/leagueParticipations/get/participants/${currentLeague.id}`);

                if (!participants || participants.length === 0) {
                    setIsWinning('NO');
                    return;
                }

                // Sort by points descending
                const sorted = [...participants].sort((a, b) => (b.points || 0) - (a.points || 0));

                // Check if the top one is Guille
                if (sorted[0].user_id === GUILLE_ID) {
                    setIsWinning('SÍ');
                } else {
                    setIsWinning('NO');
                }
            } catch (err) {
                console.error("Error checking if Guille is winning:", err);
                setError("No se pudo calcular la victoria de Guille.");
            } finally {
                setLoading(false);
            }
        };

        checkGuille();
    }, []);

    if (loading || suspense) {
        return (
            <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center" role="status">
                <div className="w-full max-w-[320px]">
                    <p className="m-0 text-base font-bold text-ink">
                        Calculando el destino de Guille<span className="guille-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>
                    </p>
                    <div className={cx('guille-bar mt-3', !reduced && 'is-running')} aria-hidden="true"><i /></div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex items-center justify-center p-10">
                <Empty description={error} />
            </div>
        );
    }

    const yes = isWinning === 'SÍ';

    return (
        <div className="flex min-h-[70vh] items-center justify-center px-4 py-8">
            <section
                className="pg-card grid w-full max-w-[560px] justify-items-center gap-4 px-5 py-10 text-center"
                aria-live="polite"
            >
                <img
                    src={GUILLERMO_FACE}
                    alt="Guillermo"
                    draggable={false}
                    className={cx(
                        'block aspect-[260/180] w-28 rounded-full border-2 object-cover select-none',
                        yes ? 'border-rank-1 shadow-hard-sm' : 'border-edge shadow-hard-sm',
                    )}
                />
                <p className="m-0 text-xs font-extrabold uppercase tracking-[0.12em] text-ink-soft">¿Está ganando Guille?</p>
                <p
                    className={cx(
                        'guille-verdict pg-title m-0 leading-[0.9]',
                        // La tilde de la Í sube por encima de la línea: sin hueco pisa la pregunta.
                        yes ? 'pt-[0.2em] text-pleno' : 'text-fallo',
                        !reduced && 'is-slam',
                    )}
                >
                    {isWinning}
                </p>
            </section>
        </div>
    );
};

export default IsGuilleWinning;
