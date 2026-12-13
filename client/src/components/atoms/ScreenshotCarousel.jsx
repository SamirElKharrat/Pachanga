import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { cx } from '../ui';

/**
 * Las capturas viven en Cloudinary (carpeta `pachanga-landing`), no en el repositorio: cada
 * una a 1600×820 (`id`) y a la mitad (`id-800`), y los vídeos como `id-webm` y `id-mp4`.
 * Al sustituir alguna, se sube el número de SHOTS_VERSION para que nadie vea la antigua.
 */
const SHOTS_VERSION = 'v2';
const SHOTS_URL = 'https://res.cloudinary.com/dusai4gbp';
const shotUrl = (id, width) => `${SHOTS_URL}/image/upload/${SHOTS_VERSION}/pachanga-landing/${id}${width === 800 ? '-800' : ''}.webp`;
const clipUrl = (id, ext) => `${SHOTS_URL}/video/upload/${SHOTS_VERSION}/pachanga-landing/${id}-${ext}.${ext}`;

/**
 * Las capturas de las novedades (cartas, duelos, tienda…). Con `video`, la diapositiva es
 * un vídeo en bucle (`id.webm` y `id.mp4`, el navegador coge el primero que sepa) y la
 * captura, su cartel.
 */
export const NEW_SHOTS = [
    {
        id: 'cartas',
        label: 'Cartas',
        path: '/predictions',
        text: 'Tu mano de cartas: Escudo, Gafe, Hincha, Alianza, Combo… y la carta del partido de cada día.',
    },
    {
        id: 'duelo',
        // La entrada del aviso de verdad, en bucle (4 s, sin sonido). La foto hace de
        // cartel mientras carga y en los navegadores sin WebM.
        video: true,
        label: 'Duelos',
        path: '/',
        text: 'Cuando alguien te reta, te enteras a pantalla completa. Aceptas como un valiente o rechazas con la bandera blanca.',
    },
    {
        id: 'jornada',
        label: 'Tu jornada',
        path: '/',
        text: 'En Inicio ves tus cartas de la jornada y tu duelo, y retas a quien tengas más cerca en la clasificación.',
    },
    {
        id: 'tienda',
        label: 'Tienda',
        path: '/tienda',
        text: 'El escaparate cambia cada semana, con cuatro artículos rebajados. Al lado, cartas, cofres, marcos y banners.',
    },
    {
        id: 'cofre',
        // Una apertura que sube hasta el dorado, en bucle.
        video: true,
        label: 'Cofres',
        path: '/tienda',
        text: 'Cofres de cada liga: la luz sube de color hasta el premio que te toca. Probabilidades a la vista y un raro asegurado cada 10.',
    },
    {
        id: 'perfil',
        label: 'Perfil',
        path: '/user',
        text: 'Tu perfil con banner animado, marco y color de nombre: todo lo que compras se ve en la web.',
    },
];

/** Las pantallas que enseña la portada, en el orden en que se recorren. */
const SHOTS = [
    {
        id: 'inicio',
        label: 'Inicio',
        path: '/',
        text: 'La jornada de un vistazo: próximos partidos, la clasificación de la liga y lo que ha puesto cada uno.',
    },
    {
        id: 'predicciones',
        label: 'Predicciones',
        path: '/predictions',
        text: 'Pulsas el equipo que crees que gana y su marcador, y envías toda la jornada junta.',
    },
    {
        id: 'ligas',
        label: 'Ligas',
        path: '/leagues',
        text: 'Todas las competiciones del año: LEC, First Stand, MSI y el Mundial.',
    },
    {
        id: 'liga',
        label: 'Liga',
        path: '/leagues',
        text: 'Cada liga con su clasificación y los equipos que juegan.',
    },
    {
        id: 'clasificacion',
        label: 'Clasificación',
        path: '/clasificacion',
        text: 'La Pachanga del año: lo que suma cada uno en cada competición.',
    },
    {
        id: 'hall-of-flame',
        label: 'Hall of Flame',
        path: '/hall-of-flame',
        text: 'Los campeones de siempre, con todos sus títulos.',
    },
];

const SHOT = 'block h-auto w-full aspect-[1600/820] bg-canvas object-cover object-left-top';

const prefersReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cada cuánto pasa sola a la siguiente pantalla. */
const AUTOPLAY_MS = 5000;

/**
 * Carrusel de capturas de la web, dentro de un marco de navegador.
 *
 * Avanza solo cada pocos segundos y se para al pasar el ratón o con el foco dentro;
 * con «reducir movimiento» activado no avanza solo. Las pestañas de arriba llevan a
 * cada pantalla (también con las flechas) y marcan en cuál estás. La pista es un
 * scroll con enganche, así que en el móvil se pasa con el dedo.
 */
