import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, VolumeX } from 'lucide-react';
import { RARITY_LABEL } from '../../../utils/cards';
import { Button } from '../../ui';
import { T, V, W, Y } from '../sticker';
import { ChestPart } from './Chest';
import { isSoundOn, revealSound, setSoundOn, stepSound } from './chestSound';
import '../css/chest-opening.css';

/** Las rarezas en orden y el color que toma la escena en cada una. */
const RARITIES = ['comun', 'poco', 'raro', 'epico', 'leg'];
const GEM = { comun: '#d7d2e4', poco: '#6ee7a8', raro: '#7cc4ff', epico: '#c3a4ff', leg: '#ffc83d' };

const STEP = 540; // lo que dura cada golpe

/** El estallido de cómic de detrás del premio (560×560). */
const POW = `M${Array.from({ length: 32 }, (_, i) => {
    const r = i % 2 ? 172 : i % 4 ? 236 : 268;
    const g = (i * Math.PI) / 16;
    return `${(280 + Math.cos(g) * r).toFixed(1)} ${(280 + Math.sin(g) * r).toFixed(1)}`;
}).join('L')}Z`;

const wait = (ms) => new Promise(done => setTimeout(done, ms));
const animate = (el, frames, options) => el.animate(frames, { easing: 'cubic-bezier(.2,.9,.3,1)', ...options });

/** Un golpe del cofre: se encoge, salta y cae, más fuerte en cada rareza. */
function hit(chest, i) {
    const g = 2 + i * 1.5;
    animate(chest, [
        { transform: 'none' },
        { transform: `scale(${1.05 + i * 0.01}, ${0.93 - i * 0.01})`, offset: 0.18 },
        { transform: `translateY(${-8 - i * 5}px) rotate(${-g}deg)`, offset: 0.42 },
        { transform: `translateY(0) rotate(${g}deg)`, offset: 0.68 },
        { transform: 'none' },
    ], { duration: 520 });
    chest.querySelectorAll('.gema').forEach(el => animate(el, [{ transform: 'scale(1.4)' }, { transform: 'none' }], { duration: 380 }));
}

