import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button, cx } from '../../ui';
import { Panel } from './parts';
import { nf } from './rounds';

const STEP_MS = 750;
const cut = (text, max) => (text.length > max ? `${text.slice(0, Math.max(1, max - 1))}…` : text);

/**
 * «La carrera»: el puesto de cada uno, jornada a jornada. Se reproduce o se arrastra, y
 * al tocar a alguien se le sigue.
 *
 * @param {Object} props
 * @param {Object} props.rounds - Salida de buildRounds, con dos jornadas o más.
 * @param {number} [props.meId] - A quién se sigue de entrada.
 */
export default function Race({ rounds, meId }) {
    const { rows, labels, unit, units } = rounds;
    const n = labels.length;
    const [now, setNow] = useState(n);
    const [playing, setPlaying] = useState(false);
    const [followId, setFollowId] = useState(null);
    const [width, setWidth] = useState(0);
    const box = useRef(null);

    const follow = rounds.byId[followId] || rounds.byId[meId] || [...rows].sort((a, b) => a.rank[n - 1] - b.rank[n - 1])[0];

    useEffect(() => {
        const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
        ro.observe(box.current);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        if (!playing) return undefined;
        if (now >= n) { setPlaying(false); return undefined; }
        const id = setTimeout(() => setNow(now + 1), STEP_MS);
        return () => clearTimeout(id);
    }, [playing, now, n]);

    const toggle = () => {
        if (!playing && now >= n) setNow(1);
        setPlaying(!playing);
    };

    const narrow = width < 480;
    const height = Math.max(260, rows.length * 34 + 40);
    const left = 14;
    const right = narrow ? 74 : 104;
    const step = (width - left - right) / (n - 1);
    const x = (j) => left + step * j;
    const y = (place) => 20 + ((height - 56) * (place - 1)) / Math.max(1, rows.length - 1);
    // Los nombres de las competiciones no caben enteros: los que no quepan ni en corto, se saltan.
    const every = Math.max(1, Math.ceil(30 / step));

    const pathOf = (r) => r.rank.slice(0, now).reduce((d, place, j) => {
        if (!j) return `M${x(0)} ${y(place)}`;
        const m = (x(j - 1) + x(j)) / 2;
        return `${d}C${m} ${y(r.rank[j - 1])} ${m} ${y(place)} ${x(j)} ${y(place)}`;
    }, '');

    const first = follow.rank[0];
    const last = follow.rank[now - 1];
    const name = follow.user.id === meId ? 'Tú' : follow.user.username;
    const table = [...rows].sort((a, b) => a.rank[now - 1] - b.rank[now - 1]);

    return (
        <Panel className="grid gap-5 min-[761px]:grid-cols-[minmax(0,1fr)_230px]">
            <div className="min-w-0">
                <h3 className="pg-title m-0 text-lg text-ink">
                    {now < 2 ? `${name}: ${first}.º en la primera ${unit}`
                        : first === last ? `${name}: ${last}.º, como al empezar`
                            : `${name}: del ${first}.º al ${last}.º en ${now} ${units}`}
                </h3>
                <div ref={box} className="mt-2" style={{ height }}>
                    {width > 0 && (
                        <svg width={width} height={height} role="img" aria-label={`Puesto de cada jugador en cada ${unit}. ${name} empieza ${first}.º y va ${last}.º.`} className="block">
                            {labels.map((label, j) => (
                                <g key={`${label}-${j}`}>
                                    <line x1={x(j)} x2={x(j)} y1="8" y2={height - 26} stroke="var(--pg-line)" />
                                    {j % every === 0 && (
                                        <text x={j ? x(j) : 2} y={height - 6} textAnchor={j ? 'middle' : 'start'} fontSize="12" fill="var(--pg-ink-soft)">{cut(label, Math.floor((step * every) / 7.5))}</text>
                                    )}
                                </g>
                            ))}
                            {[...rows].sort((a, b) => Number(a === follow) - Number(b === follow)).map(r => {
                                const on = r === follow;
                                const color = on ? 'var(--pg-primary)' : 'var(--pg-chart-ref)';
                                const end = r.rank[now - 1];
                                return (
                                    <g key={r.user.id}>
                                        <path d={pathOf(r)} fill="none" stroke={color} strokeWidth={on ? 5 : 2.5} strokeLinecap="round" />
                                        <circle cx={x(now - 1)} cy={y(end)} r={on ? 8 : 5} fill={color} stroke="var(--pg-card)" strokeWidth="2" />
                                        <text x={x(now - 1) + 13} y={y(end) + 5} fontSize="13" fontWeight={on ? 800 : 600} fill="var(--pg-ink)" stroke="var(--pg-card)" strokeWidth="4" paintOrder="stroke">{cut(r.user.username, narrow ? 8 : 12)}</text>
                                    </g>
                                );
                            })}
                        </svg>
                    )}
                </div>
                <div className="mt-2.5 flex items-center gap-3.5">
                    <Button variant="primary" onClick={toggle} icon={playing ? <Pause size={16} /> : <Play size={16} />}>{playing ? 'Parar' : 'Reproducir'}</Button>
                    <input
                        type="range" min="1" max={n} value={now}
                        aria-label={unit[0].toUpperCase() + unit.slice(1)}
                        aria-valuetext={labels[now - 1]}
                        onChange={(e) => { setPlaying(false); setNow(Number(e.target.value)); }}
                        className="pg-focus h-11 min-w-0 flex-1 cursor-pointer accent-primary"
                    />
                </div>
            </div>

            <div className="min-w-0">
                <h3 className="pg-title m-0 text-lg text-ink">{now === n ? 'Ahora' : `Tras ${labels[now - 1]}`}</h3>
                <ol className="m-0 mt-2.5 grid list-none gap-1 p-0 max-[760px]:grid-cols-2">
                    {table.map((r, i) => (
                        <li key={r.user.id}>
                            <button
                                type="button"
                                aria-pressed={r === follow}
                                title={`Seguir a ${r.user.username}`}
                                onClick={() => setFollowId(r.user.id)}
                                className={cx(
                                    'pg-focus grid min-h-9 w-full cursor-pointer grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-2 rounded-[7px] border-0 px-2 text-left font-body text-sm pointer-coarse:min-h-11',
                                    r === follow ? 'bg-primary font-extrabold text-on-primary' : 'bg-transparent text-ink hover:bg-raised',
                                )}
                            >
                                <span className="tabular-nums">{i + 1}</span>
                                <span className="truncate">{r.user.username}</span>
                                <b className="tabular-nums">{nf(r.cum[now - 1])}</b>
                            </button>
                        </li>
                    ))}
                </ol>
            </div>
        </Panel>
    );
}
