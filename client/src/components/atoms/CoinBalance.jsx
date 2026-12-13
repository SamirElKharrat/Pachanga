import React from 'react';
import useCoins from '../../hooks/useCoins';
import { Tooltip, cx } from '../ui';
import './css/coins.css';

/** La moneda dibujada. Decorativa: el número va siempre al lado. */
export const CoinIcon = ({ size = 16 }) => (
    <span className="coin-icon" style={{ width: size, height: size }} aria-hidden="true" />
);

/**
 * El saldo de pachanguitas, en una pegatina amarilla. Pinchando, lleva al
 * historial del perfil.
 *
 * @param {Object} props
 * @param {boolean} [props.compact] - Solo el número (menú plegado, cabecera del móvil).
 * @param {Function} [props.onClick]
 * @param {string} [props.className]
 */
export default function CoinBalance({ compact = false, onClick, className }) {
    const { status, balance, cap } = useCoins();
    if (status === 'error' || (status !== 'ready' && balance === null)) return null;

    const full = balance >= cap;
    const unit = balance === 1 ? 'pachanguita' : 'pachanguitas';
    const label = `${balance} ${unit}${full ? ' (techo lleno)' : ''}`;
    const tip = compact ? label : (full ? `Has llegado al máximo de ${cap}: lo que ganes no se suma hasta que gastes` : `Máximo ${cap}`);

    return (
        <Tooltip title={tip} placement={compact ? 'bottom' : 'right'}>
            <button
                type="button"
                onClick={onClick}
                aria-label={`${label}. Ver historial`}
                className={cx(
                    'pg-focus inline-flex min-h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border-2 border-edge bg-tag font-semibold text-tag-ink transition-[filter] hover:brightness-105',
                    compact ? 'px-2 text-xs' : 'px-3 text-xs',
                    full && 'shadow-hard-sm-alt',
                    className,
                )}
            >
                <CoinIcon size={compact ? 14 : 16} />
                <span className="font-extrabold tabular-nums">{balance}</span>
                {!compact && <span>{unit}</span>}
                {!compact && <span className="ml-auto pl-1 tabular-nums opacity-70">/ {cap}</span>}
            </button>
        </Tooltip>
    );
}
