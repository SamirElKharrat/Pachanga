import React from 'react';
import { Check, Lock } from 'lucide-react';
import { Text, cx } from '../../ui';
import { CoinIcon } from '../CoinBalance';
import { HoloFrame } from '../cards/CardArt';

/* Las piezas que comparten la tienda y el inventario del perfil. */

/** La rejilla de artículos. */
export function ItemGrid({ children }) {
    return <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(170px,1fr))]">{children}</div>;
}

/** El precio, con la moneda (y el de antes tachado, si está rebajado). */
export function Price({ value, base }) {
    return (
        <span className="inline-flex items-center gap-1.5 text-sm tabular-nums text-ink">
            <CoinIcon size={15} />
            {base > value && <s className="text-xs text-ink-soft">{base}</s>}
            <b>{value}</b>
        </span>
    );
}

/** «Puesto» o «Tuyo» (o lo que se le pase), cuando ya lo tienes. */
export function OwnedTag({ on, children }) {
    return on
        ? <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold text-success"><Check size={14} aria-hidden="true" /> {children || 'Puesto'}</span>
        : <Text tone="soft" size="xs" strong className="whitespace-nowrap">{children || 'Tuyo'}</Text>;
}

/** El nombre de muestra de un color o un título. */
export function NameSample({ small = false, children }) {
    return <span className={cx('max-w-full truncate font-bold text-ink', small ? 'text-sm' : 'text-lg')}>{children}</span>;
}

/**
 * La ficha de un artículo.
 *
 * @param {Object} props
 * @param {React.ReactNode} props.look - Cómo se ve.
 * @param {React.ReactNode} props.name
 * @param {boolean} [props.on] - Lo llevas puesto.
 * @param {boolean} [props.locked] - No lo tienes (en el inventario).
 * @param {boolean} [props.legendary] - Lleva el filo holográfico.
 * @param {number} [props.discount] - La rebaja, en %.
 * @param {React.ReactNode} props.children - El pie: precio y botón.
 */
export default function ShopItem({ look, name, on = false, locked = false, legendary = false, discount, children, ...rest }) {
    return (
        <div
            className={cx(
                'relative isolate flex min-w-0 flex-col items-center gap-1.5 rounded-btn border-2 p-3 text-center transition-transform hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                legendary ? 'border-transparent' : 'bg-raised/50',
                !legendary && (on ? 'border-success' : 'border-line hover:border-accent'),
            )}
            {...rest}
        >
            {legendary && <HoloFrame />}
            {discount != null && (
                <span className="absolute -right-1.5 -top-2.5 z-10 rotate-6 rounded-chip border-2 border-edge bg-accent px-2 py-0.5 text-xs font-extrabold text-on-accent">
                    −{discount} %
                </span>
            )}
            <div className={cx('grid h-16 w-full min-w-0 place-items-center', locked && 'opacity-40')}>{look}</div>
            <div className={cx('text-sm font-bold leading-tight', locked ? 'text-ink-soft' : 'text-ink')}>
                {locked && <Lock size={12} aria-hidden="true" className="mr-1.5 inline align-[-1px]" />}{name}
            </div>
            <div className="mt-auto flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 pt-2">{children}</div>
        </div>
    );
}
