/**
 * Las piezas con las que se dibujan los cromos (cards/cromos.js), el cofre
 * (chests/Chest.jsx) y los banners (cosmetics/bannerArt.js). Dibujo propio en SVG: cada
 * función devuelve el texto del SVG.
 */

/** Los colores fijos: un cromo o un banner es un dibujo y se ve igual en todos los temas. */
export const K='#17151f',W='#fff6e3',Y='#ffc83d',T='#ff5a3c',G='#6ee7a8',B='#7cc4ff',V='#c3a4ff';
// Fondos de cromo (200×160): rayos, puntos y colina con sol.
export const burst=(a,b)=>`<rect width="200" height="160" fill="${a}"/><g fill="${b}">${Array.from({length:12},(_,i)=>`<path d="M100 85 L${100+260*Math.cos(i*Math.PI/6)} ${85+260*Math.sin(i*Math.PI/6)} L${100+260*Math.cos(i*Math.PI/6+.26)} ${85+260*Math.sin(i*Math.PI/6+.26)}Z"/>`).join('')}</g>`;
export const dots=(a,b)=>`<rect width="200" height="160" fill="${a}"/><g fill="${b}">${Array.from({length:40},(_,i)=>`<circle cx="${(i%8)*28+(i>>3)%2*14}" cy="${(i>>3)*36+8}" r="${9-(i>>3)*1.5}"/>`).join('')}</g>`;
export const hill=(a,b,c)=>`<rect width="200" height="160" fill="${a}"/><circle cx="152" cy="42" r="26" fill="${c}"/><path d="M0 122q50-34 100-8t100-12v58H0z" fill="${b}"/>`;
/** Una figura de pegatina: contorno crema por fuera y línea negra por dentro. */
export const st=(s,w=4)=>`<g stroke-linejoin="round" stroke-linecap="round"><g stroke="${W}" stroke-width="${w+9}" fill="none">${s.replace(/ (fill|stroke|stroke-width)="[^"]*"/g,'')}</g><g stroke="${K}" stroke-width="${w}">${s}</g></g>`;
/** Texto gordo dentro del dibujo. */
export const tx=(x,y,s,z=24,f=K)=>`<text x="${x}" y="${y}" font-family="Archivo Black,Arial Black,sans-serif" font-size="${z}" text-anchor="middle" fill="${f}">${s}</text>`;
export const flame=(x,y,s,c=T)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 0c-22-4-26-26-14-42 2 8 7 10 9 8-3-16 4-28 14-36 0 18 20 26 20 46 0 14-12 24-29 24z" fill="${c}"/>`;
/** Trazo de los banners. */
export const sb=`stroke="${K}" stroke-linejoin="round" stroke-linecap="round"`;
/** Reparte n cosas al azar, siempre igual (no cambia al repintar). */
export const rnd=(n,fn)=>{let z=7;const r=()=>(z=(z*16807)%2147483647)/2147483647;return Array.from({length:n},(_,i)=>fn(r(),r(),i,r())).join('')};
