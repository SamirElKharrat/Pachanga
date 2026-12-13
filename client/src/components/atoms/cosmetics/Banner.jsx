import React from 'react';
import { useEquipped } from '../../../hooks/useCosmetics';
import { BANNER_ART } from './bannerArt';
import '../css/banners.css';

/**
 * Un banner de la tienda: un dibujo propio en SVG (cosmetics/bannerArt.js) que llena su
 * caja. Lo que se mueve, en css/banners.css.
 *
 * @param {Object} props
 * @param {string} props.id - Id del catálogo (banner_poros…).
 * @param {boolean} [props.still] - Quieto (se mueve al pasar el ratón por encima de
 *   un `.cos-banner-host`). En listas largas como la clasificación.
 * @param {string} [props.className]
 */
export function Banner({ id, still = false, className = '' }) {
    if (!BANNER_ART[id]) return null;
    return (
        <div className={`cos-banner${still ? ' still' : ''} ${className}`} aria-hidden="true">
            <svg viewBox="0 0 800 200" preserveAspectRatio="xMidYMid slice" dangerouslySetInnerHTML={{ __html: BANNER_ART[id] }} />
        </div>
    );
}

/**
 * El banner que lleva puesto un jugador, de fondo (absoluto, ocupando su caja) con
 * un velo del color de la tarjeta encima para que se lea lo que va delante. Nada si no lleva.
 *
 * @param {Object} props
 * @param {number} [props.userId]
 * @param {string|null} [props.banner] - Forzar uno (o `null` para ninguno).
 * @param {boolean} [props.still]
 * @param {'left'|'sides'|'none'} [props.veil='left'] - Dónde oscurecer.
 */
export function BannerBackground({ userId, banner, still = false, veil = 'left' }) {
    const equipped = useEquipped(userId);
    const id = banner !== undefined ? banner : equipped.banner;
    if (!BANNER_ART[id]) return null;
    return (
        <>
            <Banner id={id} still={still} className="cos-banner-bg" />
            {veil !== 'none' && <div className={`cos-banner-veil ${veil}`} aria-hidden="true" />}
        </>
    );
}
