import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { API } from '../../../services/api';
import { useTheme } from '../../../context/ThemeContext';
import { matchName } from '../../../utils/cards';
import { Button, cx } from '../../ui';
import { CardFace } from './CardArt';
import '../css/gafe-notice.css';

/** Lo que dura la «señal perdida» antes de que caiga la carta. */
const NOISE_MS = 900;

const prefersReducedMotion = () => {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

/** Título y subtítulo de cada caso. */
function texts(n) {
    const who = n.from?.username || 'Alguien';
    const match = <b>{matchName(n.match)}</b>;
    if (n.state === 'hit') {
        return {
            title: `El Gafe de ${who} te ha pillado`,
            sub: n.points > 0
                ? <>Fallaste {match} · −{n.points} {n.points === 1 ? 'punto' : 'puntos'}</>
                : <>Fallaste {match}, pero no tenías puntos que perder</>,
        };
    }
    if (n.state === 'miss' && n.rebounded) {
        return { title: 'Tu Espejo ha devuelto el Gafe', sub: <>{who} te lo echó en {match} y le ha rebotado a él</> };
    }
    if (n.state === 'miss' && n.locked) {
        return { title: 'Tu Candado ha parado el Gafe', sub: <>{who} te lo echó en {match} y no ha podido contigo</> };
    }
    if (n.state === 'miss') {
        return { title: 'Te has librado del Gafe', sub: <>{who} te lo echó en {match} y acertaste</> };
    }
    return { title: `${who} te ha echado el Gafe`, sub: <>en {match} · si fallas el ganador, pierdes 2 puntos</> };
}

/**
 * El aviso a pantalla completa de cuando te echan el Gafe: un momento
 * de «señal perdida» (ruido rojo, menos de un segundo y solo con el primer aviso; con
 * movimiento reducido, nada) y cae la carta, tiembla y se
 * agrieta. Si te ha pillado se raja en rojo; si te has librado, la grieta se cierra y
 * brilla en verde.
 *
 * Pide al servidor los avisos que te quedan por ver (server/utils/cards.js,
 * gafeNotices) y los enseña de uno en uno. Cerrar uno lo marca como visto, así que
 * cada Gafe avisa como mucho dos veces: al empezar su partido y con el resultado.
 *
 * Va siempre en oscuro (o en Worlds), también con el tema claro: es una pantalla apagada.
 */
export default function GafeNotice() {
    const { isWorlds } = useTheme();
    const [queue, setQueue] = useState([]);
    const [noise, setNoise] = useState(() => !prefersReducedMotion());

    useEffect(() => {
        let alive = true;
        API.get('/cards/notices')
            .then(list => { if (alive && Array.isArray(list)) setQueue(list); })
            .catch(() => {});
        return () => { alive = false; };
    }, []);

    const current = queue[0];
    const showing = Boolean(current);

    // El ruido empieza a contar cuando hay algo que enseñar, y no se repite.
    useEffect(() => {
        if (!showing || !noise) return undefined;
        const id = setTimeout(() => setNoise(false), NOISE_MS);
        return () => clearTimeout(id);
    }, [showing, noise]);

    useEffect(() => {
        if (!current) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') close(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    if (!current) return null;

    function close() {
        const n = queue[0];
        if (!n) return;
        API.post(`/cards/notices/${n.id}/seen`, { state: n.state === 'pending' ? 'pending' : 'resolved' }).catch(() => {});
        setQueue(q => q.slice(1));
    }

    const { title, sub } = texts(current);

    return createPortal(
        <div
            data-theme={isWorlds ? 'worlds' : 'dark'}
            className={cx('gn fixed inset-0 z-[9999] grid place-items-center overflow-hidden px-4 py-6 font-body text-ink', `k-${current.state}`, noise && 'is-noise')}
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            <div className="gn-noise" aria-hidden="true" />
            <div className="gn-scan" aria-hidden="true" />

            {noise ? (
                <p className="pg-title relative text-center text-[clamp(28px,8vw,52px)] text-fallo" aria-hidden="true">SEÑAL PERDIDA</p>
            ) : (
                <div className="relative flex max-w-[440px] flex-col items-center gap-7 text-center" key={current.id}>
                    <div className="gn-card" aria-hidden="true">
                        <CardFace cardKey="gafe" rarity="raro" label="Gafe" text="Si tu rival falla, pierde 2." className="text-left" />
                        <div className="gn-marks">
                            <div className="gn-tint" />
                            <svg className="gn-crack" viewBox="0 0 116 162" preserveAspectRatio="none">
                                <path d="M58 70 L48 50 L52 30 L40 8" />
                                <path d="M58 70 L74 86 L70 110 L86 140" />
                                <path d="M58 70 L30 84 L18 112" />
                                <path d="M58 70 L88 60 L108 40" />
                            </svg>
                        </div>
                    </div>
                    <div className="gn-msg flex flex-col items-center gap-1.5">
                        {current.league?.name && <div className="text-xs font-bold uppercase tracking-[0.1em] text-ink-soft">{current.league.name}</div>}
                        <div className="pg-title text-[26px] text-(--gn-title) sm:text-[32px]">{title}</div>
                        <div className="text-[15px] text-ink-soft [&_b]:text-ink">{sub}</div>
                        <Button variant="primary" size="lg" className="mt-4" onClick={close} autoFocus>
                            {queue.length > 1 ? 'Siguiente' : 'Vale'}
                        </Button>
                    </div>
                </div>
            )}
        </div>,
        document.body,
    );
}
