import React from 'react';
import { motion } from 'framer-motion';
import { Swords } from 'lucide-react';
import { CardEmblem } from '../cards/CardArt';
import { CoinIcon } from '../CoinBalance';
import EsportsChest, { EsportsChestDefs } from '../chests/EsportsChest';
import { Banner } from '../cosmetics/Banner';
import { CosmeticFrame, CosmeticName, CosmeticTitle } from '../cosmetics/Cosmetic';
import ScreenshotCarousel, { NEW_SHOTS } from '../ScreenshotCarousel';
import { Button, StickerTitle, cx } from '../../ui';
import '../css/landing-news.css';

/**
 * Las cinco cartas del abanico. Los emblemas son los de las cartas de verdad; los
 * textos, los cortos de la mano.
 */
const FAN = [
    { key: 'escudo', label: 'Escudo', rarity: 'raro', tag: 'Rara', text: 'Un fallo no rompe tu pleno.' },
    { key: 'gafe', label: 'Gafe', rarity: 'raro', tag: 'Rara', text: 'Si tu rival falla, pierde 2.' },
    { key: 'doble', label: 'Doble', rarity: 'epico', tag: 'Épica', text: 'Dobla un partido (hasta +5).' },
    { key: 'robo', label: 'Robo', rarity: 'raro', tag: 'Rara', text: 'Si le ganas la jornada, le quitas 1.' },
    { key: 'espejo', label: 'Espejo', rarity: 'epico', tag: 'Épica', text: 'Te echan un castigo: rebota.' },
];

/** Lo que se gana con pachanguitas (server/utils/coinRewards.js). */
const EARN = [
    { n: '+3', what: 'jornada completa' },
    { n: '+3', what: 'cada pleno' },
    { n: '+5', what: 'racha de 3 jornadas' },
    { n: '+1', what: 'entrar al día' },
];

/** Las probabilidades del cofre, tal cual las enseña la tienda (server/utils/chests.js). */
const ODDS = [
    { color: 'bg-rar-comun', pct: 60, label: 'Común' },
    { color: 'bg-rar-poco', pct: 25, label: 'Poco común' },
    { color: 'bg-rar-raro', pct: 11, label: 'Raro' },
    { color: 'bg-rar-epico', pct: 3.5, label: 'Épico' },
    { color: 'bg-rar-leg', pct: 0.5, label: 'Legendario' },
];