export default function ScreenshotCarousel({ shots = SHOTS, label = 'Pantallas de la web' }) {
    const [active, setActive] = useState(0);
    const [paused, setPaused] = useState(false);
    const track = useRef(null);
    const tabs = useRef(null);
    // A dónde va un salto en marcha: mientras dura, el scroll no cambia la pestaña.
    const target = useRef(null);
    const panelId = useId();
    const shot = shots[active];

    const goTo = useCallback((i) => {
        const el = track.current;
        if (!el) return;
        target.current = i;
        setActive(i);
        el.scrollTo({ left: i * el.clientWidth, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }, []);

    const onScroll = () => {
        const el = track.current;
        if (!el?.clientWidth) return;
        const at = el.scrollLeft / el.clientWidth;
        if (target.current !== null) {
            if (Math.abs(at - target.current) < 0.02) target.current = null;
            return;
        }
        const i = Math.round(at);
        if (i !== active && shots[i]) setActive(i);
    };

    useEffect(() => {
        if (paused || prefersReducedMotion()) return undefined;
        const id = setTimeout(() => goTo((active + 1) % shots.length), AUTOPLAY_MS);
        return () => clearTimeout(id);
    }, [active, paused, shots.length, goTo]);

    // Al cambiar el ancho, la pista se recoloca en la pantalla en la que estaba.
    useEffect(() => {
        const onResize = () => {
            const el = track.current;
            if (el) el.scrollTo({ left: active * el.clientWidth });
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, [active]);

    // Los vídeos no se descargan hasta que se llega a su diapositiva (preload="none"):
    // al llegar, empieza desde el principio; los demás se paran.
    useEffect(() => {
        [...(track.current?.children || [])].forEach((slide, i) => {
            const v = slide.querySelector('video');
            if (!v) return;
            if (i === active && !prefersReducedMotion()) {
                v.currentTime = 0;
                v.play().catch(() => {});
            } else if (!v.paused) {
                v.pause();
            }
        });
        // La pestaña activa, a la vista si la fila no cabe. Solo mueve esa fila.
        const row = tabs.current;
        const tab = row?.children[active];
        if (tab) row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }, [active]);

    const onTabKey = (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const i = (active + step + shots.length) % shots.length;
        goTo(i);
        tabs.current?.children[i]?.focus({ preventScroll: true });
    };

    return (
        <div
            className="flex min-w-0 flex-col gap-4"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
        >
            <div
                ref={tabs}
                role="tablist"
                aria-label={label}
                onKeyDown={onTabKey}
                className="relative flex w-fit max-w-full gap-1 overflow-x-auto rounded-[12px] border-2 border-line bg-field p-[3px] [scrollbar-width:none]"
            >
                {shots.map((s, i) => (
                    <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={i === active}
                        aria-controls={panelId}
                        tabIndex={i === active ? 0 : -1}
                        onClick={() => goTo(i)}
                        className={cx(
                            'min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-[9px] border-0 px-3.5 text-sm transition-colors motion-reduce:transition-none pointer-coarse:min-h-11',
                            'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-ink',
                            i === active
                                ? 'bg-accent font-bold text-on-accent'
                                : 'bg-transparent font-semibold text-ink-soft hover:text-ink',
                        )}
                    >
                        {s.label}
                    </button>
                ))}
            </div>

            <div id={panelId} role="tabpanel" aria-label={shot.label} className="pg-card overflow-hidden shadow-hard-lg">
                <div aria-hidden="true" className="flex items-center gap-3 border-b-2 border-edge bg-raised px-3.5 py-2.5">
                    <span className="flex gap-1.5">
                        <i className="size-2.5 rounded-full bg-primary" />
                        <i className="size-2.5 rounded-full bg-accent" />
                        <i className="size-2.5 rounded-full bg-success" />
                    </span>
                    <span className="min-w-0 flex-1 truncate rounded-[8px] bg-field px-3 py-1 text-xs text-ink-soft">
                        pachanga.lol{shot.path}
                    </span>
                </div>
                <div
                    ref={track}
                    onScroll={onScroll}
                    onTouchStart={() => { target.current = null; }}
                    onWheel={() => { target.current = null; }}
                    className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
                >
                    {shots.map((s, i) => (
                        <div key={s.id} aria-hidden={i !== active} className="w-full shrink-0 snap-start snap-always">
                            {s.video ? (
                                <video
                                    poster={shotUrl(s.id, 1600)}
                                    muted
                                    loop
                                    playsInline
                                    preload="none"
                                    width={1600}
                                    height={820}
                                    aria-label={`Animación de la pantalla ${s.label} de la Pachanga`}
                                    className={SHOT}
                                >
                                    <source src={clipUrl(s.id, 'webm')} type="video/webm" />
                                    <source src={clipUrl(s.id, 'mp4')} type="video/mp4" />
                                </video>
                            ) : (
                                <img
                                    src={shotUrl(s.id, 1600)}
                                    srcSet={`${shotUrl(s.id, 800)} 800w, ${shotUrl(s.id, 1600)} 1600w`}
                                    sizes="(max-width: 768px) 100vw, 1100px"
                                    alt={`Captura de la pantalla ${s.label} de la Pachanga`}
                                    width={1600}
                                    height={820}
                                    loading={i === 0 ? 'eager' : 'lazy'}
                                    className={SHOT}
                                />
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <p aria-live="polite" className="m-0 min-h-[1.6em] text-[15px] text-ink-soft">
                {shot.text}
            </p>
        </div>
    );
}
