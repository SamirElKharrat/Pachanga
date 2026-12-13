import React, { useMemo } from 'react';
import { Trophy, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';
import { Avatar, Button } from '../ui';
import './css/winner.css';

const CONFETTI_COLORS = ['var(--pg-accent)', 'var(--pg-info)', 'var(--pg-success)', 'var(--pg-primary)', 'var(--pg-rar-epico)', 'var(--pg-fallo)'];
const CONFETTI_COUNT = 60;

/**
 * Generate confetti pieces with random properties (position, size, rotation, delay, color).
 * Memoized so they don't re-randomize on every render.
 */
function useConfettiPieces() {
    return useMemo(() => {
        return Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
            id: i,
            left: Math.random() * 100,              // % from left
            size: 6 + Math.random() * 8,             // px
            color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            delay: Math.random() * 3,                // seconds
            duration: 2.5 + Math.random() * 3,       // seconds
            rotation: Math.random() * 360,            // initial deg
            rotationEnd: Math.random() * 720 - 360,   // final deg
            swayAmount: (Math.random() - 0.5) * 120,  // px horizontal sway
            isRound: Math.random() > 0.5,
        }));
    }, []);
}

/**
 * A full-screen overlay that celebrates the user winning a league.
 *
 * @param {Object}   props
 * @param {boolean}  props.visible    - Whether to show the celebration
 * @param {Function} props.onClose    - Callback to dismiss
 * @param {string}   props.leagueName - Name of the league won
 * @param {string}   props.username   - Winner username
 * @param {number}   props.points     - Total points
 * @param {string}   props.avatarUrl  - Winner's avatar URL
 * @param {boolean}  props.isCurrentUserWinner - If true, displays 'Has ganado', else 'Ganador de'
 */
function WinnerCelebration({ visible, onClose, leagueName, username, points, avatarUrl, isCurrentUserWinner }) {
    const { isWorlds } = useTheme();
    const confettiPieces = useConfettiPieces();
    // Con movimiento reducido cada pieza sale ya en su sitio.
    const still = useReducedMotion();
    const enter = (from) => (still ? false : from);
    const title = isCurrentUserWinner ? '¡ENHORABUENA!' : '¡TENEMOS GANADOR!';

    return (
        <AnimatePresence>
            {visible && (
                <motion.div
                    key="winner-celebration"
                    // Siempre en oscuro (o en Worlds), también con el tema claro.
                    data-theme={isWorlds ? 'worlds' : 'dark'}
                    role="dialog"
                    aria-modal="true"
                    aria-label={title}
                    initial={enter({ opacity: 0 })}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: still ? 0 : 0.4 }}
                    className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-canvas/95 px-4 font-body text-ink"
                >
                    {/* ── Confetti ── */}
                    {confettiPieces.map((piece) => (
                        <div
                            key={piece.id}
                            aria-hidden="true"
                            className="wc-piece"
                            style={{
                                '--x': `${piece.left}%`,
                                '--w': `${piece.size}px`,
                                '--h': `${piece.isRound ? piece.size : piece.size * 1.6}px`,
                                '--r': piece.isRound ? '50%' : '2px',
                                '--c': piece.color,
                                '--dur': `${piece.duration}s`,
                                '--delay': `${piece.delay}s`,
                                '--rot-start': `${piece.rotation}deg`,
                                '--rot-end': `${piece.rotationEnd}deg`,
                                '--sway': `${piece.swayAmount}px`,
                            }}
                        />
                    ))}

                    {/* ── Trophy ── */}
                    <motion.div
                        initial={enter({ scale: 0, rotate: -20 })}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.2 }}
                        className="mb-5"
                    >
                        <div className="wc-float">
                            {isWorlds
                                ? <span className="event-crest block size-[120px]" role="img" aria-label="Campeonato Mundial" />
                                : <Trophy size={120} strokeWidth={1.75} aria-hidden="true" className="block text-accent [filter:drop-shadow(5px_5px_0_var(--pg-shadow-b))]" />}
                        </div>
                    </motion.div>

                    {/* ── Title ── */}
                    <motion.h2
                        initial={enter({ opacity: 0, y: 30 })}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4, duration: 0.5 }}
                        className="pg-title mb-3 text-center text-[clamp(28px,7vw,64px)] leading-none text-accent [text-shadow:4px_4px_0_var(--pg-shadow-b)]"
                    >
                        {title}
                    </motion.h2>

                    <motion.div
                        initial={enter({ opacity: 0, y: 20 })}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6, duration: 0.6 }}
                        className="mb-9 text-center text-[clamp(18px,3vw,24px)] text-ink [&_b]:text-accent"
                    >
                        {isCurrentUserWinner
                            ? <>Has ganado <b>{leagueName}</b></>
                            : <><b>{username}</b> ha ganado <b>{leagueName}</b></>}
                    </motion.div>

                    {/* ── User info ── */}
                    <motion.div
                        initial={enter({ opacity: 0, scale: 0.8 })}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.8, type: 'spring', stiffness: 200, damping: 18 }}
                        className="pg-card mb-9 flex max-w-full items-center gap-3.5 py-2.5 pl-3 pr-6"
                    >
                        <Avatar src={avatarUrl} size={52} className="border-2 border-accent" />
                        <div className="flex min-w-0 flex-col">
                            <span className="pg-title truncate text-lg text-ink">{username}</span>
                            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-accent tabular-nums">
                                <Trophy size={14} aria-hidden="true" />
                                {points} puntos
                            </span>
                        </div>
                    </motion.div>

                    {/* ── Close button ── */}
                    <motion.div initial={enter({ opacity: 0 })} animate={{ opacity: 1 }} transition={{ delay: still ? 0 : 1.2 }}>
                        <Button variant="primary" size="lg" onClick={onClose} icon={<X size={18} />} autoFocus>Cerrar</Button>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

export default WinnerCelebration;
