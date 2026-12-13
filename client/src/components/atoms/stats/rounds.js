/**
 * Lo que cada uno hizo jornada a jornada, sacado de la progresión de /stats/overview.
 *
 * El servidor manda el acumulado; aquí se deshace en puntos por jornada y se calcula lo que
 * preguntan las vistas: racha, jornadas ganadas, regularidad y puesto en cada momento. Con
 * la Pachanga entera, cada «jornada» es una competición.
 */

/** Cuántas jornadas cuentan para «las últimas». */
export const LAST = 3;

export const nf = (n, d = 0) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });

const sum = (a) => a.reduce((x, y) => x + y, 0);
export const mean = (a) => (a.length ? sum(a) / a.length : 0);

/**
 * @param {{axis: string, labels: string[], series: Array<{user: Object, cumulative: number[]}>}} progression
 * @returns {{unit: string, units: string, labels: string[], rows: Array<Object>, byId: Object}}
 *   `rows`, una por jugador: { user, pts, cum, rank, place, last, won, spread }. `rank` es el
 *   puesto en la general tras cada jornada; `place`, el de esa jornada suelta. `last` y `spread`
 *   son null si aún hay pocas jornadas para que digan algo, y siempre entre competiciones:
 *   una LEC reparte cien puntos y un MSI diez, así que una media de las dos no dice nada.
 */
export function buildRounds(progression) {
    const { axis, labels = [], series = [] } = progression || {};
    const raw = series.map(s => s.cumulative.map((v, i) => v - (i ? s.cumulative[i - 1] : 0)));
    // Las que aún no han repartido un punto no son una jornada jugada.
    const keep = labels.map((_, i) => i).filter(i => raw.some(p => p[i] !== 0));
    const n = keep.length;
    const even = axis !== 'league';

    const rows = series.map((s, k) => ({
        user: s.user,
        pts: keep.map(i => raw[k][i]),
        cum: keep.map(i => s.cumulative[i]),
    }));
    const top = keep.map((_, j) => Math.max(...rows.map(r => r.pts[j])));
    const order = keep.map((_, j) => [...rows].sort((a, b) => b.cum[j] - a.cum[j] || a.user.id - b.user.id));

    rows.forEach(r => {
        const m = mean(r.pts);
        r.rank = order.map(o => o.indexOf(r) + 1);
        r.place = r.pts.map((v, j) => 1 + rows.filter(o => o.pts[j] > v).length);
        r.won = r.pts.filter((v, j) => v === top[j]).length;
        r.last = even && n > LAST ? mean(r.pts.slice(-LAST)) : null;
        r.spread = even && n >= LAST ? Math.sqrt(mean(r.pts.map(v => (v - m) ** 2))) : null;
    });

    return {
        unit: axis === 'league' ? 'competición' : 'jornada',
        even,
        units: axis === 'league' ? 'competiciones' : 'jornadas',
        labels: keep.map(i => labels[i]),
        rows,
        byId: Object.fromEntries(rows.map(r => [r.user.id, r])),
    };
}

/** Puesto compartido: los empatados a puntos van en el mismo. */
export const placeOf = (players, player) => 1 + players.filter(p => p.pointsOfficial > player.pointsOfficial).length;
