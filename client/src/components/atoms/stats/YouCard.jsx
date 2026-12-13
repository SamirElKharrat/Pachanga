import React from 'react';
import { CircleAlert, Swords, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { cx } from '../../ui';
import { Cap, Panel } from './parts';
import { LAST, mean, nf, placeOf } from './rounds';

const puntos = (n) => `${nf(n)} ${Math.abs(n) === 1 ? 'punto' : 'puntos'}`;

/**
 * Las frases del resumen. Cada una sale solo si hay datos para que sea verdad.
 *
 * @param {boolean} mine - Si se habla de quien mira: «te saca», no «le saca».
 */
function sentences({ player, players, rounds, mine }) {
    const out = [];
    const row = rounds.byId[player.user.id];
    const others = players.filter(p => p.user.id !== player.user.id);
    const { unit, units, labels } = rounds;

    if (row && row.last !== null && others.length) {
        const windows = row.pts.slice(LAST - 1).map((_, i) => mean(row.pts.slice(i, i + LAST)));
        const rest = mean(others.map(p => rounds.byId[p.user.id].last));
        const own = mean(row.pts);
        const best = row.last > Math.max(...windows.slice(0, -1));
        const up = row.last >= own;
        out.push({
            icon: up ? TrendingUp : TrendingDown,
            tone: up ? 'bg-success' : 'bg-danger',
            title: best
                ? (mine ? 'Estás en tu mejor momento' : 'Está en su mejor momento')
                : `${mine ? 'Vienes' : 'Viene'} por ${up ? 'encima' : 'debajo'} de ${mine ? 'tu' : 'su'} media`,
            text: `${nf(row.last, 1)} puntos por ${unit} en las ${LAST} últimas. El resto hace ${nf(rest, 1)}.`,
        });
    }

    if (others.length) {
        const me = Math.round(player.accuracy * 100);
        const rest = Math.round(mean(others.map(p => p.accuracy)) * 100);
        out.push({
            icon: Target,
            tone: me >= rest ? 'bg-success' : 'bg-danger',
            title: `${mine ? 'Clavas' : 'Clava'} el marcador ${me === rest ? 'igual que' : me > rest ? 'más que' : 'menos que'} la media`,
            text: `El ${me} % de los partidos, frente al ${rest} % de los demás.`,
        });
    }

    const above = others.filter(p => p.pointsOfficial > player.pointsOfficial).sort((a, b) => a.pointsOfficial - b.pointsOfficial)[0];
    const rival = above || [...others].sort((a, b) => b.pointsOfficial - a.pointsOfficial)[0];
    if (rival) {
        const gap = Math.abs(rival.pointsOfficial - player.pointsOfficial);
        const his = rounds.byId[rival.user.id];
        const pace = row && row.last !== null ? row.last - his.last : null;
        const who = rival.user.username;
        out.push({
            icon: Swords,
            tone: 'bg-primary',
            title: gap === 0
                ? `${mine ? 'Vas' : 'Va'} empatado con ${who}`
                : above ? `${who} ${mine ? 'te' : 'le'} saca ${puntos(gap)}` : `${mine ? 'Le sacas' : 'Le saca'} ${puntos(gap)} a ${who}`,
            text: pace === null || Math.abs(pace) < 0.05
                ? `${nf(player.pointsOfficial)} frente a ${nf(rival.pointsOfficial)}.`
                : pace > 0
                    ? `En las ${LAST} últimas ${units}, ${mine ? 'haces' : 'hace'} ${nf(pace, 1)} más por ${unit}.`
                    : `En las ${LAST} últimas ${units}, ${who} hace ${nf(-pace, 1)} más por ${unit}.`,
        });
    }

    if (row && !rounds.even && row.pts.length > 1) {
        // Entre competiciones se compara el puesto, no los puntos: no reparten los mismos.
        const played = row.pts.map((pts, j) => ({ label: labels[j], pts, place: row.place[j] })).filter(x => x.pts > 0);
        const sorted = [...played].sort((a, b) => a.place - b.place || b.pts - a.pts);
        const best = sorted[0];
        const worst = sorted[sorted.length - 1];
        const line = (x) => `${mine ? 'Quedaste' : 'Quedó'} ${x.place}.º, con ${puntos(x.pts)}.`;
        if (best) out.push({ icon: TrendingUp, tone: 'bg-success', title: `${mine ? 'Tu' : 'Su'} mejor ${unit}: ${best.label}`, text: line(best) });
        if (worst && worst.place > best.place) out.push({ icon: CircleAlert, tone: 'bg-danger', title: `${mine ? 'Tu' : 'Su'} peor ${unit}: ${worst.label}`, text: line(worst) });
    }

    if (row && rounds.even && row.pts.length >= LAST) {
        const low = Math.min(...row.pts);
        const at = row.pts.lastIndexOf(low);
        const end = row.pts.length - 1;
        const from = row.rank[at];
        const to = row.rank[end];
        out.push({
            icon: CircleAlert,
            tone: 'bg-danger',
            title: `${mine ? 'Tu' : 'Su'} peor ${unit}: ${labels[at]}`,
            text: `${low === 0 ? 'Ni un punto' : puntos(low)}.${at === end ? '' : from === to
                ? ` ${mine ? 'Sigues' : 'Sigue'} en el mismo puesto que entonces, ${to}.º.`
                : ` Desde entonces, del ${from}.º al ${to}.º.`}`,
        });
    }
    return out;
}

/**
 * «Tú, en diez segundos»: el puesto, a quién tienes cerca y unas frases que dicen algo.
 *
 * @param {Object} props
 * @param {Object} props.player - El jugador que se mira, de /stats/players.
 * @param {Array<Object>} props.players - Todos, ordenados por puntos.
 * @param {Object} props.rounds - Salida de buildRounds.
 * @param {boolean} props.mine
 * @param {Function} props.onRival - Al pulsar a un vecino de la tabla.
 */
export default function YouCard({ player, players, rounds, mine, onRival }) {
    const at = players.findIndex(p => p.user.id === player.user.id);
    const near = players.slice(Math.max(0, at - 1), at + 2);
    const row = rounds.byId[player.user.id];
    const top = row ? Math.max(1, ...row.pts) : 1;

    return (
        <Panel className="grid gap-7 min-[761px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="min-w-0">
                <Cap className="!text-sm">{mine ? 'Vas' : `${player.user.username} va`}</Cap>
                <div className="pg-title text-[clamp(64px,10vw,112px)] leading-[0.95] text-ink">
                    {placeOf(players, player)}.º<small className="text-[0.34em]"> de {players.length}</small>
                </div>

                <ul className="m-0 mt-4 grid list-none gap-2 p-0">
                    {near.map(p => {
                        const self = p.user.id === player.user.id;
                        const line = (
                            <>
                                <span className="min-w-0 truncate">{placeOf(players, p)}.º {p.user.username}</span>
                                <span className="tabular-nums">{nf(p.pointsOfficial)}</span>
                            </>
                        );
                        const box = 'flex w-full items-center justify-between gap-3 rounded-[8px] px-3 py-2.5 text-sm';
                        return (
                            <li key={p.user.id}>
                                {self
                                    ? <div className={cx(box, 'bg-primary font-extrabold text-on-primary')}>{line}</div>
                                    : (
                                        <button type="button" title={`Cara a cara con ${p.user.username}`} onClick={() => onRival(p.user.id)} className={cx(box, 'pg-focus min-h-11 cursor-pointer border-0 bg-raised text-left font-body text-ink hover:underline')}>
                                            {line}
                                        </button>
                                    )}
                            </li>
                        );
                    })}
                </ul>

                {row && row.pts.length > 1 && (
                    <>
                        <Cap className="mt-5">{mine ? 'Tus' : 'Sus'} puntos en cada {rounds.unit}</Cap>
                        <ol className="m-0 mt-1.5 flex h-[92px] list-none items-end gap-1.5 p-0">
                            {row.pts.map((v, j) => (
                                <li key={rounds.labels[j]} title={`${rounds.labels[j]}: ${puntos(v)}`} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center text-[11px] font-bold tabular-nums text-ink-soft">
                                    {v}
                                    <i
                                        aria-hidden="true"
                                        className={cx('mt-0.5 block min-h-1 rounded-t-[4px]', j === row.pts.length - 1 ? 'bg-primary' : 'bg-chart-ref')}
                                        style={{ height: `${(Math.max(0, v) / top) * 72}px` }}
                                    />
                                    <span className="sr-only">{rounds.labels[j]}</span>
                                </li>
                            ))}
                        </ol>
                    </>
                )}
            </div>

            <ul className="m-0 min-w-0 list-none divide-y-2 divide-line p-0">
                {sentences({ player, players, rounds, mine }).map(({ icon, tone, title, text }) => (
                    <li key={title} className="grid grid-cols-[34px_minmax(0,1fr)] gap-3 py-3.5 first:pt-0 last:pb-0">
                        <span aria-hidden="true" className={cx('grid size-8 place-items-center rounded-[7px] text-card', tone)}>{React.createElement(icon, { size: 18, strokeWidth: 2.6 })}</span>
                        <p className="m-0">
                            <b className="block text-[17px] leading-snug text-ink">{title}</b>
                            <span className="text-[15px] text-ink-soft">{text}</span>
                        </p>
                    </li>
                ))}
            </ul>
        </Panel>
    );
}
