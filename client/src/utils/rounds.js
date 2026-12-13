import { API } from '../services/api';

/**
 * Las jornadas de una liga, tal como las usan Inicio y Predicciones.
 *
 * Vienen de GET /rounds/league/:id (server/utils/rounds.js). Se adaptan a la forma
 * que tenían las «semanas» para no reescribir las dos pantallas: `id` es el `order`
 * de la jornada —el número que usan la clasificación por jornada y las preguntas—,
 * `roundId` es su id de verdad, y `name` es su nombre («Jornada 3», «Final»).
 *
 * @param {number} leagueId
 * @returns {Promise<Array<Object>>}
 */
export async function fetchLeagueRounds(leagueId) {
    const rounds = await API.get(`/rounds/league/${leagueId}`);
    return rounds.map(r => ({ ...r, id: r.order, roundId: r.id, name: r.label }));
}

/**
 * La jornada que se abre por defecto: la actual (la última que ya ha empezado), y
 * si ninguna lo marca, la última.
 *
 * @param {Array<Object>} rounds - De fetchLeagueRounds.
 * @returns {Object|undefined}
 */
export const defaultRound = (rounds) => rounds.find(r => r.current) || rounds[rounds.length - 1];
