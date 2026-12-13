import React from 'react';
import { K, W, Y } from '../sticker';
import '../css/chest-opening.css';

/**
 * El cofre de la Pachanga: rojo, con cantoneras doradas y una gema. Dibujo propio en SVG
 * (300×260), en tres piezas para la apertura: el fondo (lo de dentro), la caja y la tapa.
 * Los rojos (`--m1`, `--m2`, `--m3`) y el color de la gema y los LED (`--gem`, el de cada
 * paso de la apertura) están en css/chest-opening.css.
 */
const sil=d=>`<path d="${d}" fill="${W}" stroke="${W}" stroke-width="18" stroke-linejoin="round"/>`;
const k5=`stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const bD='M34 126H266V208L246 228H54L34 208Z',lD='M34 122V74L66 36H234L266 74V122Z';
const PARTS = {
    fondo: `<path d="M40 98H260V150H40Z" fill="${K}"/><path d="M54 110H246V150H54Z" fill="var(--gem)"/>`,
    caja: sil(bD)+sil('M62 226h36v14H62zM202 226h36v14h-36z')+`<path d="M62 222h36v18H62zM202 222h36v18h-36z" fill="${Y}" ${k5}/><path d="${bD}" fill="var(--m1)"/><path d="M34 126H266V142H34z" fill="var(--m3)"/><path d="M34 204V208L54 228H246L266 208V204z" fill="var(--m3)"/><g fill="var(--m3)">${Array.from({length:24},(_,i)=>`<circle cx="${262-(i%6)*9-(i/6|0)%2*4.5}" cy="${199-(i/6|0)*9}" r="${3.6-(i%6)*.5}"/>`).join('')}</g><path d="${bD}" fill="none" ${k5}/><path d="M34 182V208L54 228H80Z" fill="${Y}" ${k5}/><path d="M266 182V208L246 228H220Z" fill="${Y}" ${k5}/><rect x="52" y="150" width="13" height="38" rx="6" fill="var(--gem)" ${k5}/><rect x="235" y="150" width="13" height="38" rx="6" fill="var(--gem)" ${k5}/><path d="M80 158h14M80 172h14M206 158h14M206 172h14" ${k5}/><path d="M122 138H178L202 178 178 218H122L98 178Z" fill="${W}" ${k5}/><g class="gema"><path d="M150 147L178 178 150 209 122 178Z" fill="var(--gem)" ${k5}/><path d="M150 153V178H128Z" fill="#fff" opacity=".7"/><path d="M150 203V178H172Z" fill="${K}" opacity=".28"/></g>`,
    tapa: sil(lD)+`<path d="${lD}" fill="var(--m1)"/><path d="M66 36H234L218 62H82Z" fill="var(--m2)"/><path d="M34 104H266V122H34Z" fill="var(--m3)"/><path d="M196 62h22l-34 42h-22z" fill="#fff" opacity=".16"/><path d="${lD}" fill="none" ${k5}/><path d="M66 36L82 62H218L234 36" fill="none" ${k5}/><path d="M34 98V74L66 36H82Z" fill="${Y}" ${k5}/><path d="M266 98V74L234 36H218Z" fill="${Y}" ${k5}/><path d="M118 72L150 95 182 72" fill="none" stroke="${K}" stroke-width="21" stroke-linejoin="round" stroke-linecap="round"/><path d="M118 72L150 95 182 72" fill="none" stroke="${Y}" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/><rect x="66" y="107" width="168" height="11" rx="5.5" fill="var(--gem)" stroke="${K}" stroke-width="4"/><path d="M32 121H268V129H32z" fill="${K}"/>`,
};

/** Una pieza del cofre: 'fondo' | 'caja' | 'tapa'. */
export function ChestPart({ part }) {
    return <svg className={`chest-${part}`} viewBox="0 0 300 260" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PARTS[part] }} />;
}

/** El cofre cerrado y quieto. `width`, en píxeles. */
export default function Chest({ width = 100 }) {
    return <svg className="chest" width={width} viewBox="18 18 264 232" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PARTS.caja + PARTS.tapa }} />;
}
