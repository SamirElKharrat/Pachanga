import React, { useEffect, useState } from 'react';
import { ArrowRight, Flame, Trophy, User, Zap } from 'lucide-react';
import { MotionConfig, motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { API } from '../../services/api';
import { useTheme as useAppTheme } from '../../context/ThemeContext';
import useIsMobile from '../../hooks/useIsMobile';
import BrandMark from '../atoms/BrandMark';
import MatchCard from '../atoms/MatchCard';
import Footer from '../atoms/Footer';
import ScreenshotCarousel from '../atoms/ScreenshotCarousel';
import LandingNews from '../atoms/landing/LandingNews';
import { Avatar, Button, StickerTitle, Tag, cx } from '../ui';
import { QUESTION_POINTS, MATCH_POINTS } from '../../constants/pachanga';

/**
 * Una jornada de ejemplo para el abanico del hero. Son datos inventados: la portada
 * no enseña predicciones de nadie de verdad.
 *
 * `x`, `y` y `r` son la posición de cada carta parada; el pleno va el último para
 * quedar encima, junto a la pegatina.
 */
const EXAMPLE_PICKS = [
    { match: 'BDS vs TH', pick: 'BDS', score: '2-0', tone: 'fallo', x: -120, r: -12, y: 18 },
    { match: 'SK vs GX', pick: 'GX', score: '0-2', tone: 'pendiente', x: -40, r: -4, y: 0 },
    { match: 'KC vs VIT', pick: 'KC', score: '2-1', tone: 'acierto', x: 40, r: 4, y: 0 },
    { match: 'G2 vs FNC', pick: 'G2', score: '2-1', tone: 'pleno', x: 120, r: 12, y: 18 },
];

const STEPS = [
    {
        Icon: Zap,
        tone: 'bg-accent text-on-accent',
        title: 'Predice la jornada',
        text: 'Elige ganador y marcador de cada partido antes de que empiece. Puedes cambiarlo hasta el último minuto.',
    },
    {
        Icon: Flame,
        tone: 'bg-primary text-on-primary',
        title: 'Suma con cada resultado',
        text: 'En Inicio ves al momento cómo le fue a cada uno, con un color para el pleno, otro si solo aciertas el ganador y rojo si la lías.',
    },
    {
        Icon: Trophy,
        tone: 'bg-rank-1 text-on-rank',
        title: 'Gana la Pachanga',
        text: 'Cada liga reparte puntos a la clasificación del año. El campeón se queda para siempre en el Hall of Flame.',
    },
];

const streakLengths = MATCH_POINTS.streak.map(s => s.length).join(', ').replace(/, (\d+)$/, ' y $1');

const POINTS = [
    { value: `+${MATCH_POINTS.winner}`, label: 'Aciertas el ganador', color: 'text-acierto' },
    { value: `+${MATCH_POINTS.exactBO3}`, label: 'Pleno en un BO3: marcador exacto', color: 'text-pleno' },
    { value: `+${MATCH_POINTS.exactBO5}`, label: 'Pleno en un BO5', color: 'text-pleno' },
    { value: `+${MATCH_POINTS.favoriteOnExact}`, label: 'Extra si el pleno es con tu equipo favorito', color: 'text-info' },
    { value: `+${MATCH_POINTS.streak.map(s => s.bonus).join('/')}`, label: `Rachas de ${streakLengths} plenos en la semana`, color: 'text-primary-ink' },
    { value: `+${QUESTION_POINTS}`, label: 'Pregunta semanal acertada', color: 'text-rar-epico' },
];

/** El podio se pinta 2.º, 1.º, 3.º: el ganador en el centro y más alto. */
const PODIUM_ORDER = [2, 1, 3];
const PODIUM_STEP = {
    1: 'h-[120px] bg-rank-1',
    2: 'h-[88px] bg-rank-2',
    3: 'h-16 bg-rank-3',
};
const PODIUM_RING = {
    1: 'ring-3 ring-rank-1',
    2: 'ring-3 ring-rank-2',
    3: 'ring-3 ring-rank-3',
};

/** Cada sección; al saltar a ella se deja el hueco de la cabecera fija. */
const SECTION = 'min-w-0 scroll-mt-20';

/** Entrada suave al hacer scroll. Con «reducir movimiento» activado, no se mueve. */
const reveal = {
    initial: { opacity: 0, y: 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-60px' },
    transition: { duration: 0.45, ease: 'easeOut' },
};

const scrollBehavior = () =>
    (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/** Lleva a una sección de la portada. Los anclajes no sirven: el router se los come. */
const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });

/**
 * La portada: lo que ve quien entra en la web sin sesión.
 *
 * Cuenta qué es la Pachanga y cuánto vale cada acierto, y enseña dos cosas vivas
 * que salen de un endpoint público: los próximos partidos y el podio del Hall of
 * Flame. Nada
 * más. Las predicciones de la gente no salen de dentro de la web.
 *
 * Quien ya tiene sesión nunca llega aquí: en `/` le recibe Inicio, como siempre.
 */
export default function Landing() {
    const nav = useNavigate();
    const { getAvatarSrc } = useAppTheme();
    const isMobile = useIsMobile(768);
    const [showcase, setShowcase] = useState({ podium: [], nextMatches: [] });

    useEffect(() => {
        let cancelled = false;
        API.get('/pachanga/showcase')
            .then(data => {
                if (cancelled || !data) return;
                setShowcase({
                    podium: Array.isArray(data.podium) ? data.podium : [],
                    nextMatches: Array.isArray(data.nextMatches) ? data.nextMatches : [],
                });
            })
            // La portada se sostiene sin estos datos: sin partidos ni podio, esas
            // dos secciones simplemente no salen.
            .catch(() => {});
        return () => { cancelled = true; };
    }, []);

    const goLogin = () => nav('/login');
    const fanScale = isMobile ? 0.72 : 1;
    const podium = PODIUM_ORDER
        .map(rank => showcase.podium.find(p => p.rank === rank))
        .filter(Boolean);

    return (
        <MotionConfig reducedMotion="user">
            {/* `clip` y no `hidden`: con `hidden` la cabecera dejaría de quedarse arriba. */}
            <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas text-ink">
                {/* ── Cabecera ── */}
                <header className="sticky top-0 z-50 flex h-16 items-center justify-between gap-4 border-b-2 border-edge bg-card px-4 md:px-6">
                    <BrandMark logoWidth={100} crestSize={36} onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })} />
                    {!isMobile && (
                        <nav aria-label="Portada" className="flex gap-1">
                            <Button variant="ghost" onClick={() => scrollTo('novedades')}>Novedades</Button>
                            <Button variant="ghost" onClick={() => scrollTo('como-se-juega')}>Cómo se juega</Button>
                            <Button variant="ghost" onClick={() => scrollTo('puntuacion')}>Puntuación</Button>
                            {podium.length > 0 && (
                                <Button variant="ghost" onClick={() => scrollTo('podio')}>Hall of Flame</Button>
                            )}
                        </nav>
                    )}
                    <Button variant="primary" icon={<User size={16} />} onClick={goLogin}>
                        Iniciar sesión
                    </Button>
                </header>

                <main className="mx-auto mb-14 flex w-full max-w-[1120px] flex-col gap-12 px-4 pt-8 md:gap-16 md:px-6 md:pt-14">
                    {/* ── Hero ── */}
                    <section className="relative isolate grid items-center gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,13fr)_minmax(0,11fr)]">
                        {/* Círculos planos de fondo, de los colores de las pegatinas. */}
                        <span aria-hidden="true" className="absolute -right-24 -top-40 -z-10 size-[380px] rounded-full bg-accent/15" />
                        <span aria-hidden="true" className="absolute -bottom-28 -left-40 -z-10 size-72 rounded-full bg-primary/15" />

                        <motion.div className="min-w-0" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                            {/* La píldora de «Nuevo» encima del título: lleva a las novedades. */}
                            <button
                                type="button"
                                onClick={() => scrollTo('novedades')}
                                className="pg-focus group mb-5 inline-flex min-h-9 cursor-pointer items-center gap-2.5 rounded-full border-0 bg-key py-1 pl-1 pr-3.5 text-sm font-semibold text-ink shadow-key active:translate-y-1 active:shadow-none pointer-coarse:min-h-11"
                            >
                                <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-primary">Nuevo</span>
                                Cartas, duelos y pachanguitas
                                <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
                            </button>
                            <h1 className="pg-title mb-5 text-[clamp(34px,5vw,56px)] leading-[1.05]">
                                La porra del competitivo <span className="text-primary-ink">de toda la vida</span>
                            </h1>
                            <p className="m-0 mb-7 max-w-[50ch] text-[17px] leading-relaxed text-ink-soft">
                                Cada semana predices quién gana los partidos de LEC, First Stand, MSI y el Mundial, y por cuánto.
                                Los plenos dan puntos, las rachas dan más, y al final del año alguien entra en el Hall of Flame.
                            </p>
                            <div className="flex flex-wrap gap-3">
                                <Button variant="primary" size="lg" iconRight={<ArrowRight size={18} />} onClick={goLogin}>Iniciar sesión</Button>
                                <Button size="lg" onClick={() => scrollTo('como-se-juega')}>Cómo se juega</Button>
                            </div>
                            <p className="m-0 mt-4 text-sm italic text-ink-soft">
                                Los registros están cerrados actualmente. Contacta con un administrador.
                            </p>
                        </motion.div>

                        <motion.div
                            role="img"
                            aria-label="Ejemplo de cuatro predicciones: un fallo, una pendiente, un acierto y un pleno"
                            className="group relative flex h-[210px] min-w-0 items-center justify-center md:h-[250px]"
                            initial={{ opacity: 0, scale: 0.92, rotate: -3 }}
                            animate={{ opacity: 1, scale: 1, rotate: 0 }}
                            transition={{ duration: 0.6, delay: 0.15, ease: 'easeOut' }}
                        >
                            {EXAMPLE_PICKS.map((p, i) => {
                                const x = p.x * fanScale;
                                return (
                                    <div
                                        key={p.match}
                                        className={cx(
                                            `pg-tone-${p.tone}`,
                                            'pg-card absolute flex min-h-[124px] w-24 flex-col items-center justify-center gap-2 border-(--tone) bg-[color-mix(in_srgb,var(--tone)_14%,var(--pg-card))] px-2 py-3 md:min-h-[150px] md:w-[118px]',
                                            '[transform:var(--rest)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:[transform:var(--spread)]',
                                            'motion-reduce:transition-none motion-reduce:group-hover:[transform:var(--rest)]',
                                        )}
                                        style={{
                                            zIndex: i + 1,
                                            '--rest': `translate(${x}px, ${p.y}px) rotate(${p.r}deg)`,
                                            '--spread': `translate(${x * 1.25}px, ${p.y - 8}px) rotate(${p.r * 1.2}deg)`,
                                        }}
                                    >
                                        <span className="text-[10px] font-extrabold tracking-[0.04em] text-ink-soft">{p.match}</span>
                                        <span className="pg-title text-xl leading-none md:text-2xl">{p.pick}</span>
                                        <span className="text-base font-extrabold leading-none tabular-nums text-(--tone)">{p.score}</span>
                                    </div>
                                );
                            })}
                            {/* La pegatina de «¡Pleno!». Va torcida a propósito. */}
                            <span className="absolute right-2 top-0 z-10 rotate-9 whitespace-nowrap rounded-full border-2 border-on-accent bg-accent px-3.5 py-1.5 text-sm font-extrabold text-on-accent md:right-[calc(50%-190px)]">
                                ¡Pleno! +{MATCH_POINTS.winner + MATCH_POINTS.exactBO3}
                            </span>
                        </motion.div>
                    </section>

                    {/* ── Novedades: cartas, duelos, pachanguitas, cofres y tienda ── */}
                    <LandingNews onJoin={goLogin} />

                    {/* ── Así es por dentro ── */}
                    <motion.section {...reveal} id="por-dentro" className={SECTION}>
                        <StickerTitle size="lg" className="mb-6">Así es por dentro</StickerTitle>
                        <ScreenshotCarousel />
                    </motion.section>

                    {/* ── Próximos partidos ── */}
                    {showcase.nextMatches.length > 0 && (
                        <motion.div {...reveal} className="min-w-0">
                            <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-ink-soft">Se juega pronto</span>
                            <div className="-mt-2 flex gap-3 overflow-x-auto px-1 pb-2 pt-[18px] [scrollbar-width:none]">
                                {showcase.nextMatches.map(m => (
                                    <MatchCard key={m.id} match={m} onClick={goLogin} />
                                ))}
                            </div>
                        </motion.div>
                    )}

                    {/* ── Cómo se juega ── */}
                    <motion.section {...reveal} id="como-se-juega" className={SECTION}>
                        <StickerTitle size="lg" className="mb-6">Cómo se juega</StickerTitle>
                        <ol className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
                            {STEPS.map((s, i) => (
                                <li key={s.title} className="pg-card pg-card-hover relative flex flex-col gap-3 overflow-hidden p-5">
                                    {/* El número grande y desvaído del fondo: es el orden real de los pasos. */}
                                    <span aria-hidden="true" className="pg-title pointer-events-none absolute -bottom-4 right-3 select-none text-8xl leading-none text-ink/7">{i + 1}</span>
                                    <span className={cx('grid size-11 place-items-center rounded-[12px] border-2 border-edge', s.tone)}>
                                        <s.Icon size={20} aria-hidden="true" />
                                    </span>
                                    <span className="relative text-lg font-bold">{s.title}</span>
                                    <span className="relative text-[15px] text-ink-soft">{s.text}</span>
                                </li>
                            ))}
                        </ol>
                    </motion.section>

                    {/* ── Puntuación ── */}
                    <motion.section {...reveal} id="puntuacion" className={SECTION}>
                        <StickerTitle size="lg" className="mb-6">Lo que vale cada cosa</StickerTitle>
                        <ul className="m-0 grid list-none grid-cols-2 gap-4 p-0 lg:grid-cols-3">
                            {POINTS.map(p => (
                                <li key={p.label} className="pg-card pg-card-hover flex flex-col gap-2 p-4">
                                    <span className={cx('pg-title text-3xl leading-none tabular-nums', p.color)}>{p.value}</span>
                                    <span className="text-sm text-ink-soft">{p.label}</span>
                                </li>
                            ))}
                        </ul>
                    </motion.section>

                    {/* ── Podio ── */}
                    {podium.length > 0 && (
                        <motion.section {...reveal} id="podio" className={cx(SECTION, 'grid items-center gap-x-8 gap-y-6 md:grid-cols-[minmax(0,10fr)_minmax(0,14fr)]')}>
                            <div>
                                <StickerTitle size="lg">Hall of Flame</StickerTitle>
                                <p className="m-0 mt-5 max-w-[40ch] text-[15px] text-ink-soft">
                                    Los que más Pachangas han ganado. Su nombre se queda aquí para siempre.
                                </p>
                            </div>
                            <div className="grid grid-cols-3 items-end gap-2.5 pt-2">
                                {podium.map(p => (
                                    <div key={p.rank} className="flex min-w-0 flex-col items-center gap-2">
                                        <Avatar src={getAvatarSrc(p.logo_url)} name={p.username} size={p.rank === 1 ? 64 : 52} className={PODIUM_RING[p.rank]} />
                                        <span className="max-w-full truncate font-bold">{p.username}</span>
                                        <Tag tone="legendario">{p.titles} {p.titles === 1 ? 'título' : 'títulos'}</Tag>
                                        <div className={cx('pg-title flex w-full justify-center rounded-t-[12px] border-2 border-b-0 border-edge pt-2.5 text-2xl text-on-rank', PODIUM_STEP[p.rank])}>
                                            {p.rank}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </motion.section>
                    )}

                    {/* ── Cierre ── */}
                    <motion.div {...reveal}>
                        <div className="pg-card flex flex-wrap items-center justify-between gap-5 px-5 py-6 md:px-7 md:py-8">
                            <div>
                                <h3 className="pg-title text-2xl">¿Te crees que sabes más que Guille?</h3>
                                <p className="m-0 mt-1.5 text-[15px] text-ink-soft">
                                    Pide tu cuenta a un administrador y demuéstralo cada semana.
                                </p>
                            </div>
                            <Button variant="primary" size="lg" iconRight={<ArrowRight size={18} />} onClick={goLogin}>Iniciar sesión</Button>
                        </div>
                    </motion.div>
                </main>

                <Footer />
            </div>
        </MotionConfig>
    );
}