/** La tapa sale por los aires, estalla el fondo, sube el premio y cae el confeti. */
function burst(stage, level) {
    const $ = (s) => stage.querySelector(s);
    animate($('.co-chest'), [{ transform: 'scale(1.12, .82)' }, { transform: 'scale(.95, 1.08)', offset: 0.35 }, { transform: 'none' }], { duration: 420 });
    animate($('.chest-tapa'), [
        { opacity: 1, visibility: 'visible', transform: 'none' },
        { opacity: 1, visibility: 'visible', transform: 'translate(120px, -330px) rotate(38deg)', offset: 0.45, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { opacity: 1, visibility: 'visible', transform: 'translate(300px, 320px) rotate(150deg)' },
    ], { duration: 1050 });
    animate($('.co-pow'), [
        { opacity: 1, transform: 'scale(.15) rotate(-30deg)' },
        { opacity: 1, transform: 'scale(1.12) rotate(12deg)', offset: 0.55 },
        { opacity: 1, transform: 'rotate(8deg)' },
    ], { duration: 480 });
    animate($('.co-prize'), [
        { opacity: 0, transform: 'translateY(170px) scale(.35) rotate(-14deg)' },
        { opacity: 1, transform: 'translateY(-18px) scale(1.06) rotate(3deg)', offset: 0.6 },
        { opacity: 1, transform: 'rotate(-2deg)' },
    ], { duration: 720, delay: 90, fill: 'backwards' });

    const colors = [GEM[RARITIES[level]], T, Y, W, V];
    for (let i = 0; i < 14 + level * 8; i++) {
        const bit = document.createElement('i');
        const g = Math.random() * 2 * Math.PI;
        const d = 150 + Math.random() * 260;
        const x = Math.cos(g) * d * 1.25;
        const y = Math.sin(g) * d * 0.8 - 70;
        bit.style.background = colors[i % 5];
        if (i % 3 === 0) bit.style.borderRadius = '50%';
        $('.co-confetti').append(bit);
        animate(bit, [
            { opacity: 1, transform: 'none' },
            { opacity: 1, transform: `translate(${x}px, ${y}px) rotate(${g * 200}deg)`, offset: 0.5 },
            { opacity: 0, transform: `translate(${x * 1.15}px, ${y + 230}px) rotate(${g * 420}deg)` },
        ], { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.15,.7,.5,1)' }).onfinish = () => bit.remove();
    }
}

/**
 * La apertura de un cofre a pantalla completa:
 *
 * 1. Al pulsar, el cofre da golpes en gris mientras el servidor tira el dado.
 * 2. Con la rareza ya sabida, cada golpe sube de color (gris, verde, azul, morado,
 *    dorado) hasta la que ha tocado, con la etiqueta, la gema y un sonido más épico.
 * 3. Se aplasta, la tapa sale por los aires, estalla el fondo y sube el premio.
 *
 * Con «reducir movimiento», el premio sale directo.
 *
 * @param {Object} props
 * @param {string} props.chestName
 * @param {Object|null} props.prize - El premio (de POST /chests/open); null mientras se tira.
 * @param {React.ReactNode} props.prizeCard - El premio dibujado como carta.
 * @param {string|null} props.note - La línea de debajo («Va a tu mano…»).
 * @param {Function} props.onClose
 * @param {Function} [props.onAgain] - Si se puede abrir otro.
 */
export default function ChestOpening({ chestName, prize, prizeCard, note, onClose, onAgain }) {
    const [step, setStep] = useState(0);
    const [phase, setPhase] = useState('charging'); // charging → open → idle
    const [sound, setSound] = useState(isSoundOn());
    const stage = useRef(null);
    const prizeRef = useRef(prize);
    useEffect(() => { prizeRef.current = prize; }, [prize]);

    useEffect(() => {
        let gone = false;
        const quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        (async () => {
            const chest = stage.current.querySelector('.co-chest');
            // En gris, hasta que conteste el servidor; luego, un golpe por rareza.
            for (let i = 0; !prizeRef.current || i <= RARITIES.indexOf(prizeRef.current.rarity);) {
                const known = prizeRef.current;
                if (!quick) {
                    setStep(i);
                    if (known || i === 0) stepSound(i);
                    hit(chest, i);
                }
                await wait(quick ? 50 : STEP);
                if (gone) return;
                if (known || prizeRef.current) i++;
            }
            const level = RARITIES.indexOf(prizeRef.current.rarity);
            setStep(level);
            if (!quick) {
                animate(chest, [{ transform: 'none' }, { transform: 'scale(1.12, .82)' }], { duration: 260, easing: 'ease-in' });
                await wait(250);
                if (gone) return;
                revealSound(level);
                burst(stage.current, level);
            }
            setPhase('open');
            await wait(quick ? 0 : 900);
            if (!gone) setPhase('idle');
        })();
        return () => { gone = true; };
    }, []);

    // Esc cierra cuando ya se ve el premio.
    useEffect(() => {
        if (phase !== 'idle') return undefined;
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [phase, onClose]);

    const toggleSound = () => { const on = !sound; setSound(on); setSoundOn(on); };
    const rarity = RARITIES[step];

    return createPortal(
        <div
            ref={stage}
            className={`co${phase === 'charging' ? '' : ' open'}`}
            role="dialog"
            aria-modal="true"
            aria-label={chestName}
            style={{ '--gem': GEM[rarity] }}
        >
            <svg className="co-pow" viewBox="0 0 560 560" aria-hidden="true">
                <path d={POW} className="co-pow-out" />
                <path d={POW} transform="translate(50.4 50.4) scale(.82)" className="co-pow-in" />
            </svg>

            <div className="co-head">
                <span key={rarity} className="co-level">{RARITY_LABEL[rarity]}</span>
                <span className="co-name">{chestName}</span>
            </div>
            <button type="button" className="pg-focus absolute right-[max(16px,env(safe-area-inset-right,0px))] top-[max(16px,env(safe-area-inset-top,0px))] z-10 grid size-11 cursor-pointer place-items-center rounded-full border-2 border-edge bg-card text-ink hover:bg-raised" onClick={toggleSound} aria-label={sound ? 'Quitar el sonido' : 'Poner el sonido'} title={sound ? 'Quitar el sonido' : 'Poner el sonido'}>
                {sound ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
            </button>

            <div className="co-chest">
                <div className="co-shadow" />
                <ChestPart part="fondo" />
                <div className="co-prize">{phase !== 'charging' && prizeCard}</div>
                <ChestPart part="caja" />
                <ChestPart part="tapa" />
            </div>
            <div className="co-confetti" aria-hidden="true" />

            {phase === 'idle' && prize && (
                <div className="co-info" aria-live="polite">
                    <b className="co-label">{prize.label}{prize.guaranteed ? ' · por la garantía' : ''}</b>
                    {note && <span className="text-sm text-ink-soft">{note}</span>}
                    <div className="mt-2 flex gap-3">
                        <Button variant="primary" onClick={onClose} autoFocus>Vale</Button>
                        {onAgain && <Button onClick={onAgain}>Abrir otro</Button>}
                    </div>
                </div>
            )}
        </div>,
        document.body,
    );
}
