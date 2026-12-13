import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Alert, Button, Select, Table, Text, toast } from '../ui';
import { API } from '../../services/api';

/**
 * Rehacer las estadísticas de una temporada desde el panel.
 *
 * Existe para cuando algo se descuadre y haya que cuadrarlo sin entrar por SSH. Es
 * seguro tocarlo todas las veces que haga falta: el recálculo lee las predicciones y
 * los resultados y reescribe solo las tablas de estadísticas, así que ni los puntos de
 * cada uno ni la clasificación se mueven — incluidos los que añades a mano al terminar
 * una liga, que el recálculo mide pero nunca calcula.
 */
function StatsRecalc() {
    const [years, setYears] = useState([]);
    const [year, setYear] = useState(new Date().getFullYear());
    const [running, setRunning] = useState(false);
    const [result, setResult] = useState(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const r = await API.get('/stats/leagues');
                if (cancelled) return;
                const list = r.years || [];
                setYears(list);
                if (list.length && !list.includes(year)) setYear(list[0]);
            } catch (error) {
                console.error('No se pudieron cargar las temporadas:', error);
            }
        })();
        return () => { cancelled = true; };
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const run = async () => {
        setRunning(true);
        setResult(null);
        try {
            const r = await API.post('/stats/recompute', { year });
            setResult(r);
            toast.success(`Estadísticas de ${year} rehechas en ${r.seconds} s`);
        } catch (error) {
            const detalle = error.response && error.response.data && error.response.data.error;
            toast.error(detalle || 'No se pudo recalcular');
        } finally {
            setRunning(false);
        }
    };

    return (
        <div className="flex max-w-[720px] flex-col gap-5">
            <Alert
                tone="info"
                title="No mueve ningún punto"
                description={
                    'Rehace solo las tablas de estadísticas a partir de las predicciones y los '
                    + 'resultados que ya hay. Ni la clasificación ni los puntos de nadie cambian, '
                    + 'los de equipo favorito incluidos. Se puede lanzar las veces que haga falta.'
                }
            />

            <div className="flex flex-wrap items-center gap-3">
                <Text strong>Temporada</Text>
                <Select
                    aria-label="Temporada"
                    value={year}
                    onChange={setYear}
                    className="w-[120px]"
                    disabled={running}
                    options={(years.length ? years : [year]).map(y => ({ value: y, label: String(y) }))}
                />
                <Button variant="primary" icon={<RefreshCw size={16} />} loading={running} onClick={run}>
                    {running ? 'Recalculando…' : 'Recalcular estadísticas'}
                </Button>
            </div>

            {result && (
                <div className="flex flex-col gap-2.5">
                    <Text tone="soft">
                        {result.leagues.length} competiciones en {result.seconds} s
                    </Text>
                    <Table
                        size="sm"
                        caption="Competiciones recalculadas"
                        rowKey="leagueId"
                        data={result.leagues}
                        columns={[
                            { key: 'name', title: 'Competición', dataIndex: 'name' },
                            { key: 'weeks', title: 'Jornadas', dataIndex: 'weeks', align: 'right', width: 100 },
                            { key: 'players', title: 'Jugadores', dataIndex: 'players', align: 'right', width: 100 },
                        ]}
                    />
                </div>
            )}
        </div>
    );
}

export default StatsRecalc;
