import React, { useCallback, useEffect, useState } from 'react';
import { Button, Card, Field, Input, NumberInput, Select, Text } from '../ui';
import { API } from '../../services/api';
import { showAlert } from './AlertInfo';
import CoinHistory from './CoinHistory';
import { refreshCoins } from '../../hooks/useCoins';

const NOTE_MAX = 120;
/** Lo máximo que se puede dar o quitar de una vez. */
const MAX = 150;

/** Lo que falla en el ajuste, campo a campo. */
const check = {
    amount: (v) => {
        if (v === null || v === undefined) return 'Pon la cantidad';
        return v === 0 ? 'No puede ser 0' : undefined;
    },
    note: (v) => (v.trim() ? undefined : 'Escribe el motivo: lo verá el jugador'),
};

/**
 * Pachanguitas en el panel de admin: elegir un jugador, ver su saldo y su historial, y
 * darle o quitarle pachanguitas a mano.
 *
 * Un ajuste siempre lleva motivo, porque el jugador lo ve en su historial. El
 * servidor lo recorta al techo (al dar) o a 0 (al quitar), y aquí se avisa si lo hizo.
 */
export default function CoinsAdmin() {
    const [amount, setAmount] = useState(null);
    const [note, setNote] = useState('');
    const [errors, setErrors] = useState({});
    const [users, setUsers] = useState([]);
    const [userId, setUserId] = useState(null);
    const [wallet, setWallet] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        API.get('/users/get')
            .then(list => setUsers(Array.isArray(list) ? list : []))
            .catch(() => showAlert('error', 'No se pudieron cargar los usuarios'));
    }, []);

    const loadWallet = useCallback(async (id) => {
        if (!id) return;
        setLoading(true);
        try {
            setWallet(await API.get(`/coins/user/${id}`));
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo cargar el historial');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadWallet(userId); }, [userId, loadWallet]);

    const changeAmount = (v) => {
        setAmount(v);
        setErrors(prev => ({ ...prev, amount: check.amount(v) }));
    };
    const changeNote = (v) => {
        setNote(v);
        setErrors(prev => ({ ...prev, note: check.note(v) }));
    };

    const submit = async (e) => {
        e.preventDefault();
        const found = { amount: check.amount(amount), note: check.note(note) };
        setErrors(found);
        if (!userId || found.amount || found.note) return;

        setSaving(true);
        try {
            const r = await API.post('/coins/grant', { user_id: userId, amount, note });
            if (r.applied !== r.requested) {
                showAlert('warning', `Se han movido ${r.applied} de ${r.requested}: ${r.requested > 0 ? 'el jugador llegaba al máximo' : 'no tenía tantas'}`);
            } else {
                showAlert('success', `${r.applied > 0 ? '+' : ''}${r.applied} pachanguitas. Saldo: ${r.balance}`);
            }
            setAmount(null);
            setNote('');
            setErrors({});
            await loadWallet(userId);
            // Si el ajuste es al propio admin, su menú también tiene que enterarse.
            refreshCoins();
        } catch (error) {
            showAlert('error', error?.response?.data?.error || 'No se pudo hacer el ajuste');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <Card padding="sm" title="Ajustar pachanguitas">
                <form onSubmit={submit} noValidate className="flex flex-col gap-4">
                    <Field label="Jugador" required>
                        <Select
                            searchable
                            placeholder="Elige un jugador"
                            value={userId}
                            // Al borrar lo escrito llega null: se sigue con el que había.
                            onChange={id => { if (id !== null) setUserId(id); }}
                            options={users.map(u => ({ value: u.id, label: u.username }))}
                        />
                    </Field>
                    <Field label="Cantidad" required help="Positiva para dar, negativa para quitar" error={errors.amount} disabled={!userId}>
                        <NumberInput
                            value={amount}
                            // Los topes van aquí y no en min/max: con ellos, «+» en un campo
                            // vacío empezaría a contar desde -150.
                            onChange={v => changeAmount(v === null ? null : Math.max(-MAX, Math.min(MAX, Math.round(v))))}
                            disabled={!userId}
                            placeholder="Ej. 10 o -5"
                        />
                    </Field>
                    <Field label="Motivo" required error={errors.note} disabled={!userId}>
                        <Input
                            maxLength={NOTE_MAX}
                            value={note}
                            invalid={!!errors.note}
                            onChange={e => changeNote(e.target.value)}
                            suffix={<span className="text-xs tabular-nums">{note.length} / {NOTE_MAX}</span>}
                            placeholder="Ej. Compensación por el error de la jornada 3"
                        />
                    </Field>
                    <div className="flex flex-wrap items-center gap-3">
                        <Button variant="primary" type="submit" loading={saving} disabled={!userId}>Aplicar</Button>
                        {!userId && <Text tone="soft">Elige antes un jugador</Text>}
                    </div>
                </form>
            </Card>
            <Card padding="sm" title={wallet?.user ? `Pachanguitas de ${wallet.user.username}` : 'Historial'}>
                {userId ? (
                    <CoinHistory
                        key={userId}
                        balance={wallet?.balance ?? null}
                        cap={wallet?.cap ?? 150}
                        movements={wallet?.movements || []}
                        loading={loading}
                    />
                ) : (
                    <Text tone="soft">Elige un jugador para ver su saldo y sus movimientos.</Text>
                )}
            </Card>
        </div>
    );
}
