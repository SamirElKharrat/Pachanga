import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CoinIcon } from './CoinBalance';
import { Button, Empty, Progress, Segmented, Select, Skeleton, cx } from '../ui';

const when = (date) => new Date(date).toLocaleString('es-ES', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});

const PAGE = 10;

/** Qué movimientos deja pasar cada pestaña del filtro. */
const SIGNS = { todos: () => true, ganadas: m => m.amount > 0, gastadas: m => m.amount < 0 };

const SUBTITLE = 'pg-title mb-2 text-sm text-ink';

/**
 * Saldo e historial de pachanguitas. Solo pinta: los datos le llegan de fuera (el perfil
 * usa los suyos; el panel de admin, los del jugador elegido).
 *
 * @param {Object} props
 * @param {number|null} props.balance
 * @param {number} props.cap
 * @param {Array<Object>} props.movements - De GET /coins/me o /coins/user/:id.
 * @param {Array<{label: string, amount: number}>} [props.howToEarn]
 * @param {boolean} [props.loading]
 */
export default function CoinHistory({ balance, cap, movements, howToEarn = [], loading = false }) {
    const [sign, setSign] = useState('todos');
    const [reason, setReason] = useState('todos');
    const [page, setPage] = useState(1);
    if (loading && balance === null) return <Skeleton lines={5} />;
    const full = balance >= cap;

    // Solo los conceptos que salen en el historial: los demás dejarían la lista vacía.
    const reasons = [...new Map(movements.map(m => [m.reason, m.label.replace(' (corregido)', '')]))]
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es'));
    const shown = movements.filter(m => SIGNS[sign](m) && (reason === 'todos' || m.reason === reason));
    const pages = Math.max(1, Math.ceil(shown.length / PAGE));
    const current = Math.min(page, pages);

    return (
        <div>
            <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                <CoinIcon size={40} />
                <div className="flex items-baseline gap-2">
                    <b className="font-title text-4xl font-normal leading-none tabular-nums text-ink">{balance ?? 0}</b>
                    <span className="text-sm text-ink-soft">{balance === 1 ? 'pachanguita' : 'pachanguitas'}</span>
                </div>
                <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1.5">
                    <Progress value={Math.round(((balance ?? 0) / cap) * 100)} label={`Saldo: ${balance ?? 0} de ${cap}`} />
                    <small className="text-xs text-ink-soft">
                        {full
                            ? `Has llegado al máximo de ${cap}: lo que ganes no se suma hasta que gastes`
                            : `Puedes tener hasta ${cap}. Valen en todas las ligas y no se cambian por puntos.`}
                    </small>
                </div>
            </div>

            {howToEarn.length > 0 && (
                <div className="mb-5">
                    <h4 className={SUBTITLE}>Cómo se ganan</h4>
                    <ul className="m-0 grid gap-1 pl-5 text-[13px] text-ink-soft">
                        {howToEarn.map(r => <li key={r.reason}>{r.label}: <b className="tabular-nums text-ink">+{r.amount}</b></li>)}
                    </ul>
                </div>
            )}

            <h4 className={SUBTITLE}>Movimientos</h4>
            {movements.length === 0 ? (
                <Empty description="Aún no hay movimientos. Se ganan entrando a la web y enviando jornadas." />
            ) : (
                <>
                <div className="mb-3 flex flex-wrap items-center gap-2.5">
                    <Segmented
                        size="sm"
                        aria-label="Ganadas o gastadas"
                        value={sign}
                        onChange={(v) => { setSign(v); setPage(1); }}
                        options={[{ value: 'todos', label: 'Todos' }, { value: 'ganadas', label: 'Ganadas' }, { value: 'gastadas', label: 'Gastadas' }]}
                    />
                    <Select
                        aria-label="Concepto"
                        className="w-full sm:w-64"
                        value={reason}
                        onChange={(v) => { setReason(v); setPage(1); }}
                        options={[{ value: 'todos', label: 'Todos los conceptos' }, ...reasons]}
                    />
                </div>
                {shown.length === 0 && <Empty compact description="No hay movimientos con ese filtro." />}
                <ul className="m-0 list-none divide-y divide-line p-0">
                    {shown.slice((current - 1) * PAGE, current * PAGE).map(m => (
                        <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-0.5 py-2.5">
                            <div className="flex min-w-0 flex-col">
                                <b className={cx('text-sm font-semibold text-ink', m.reversed && 'line-through')}>{m.label}</b>
                                {m.note && <small className="truncate text-xs text-ink-soft" title={m.note}>{m.note}</small>}
                            </div>
                            <div className="flex flex-col items-end">
                                <span
                                    className={cx('text-sm font-extrabold tabular-nums', m.amount > 0 ? 'text-success' : m.amount < 0 ? 'text-danger' : 'text-ink-soft')}
                                    title={m.amount === 0 ? 'Llegó con el máximo lleno' : undefined}
                                >
                                    {m.amount > 0 ? '+' : m.amount < 0 ? '−' : ''}{Math.abs(m.amount)}
                                </span>
                                <span className="text-xs text-ink-soft">{when(m.created_at)}</span>
                            </div>
                        </li>
                    ))}
                </ul>
                {pages > 1 && (
                    <nav aria-label="Páginas de movimientos" className="mt-3 flex items-center justify-between gap-3">
                        <Button size="sm" icon={<ChevronLeft size={16} />} disabled={current === 1} onClick={() => setPage(current - 1)}>Anteriores</Button>
                        <span className="text-xs tabular-nums text-ink-soft" aria-live="polite">
                            {(current - 1) * PAGE + 1}–{Math.min(current * PAGE, shown.length)} de {shown.length}
                        </span>
                        <Button size="sm" disabled={current === pages} onClick={() => setPage(current + 1)}>Siguientes <ChevronRight size={16} aria-hidden="true" /></Button>
                    </nav>
                )}
                </>
            )}
        </div>
    );
}
