import React, { useState } from 'react';
import TeamCrest from './TeamCrest';
import { cx } from '../ui';

/** Lo que tarda en caer: lo mismo que la transición de la moneda. */
const FLIP_MS = 1000;

const FACE = 'absolute inset-0 grid place-items-center rounded-full border-[3px] bg-raised backface-hidden';

/**
 * A interactive coin flip component for making random predictions between two teams.
 *
 * Una moneda de dos caras, con un equipo en cada una: gira y cae en la que ha salido.
 * Con movimiento reducido no gira: cae directamente.
 *
 * @param {Object} props - Component props.
 * @param {Array<Object>} props.teams - The two teams to flip between.
 * @param {Function} props.onSuccess - Callback with the name of the winning team side.
 * @returns {React.ReactElement} The Coin component.
 */
export default function Coin({ teams, onSuccess }) {
    const [side, setSide] = useState(teams[0].name);
    const [flip, setFlip] = useState(0);
    const [isFlipping, setIsFlipping] = useState(false);

    /**
     * Triggers the coin flip animation and logic.
     */
    const flipCoin = () => {
        if (isFlipping) return;

        const newSide = Math.random() > 0.5 ? teams[0].name : teams[1].name;

        // Rotation: 3 full turns + 180 extra if side changes
        const extraRotation = side === newSide ? 0 : 180;
        setFlip((prevFlip) => prevFlip + (360 * 3) + extraRotation);

        setSide(newSide);

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            onSuccess(newSide);
            return;
        }

        setIsFlipping(true);
        // Wait for animation completion before trigger
        setTimeout(() => {
            setIsFlipping(false);
            onSuccess(newSide);
        }, FLIP_MS);
    };

    return (
        <button
            type="button"
            onClick={flipCoin}
            aria-disabled={isFlipping || undefined}
            aria-label={`¡Lanza una moneda para elegir! ${teams[0].name} o ${teams[1].name}`}
            className="pg-focus inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-btn border-0 bg-transparent p-0 pr-2 text-left text-xs font-semibold text-ink-soft hover:text-ink"
        >
            <span className="block size-11 shrink-0 perspective-[600px]">
                <span
                    className="relative block size-full transform-3d rotate-y-(--flip) transition-transform duration-1000 ease-out motion-reduce:transition-none"
                    style={{ '--flip': `${flip}deg` }}
                >
                    <span className={cx(FACE, 'border-accent')}>
                        <TeamCrest team={teams[0]} decorative className="size-7" />
                    </span>
                    <span className={cx(FACE, 'rotate-y-180 border-primary')}>
                        <TeamCrest team={teams[1]} decorative className="size-7" />
                    </span>
                </span>
            </span>
            ¡Lanza una moneda para elegir!
        </button>
    );
}