const tileIn = (i) => ({
    initial: { opacity: 0, y: 28 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-40px' },
    transition: { duration: 0.5, delay: i * 0.08, ease: 'easeOut' },
});

/** La etiqueta, el título y el contenido de cada novedad. */
function Copy({ kicker, title, className, children }) {
    return (
        <div className={cx('flex min-w-0 flex-col items-start gap-2', className)}>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-primary-ink">{kicker}</span>
            <h3 className="pg-title text-xl">{title}</h3>
            {children}
        </div>
    );
}

const TILE = 'pg-card relative flex min-w-0 flex-col gap-4 overflow-hidden p-5';
const BODY = 'm-0 text-[14.5px] leading-normal text-ink-soft';

/** Una carta del abanico: entra repartida desde abajo y se abre al pasar el ratón. */
function FanCard({ card, i }) {
    const off = i - (FAN.length - 1) / 2;
    return (
        <motion.div
            className="absolute left-1/2 top-[18px] -ml-16 w-32"
            style={{ '--off': off, zIndex: 10 - Math.abs(off) }}
            initial={{ opacity: 0, y: 160 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ type: 'spring', stiffness: 140, damping: 16, delay: 0.15 + i * 0.09 }}
        >
            <div className={cx('lnew-card', `pg-tone-${card.rarity}`)}>
                <span className="flex w-full items-center justify-between text-[10px] font-extrabold uppercase tracking-[0.06em] text-(--tone)">
                    {card.tag}
                    <span className="size-2 rotate-45 bg-(--tone)" />
                </span>
                <CardEmblem cardKey={card.key} />
                <b className="pg-title text-base">{card.label}</b>
                <p className="m-0 text-[11px] leading-snug text-ink-soft">{card.text}</p>
            </div>
        </motion.div>
    );
}

const POP = 'lnew-pop pointer-events-none absolute z-20 rounded-full border-2 border-canvas px-2.5 py-1 text-lg font-extrabold leading-none text-canvas';

/**
 * Las novedades de la portada: cartas, duelos, pachanguitas, cofres y la tienda,
 * cada una con una muestra viva hecha con las mismas piezas que la web (no son
 * vídeos ni GIFs), y debajo el carrusel con las capturas de esas pantallas.
 *
 * Solo transform y opacity en las animaciones (css/landing-news.css); con «reducir
 * movimiento», quietas.
 *
 * @param {Object} props
 * @param {Function} props.onJoin - Lleva a iniciar sesión.
 */
export default function LandingNews({ onJoin }) {
    return (
        <section id="novedades" className="flex min-w-0 scroll-mt-20 flex-col gap-7">
            <motion.div className="flex max-w-[64ch] flex-col items-start" {...tileIn(0)}>
                <span className="mb-3 text-xs font-extrabold uppercase tracking-[0.08em] text-primary-ink">
                    Nuevo en la Pachanga
                </span>
                <StickerTitle size="lg" className="mb-4">Acertar ya no es suficiente</StickerTitle>
                <p className="m-0 text-base leading-relaxed text-ink-soft">
                    Cartas que te suman puntos o se los quitan a otro, duelos uno contra uno, una moneda propia,
                    cofres y una tienda para presumir. Todo dentro de tus ligas, y sin dinero real.
                </p>
            </motion.div>

            <div className="grid gap-4 min-[681px]:grid-cols-2 lg:grid-cols-6">
                {/* ── Cartas ── */}
                <motion.article className={cx(TILE, 'group min-[681px]:col-span-2 min-[681px]:flex-row min-[681px]:items-center lg:col-span-4')} {...tileIn(0)}>
                    <Copy kicker="Cartas" title="Juega tus cartas" className="min-[681px]:w-[34%] min-[681px]:shrink-0">
                        <p className={BODY}>
                            Hasta 2 por jornada: dobla un partido, protege tu pleno, échale el Gafe al de al lado o
                            róbale un punto. Nadie ve tu carta hasta que empieza el partido.
                        </p>
                    </Copy>
                    <div
                        role="img"
                        aria-label="Cinco cartas: Escudo, Gafe, Doble, Robo y Espejo"
                        className="relative h-[270px] min-w-0 origin-top max-[680px]:-mb-8 max-[680px]:scale-[0.8] min-[681px]:flex-1"
                    >
                        {FAN.map((c, i) => <FanCard key={c.key} card={c} i={i} />)}
                        <span className={cx(POP, 'left-[calc(50%+10px)] top-0 bg-success')} aria-hidden="true">+5</span>
                        <span className={cx(POP, 'is-late left-[calc(50%-118px)] top-8 bg-danger')} aria-hidden="true">−2</span>
                    </div>
                </motion.article>

                {/* ── Duelos: la pantalla partida en pequeño ── */}
                <motion.article className={cx(TILE, 'lg:col-span-2')} {...tileIn(1)}>
                    <div aria-hidden="true" className="relative h-[150px] overflow-hidden rounded-[12px] bg-raised">
                        <span className="lnew-vs-half is-l bg-primary text-on-primary"><b className="pg-title text-xl">Tú</b></span>
                        <span className="lnew-vs-half is-r bg-accent text-on-accent"><b className="pg-title text-xl">Rival</b></span>
                        <span className="absolute inset-0 grid place-items-center">
                            <span className="lnew-vs-word pg-title rounded-[12px] border-2 border-edge bg-canvas px-3 py-1 text-3xl text-ink">VS</span>
                        </span>
                    </div>
                    <Copy kicker="Duelos" title="Reta a quien quieras">
                        <p className={BODY}>
                            Uno contra uno en la jornada: quien haga más puntos se lleva lo apostado, en puntos de liga o en pachanguitas.
                        </p>
                        <Button variant="primary" icon={<Swords size={16} />} onClick={onJoin} className="mt-1">Retar a alguien</Button>
                    </Copy>
                </motion.article>

                {/* ── Pachanguitas ── */}
                <motion.article className={cx(TILE, 'lg:col-span-2')} {...tileIn(2)}>
                    <div aria-hidden="true" className="relative grid h-[150px] place-items-center [perspective:600px]">
                        <span className="lnew-coin inline-flex"><CoinIcon size={84} /></span>
                        <span className="lnew-coin-shadow absolute bottom-3 h-2.5 w-[70px] rounded-full bg-ink/25" />
                    </div>
                    <Copy kicker="Pachanguitas" title="La moneda de la casa">
                        <ul className="m-0 grid w-full list-none grid-cols-2 gap-x-3.5 gap-y-1.5 p-0">
                            {EARN.map(e => (
                                <li key={e.what} className="flex min-w-0 items-baseline gap-1.5 text-[13.5px] text-ink-soft">
                                    <b className="text-base font-extrabold tabular-nums text-acierto">{e.n}</b>
                                    <span>{e.what}</span>
                                </li>
                            ))}
                        </ul>
                    </Copy>
                </motion.article>

                {/* ── Cofres ── */}
                <motion.article className={cx(TILE, 'lg:col-span-2')} {...tileIn(3)}>
                    <div aria-hidden="true" className="relative grid h-[150px] place-items-center">
                        <span className="lnew-chest-rays" />
                        <EsportsChestDefs />
                        <span className="lnew-chest relative inline-flex"><EsportsChest size={1.15} /></span>
                    </div>
                    <Copy kicker="Cofres" title="Ábrelo y cruza los dedos">
                        <div
                            role="img"
                            aria-label={ODDS.map(o => `${o.label} ${String(o.pct).replace('.', ',')} %`).join(', ')}
                            className="my-1 flex h-2.5 w-full gap-[3px]"
                        >
                            {ODDS.map(o => (
                                <span key={o.label} className={cx('basis-0 rounded-[3px]', o.color)} style={{ flexGrow: Math.max(o.pct, 2.5) }} />
                            ))}
                        </div>
                        <p className={BODY}>Probabilidades a la vista y un premio raro asegurado cada 10.</p>
                    </Copy>
                </motion.article>

                {/* ── Tienda y perfil: un perfil vestido ── */}
                <motion.article className={cx(TILE, 'min-[681px]:max-lg:col-span-2 lg:col-span-2')} {...tileIn(4)}>
                    <div aria-hidden="true" className="relative h-[150px] overflow-hidden rounded-[12px]">
                        <Banner id="banner_baron" className="cos-banner-bg" />
                        {/* Sobre el banner, que es oscuro en todos los temas: nombre y título con
                            los colores del tema oscuro. */}
                        <span data-theme="dark" className="absolute bottom-3.5 left-3.5 z-10 flex min-w-0 items-center gap-3">
                            <CosmeticFrame frame="frame_flame">
                                <span className="grid size-[52px] place-items-center rounded-full bg-card text-xl font-extrabold text-ink">P</span>
                            </CosmeticFrame>
                            <span className="flex min-w-0 flex-col gap-0.5 leading-tight">
                                <span className="text-[19px] font-extrabold"><CosmeticName color="color_arcoiris">Pachanguero</CosmeticName></span>
                                <CosmeticTitle title="Lo vi venir" style={{ fontSize: 12 }} />
                            </span>
                        </span>
                    </div>
                    <Copy kicker="Tienda" title="Que se note quién eres">
                        <p className={BODY}>
                            Banners animados, marcos, colores de nombre y títulos. El escaparate cambia cada semana.
                        </p>
                    </Copy>
                </motion.article>
            </div>

            <motion.div {...tileIn(0)} className="min-w-0">
                <ScreenshotCarousel shots={NEW_SHOTS} label="Pantallas nuevas" />
            </motion.div>
        </section>
    );
}
