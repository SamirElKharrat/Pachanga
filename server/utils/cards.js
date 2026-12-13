const crypto = require('crypto');
const { Op } = require('sequelize');
const sequelize = require('../config/configdb');
const League = require('../models/league');
const Match = require('../models/match');
const Result = require('../models/result');
const Round = require('../models/round');
const Prediction = require('../models/prediction');
const User = require('../models/user');
const LeagueParticipation = require('../models/leagueParticipation');
const Question = require('../models/question');
const { isSettled } = require('./pointsCalculator');
const PlayerWeekStat = require('../models/playerWeekStat');
const UserCard = require('../models/userCard');
const CardPlay = require('../models/cardPlay');

/**
 * Las cartas (fase 2 de cartas y cofres): catálogo, puntos, mano y jugadas.
 *
 * Reglas:
 *
 *   - Hasta 2 cartas de PUNTOS por jornada (`limited`), y nunca la misma dos veces. Las
 *     que no dan puntos (Prismáticos, Hucha, Amuleto, Candado y Espejo) van aparte, una
 *     de cada por jornada.
 *   - Cada jornada completa da una carta gratis al azar (FREE_POOL). Solo vale en esa
 *     jornada: si no se juega, caduca. Las más fuertes no se venden: salen en los cofres.
 *   - La mano no tiene límite: lo que se compra o sale en los cofres se guarda.
 *   - Una carta se juega hasta que empieza su partido; las de toda la jornada, hasta que
 *     empieza el primero. Jugada, no se retira: la decisión cuenta. Las jornadas no
 *     tienen cierre: manda la hora del partido.
 *   - Nadie ve tu carta hasta que empieza su partido.
 *   - Cada jugador recibe como mucho un Gafe por jornada, y ni el Gafe ni el Todo o nada
 *     pueden dejar una jornada por debajo de 0.
 *   - Los puntos de cartas entran en el total de la liga (y por tanto en el Hall of
 *     Flame y la Pachanga), en su propia columna `points_card`.
 *
 * Las cartas se juegan solo en ligas con `cards_enabled`. Apagarlo impide jugar más,
 * pero lo ya jugado sigue contando.
 */

/**
 * El catálogo. `limited`: cuenta para las 2 de puntos de la jornada. `aim`: lo que pide
 * al jugarla (y cuándo se bloquea):
 *
 *   match   un partido                  rival   un rival y un partido
 *   score   un partido y un marcador    three   tres partidos
 *   round   nada: toda la jornada       team    un equipo, toda la jornada
 *   ally    un compañero, toda la jornada
 */
const CARDS = Object.freeze({
    calentamiento: {
        label: 'Calentamiento', rarity: 'comun', aim: 'round', limited: true,
        description: 'Si aciertas el ganador del primer partido de la jornada, +1.',
        short: 'Aciertas el primero: +1.',
    },
    broche: {
        label: 'Broche final', rarity: 'comun', aim: 'round', limited: true,
        description: 'Si clavas el marcador del último partido de la jornada, +2.',
        short: 'Clavas el último: +2.',
    },
    contracorriente: {
        label: 'Contra corriente', rarity: 'comun', aim: 'match', limited: true,
        description: 'Eliges partido: si aciertas votando lo que menos gente votó, +2.',
        short: 'Aciertas en minoría: +2.',
    },
    red: {
        label: 'Red de seguridad', rarity: 'comun', aim: 'match', limited: true,
        description: 'Eliges partido: si fallas el ganador, te llevas 1 de consuelo. Hay que haberlo votado.',
        short: 'Si fallas ese partido, +1.',
    },
    empollon: {
        label: 'Empollón', rarity: 'comun', aim: 'round', limited: true,
        description: 'Si aciertas 2 o más preguntas de la jornada, +1.',
        short: '2 preguntas bien: +1.',
    },
    prismaticos: {
        label: 'Prismáticos', rarity: 'comun', aim: 'match', limited: false,
        description: 'Ves el marcador más votado de un partido antes de votarlo. No da puntos ni cuenta para las 2 de la jornada.',
        short: 'Ves el marcador más votado.',
    },
    hucha: {
        label: 'Hucha', rarity: 'comun', aim: 'round', limited: false,
        description: 'Si acabas en la mitad de arriba de la jornada, ganas 12 pachanguitas. No cuenta para las 2 de la jornada.',
        short: 'Mitad de arriba: 12 pachanguitas.',
    },
    racha: {
        label: 'Racha corta', rarity: 'comun', aim: 'round', limited: true,
        description: 'Si aciertas 3 ganadores seguidos en la jornada, +1.',
        short: '3 ganadores seguidos: +1.',
    },
    desempate: {
        label: 'Desempate', rarity: 'comun', aim: 'round', limited: true,
        description: 'Si empatas a puntos con alguien en la jornada (sin contar cartas), +1.',
        short: 'Empatas con alguien: +1.',
    },
    amuleto: {
        label: 'Amuleto', rarity: 'comun', aim: 'round', limited: false,
        description: 'Si te echan un Gafe y pica, pierdes 1 en vez de 2. No cuenta para las 2 de la jornada.',
        short: 'El Gafe te quita 1, no 2.',
    },
    hincha: {
        label: 'Hincha', rarity: 'poco', aim: 'team', limited: true,
        description: 'Eliges equipo: +1 por cada partido suyo que aciertes en la jornada, hasta 2.',
        short: '+1 por acierto de tu equipo.',
    },
    remontada: {
        label: 'Remontada', rarity: 'poco', aim: 'round', limited: true,
        description: 'Solo si vas en la mitad de abajo de la liga: +1 por cada 2 marcadores clavados, hasta 2.',
        short: 'Vas abajo: +1 cada 2 clavados.',
    },
    segunda: {
        label: 'Segunda opinión', rarity: 'raro', aim: 'score', limited: true,
        description: 'Pones un segundo marcador en un partido (BO3 o BO5). Si es ese, +2.',
        short: 'Un segundo marcador: +2.',
    },
    candado: {
        label: 'Candado', rarity: 'raro', aim: 'round', limited: false,
        description: 'Esta jornada no te afecta el Gafe. No cuenta para las 2 de la jornada.',
        short: 'El Gafe no te afecta.',
    },
    escudo: {
        label: 'Escudo', rarity: 'raro', aim: 'round', limited: true,
        description: 'El primer marcador que falles en la jornada no rompe tu pleno.',
        short: 'Un fallo no rompe tu pleno.',
    },
    gafe: {
        label: 'Gafe', rarity: 'raro', aim: 'rival', limited: true,
        description: 'Eliges rival y partido: si falla el ganador (o no lo votó), pierde 2 puntos.',
        short: 'Si tu rival falla, pierde 2.',
    },
    comodin: {
        label: 'Comodín', rarity: 'epico', aim: 'round', limited: true,
        description: 'El primer ganador que falles cuenta como acertado: +2. No arregla el pleno.',
        short: 'Tu primer fallo suma 2.',
    },
    combo: {
        label: 'Combo', rarity: 'epico', aim: 'three', limited: true,
        description: 'Eliges 3 partidos: si aciertas los tres ganadores, +5.',
        short: '3 ganadores elegidos: +5.',
    },
    alianza: {
        label: 'Alianza', rarity: 'epico', aim: 'ally', limited: true,
        description: 'Eliges compañero: por cada 2 partidos que acertéis los dos, +1 para ambos, hasta 3.',
        short: 'Acertáis los dos: +1 a ambos.',
    },
    espejo: {
        label: 'Espejo', rarity: 'epico', aim: 'round', limited: false,
        description: 'Si te echan un Gafe esta jornada, rebota a quien te lo echó. No cuenta para las 2 de la jornada.',
        short: 'Te echan un Gafe: rebota.',
    },
    redonda: {
        label: 'Jornada redonda', rarity: 'leg', aim: 'round', limited: true,
        description: '+1 por cada marcador que claves en la jornada, hasta 5.',
        short: '+1 por marcador clavado.',
    },
    todo: {
        label: 'Todo o nada', rarity: 'leg', aim: 'match', limited: true,
        description: 'Eliges partido: si aciertas el ganador, sus puntos cuentan doble. Si fallas o no votas, −3.',
        short: 'Doble si aciertas; si no, −3.',
    },
});

/** De qué sale la carta gratis. */
const FREE_POOL = Object.freeze(['escudo', 'gafe', 'contracorriente', 'red']);
/** Cartas de puntos que se pueden jugar por jornada. */
const EFFECTS_PER_ROUND = 2;
const GAFE_POINTS = 2;
/** Lo que quita un Gafe a quien lleva Amuleto. */
const AMULETO_POINTS = 1;
/** Lo que cuesta fallar el Todo o nada. */
const TODO_LOSS = 3;
/** Las pachanguitas de la Hucha. */
const HUCHA_COINS = 12;
/** Partidos que pide el Combo. */
const COMBO_MATCHES = 3;
/** Los marcadores posibles de la Segunda opinión (en BO1 no hay otro que poner). */
const SCORES = Object.freeze({ BO3: ['2-0', '2-1'], BO5: ['3-0', '3-1', '3-2'] });

/** Cartas que se juegan sobre toda la jornada (se bloquean al empezar el primer partido). */
const ROUND_AIMS = Object.freeze(['round', 'team', 'ally']);
const isRoundAim = (aim) => ROUND_AIMS.includes(aim);
const needsTarget = (aim) => aim === 'rival' || aim === 'ally';

const EXACT = Object.freeze({ BO1: 0, BO3: 3, BO5: 5 });
const plenoBonus = (n) => (n >= 6 ? 3 : n === 5 ? 2 : n >= 3 ? 1 : 0);

// Espacios de nombres de los candados (monedas 7031, predicciones 7032).
const LOCK_HAND = 7034;      // la mano y las jugadas de un usuario
const LOCK_PUNISHED = 7035;  // los Gafes y las alianzas de un usuario

const KEYS = Object.keys(CARDS);
const cardInfo = (key) => ({ key, ...CARDS[key] });

class CardError extends Error {
    constructor(status, message) { super(message); this.status = status; }
}

// ── Puntos ──────────────────────────────────────────────────────────────────────

/**
 * Lo que suman o quitan las cartas de una jornada. Pura: no toca la base de datos.
 *
 * El agregador la llama al puntuar la jornada, con lo mismo que usa para el resto de
 * puntos, así que se recalcula por diferencia como todo lo demás.
 *
 * @param {Object} p
 * @param {Array<{id: number, format: string, teams?: number[], result: {winner: number, result: string}|null}>} p.matches
 *   Los partidos de la jornada en orden de fecha (el pleno se encadena en ese orden).
 * @param {Function} p.pick - (userId, matchId) → { winner, description } | null.
 * @param {number[]} p.voters - Quien ha votado algún partido de la jornada.
 * @param {Object} p.weekPoints - userId → puntos de la jornada SIN cartas (partidos y preguntas).
 * @param {{right: Object, open: boolean}} p.questions - right: userId → preguntas acertadas;
 *   open: si queda alguna por corregir.
 * @param {Array<Object>} p.plays - Las jugadas activas de la jornada.
 * @returns {{deltas: Object, effects: Object, rebounds: Object}} deltas: userId → puntos
 *   de cartas; effects: playId → lo que ha valido esa jugada (null si aún no se sabe);
 *   rebounds: playId → true para los Gafes que rebotaron en un Espejo.
 *
 * En `effects`, cada jugada vale lo que suma o resta a quien la juega, salvo:
 *   Gafe: lo que le quita a su víctima (negativo). Si rebota, la víctima es quien lo echó.
 *   Alianza: lo que suma a cada uno de los dos.
 *   Espejo, Candado y Amuleto: los puntos que han devuelto o ahorrado.
 *   Hucha y Prismáticos: no dan puntos (lo que gana la Hucha lo pone roundEffects).
 */
function cardPoints({ matches, pick, voters, weekPoints, questions, plays }) {
    const outcome = (u, m) => {
        const p = pick(u, m.id);
        const right = Boolean(p && m.result && p.winner === m.result.winner);
        const exact = right && p.description === m.result.result;
        return { voted: Boolean(p), right, exact, base: right ? 2 + (exact ? (EXACT[m.format] || 0) : 0) : 0 };
    };
    // El pleno es la racha de aciertos exactos con la que ABRE la jornada. Un partido
    // sin resultado ni suma ni rompe. Con Escudo, el primer no perfecto se salta.
    const openingRun = (u, shield) => {
        let run = 0;
        let used = !shield;
        for (const m of matches) {
            if (!m.result) continue;
            if (outcome(u, m).exact) { run++; continue; }
            if (!used) { used = true; continue; }
            break;
        }
        return run;
    };
    const byId = Object.fromEntries(matches.map(m => [m.id, m]));
    const resolved = matches.filter(m => m.result);
    const allResolved = matches.length > 0 && resolved.length === matches.length;
    const settled = allResolved && !questions.open;
    const count = (fn) => resolved.filter(fn).length;
    /** Lo que se va ganando por el camino: un 0 no es definitivo hasta el final. */
    const soFar = (v, done = allResolved) => (v || done ? v : null);

    /** Lo que vale cada carta de puntos (el Gafe y el Todo o nada fallado, más abajo). */
    const VALUE = {
        calentamiento: (u) => (matches[0]?.result ? Number(outcome(u, matches[0]).right) : null),
        broche: (u) => { const m = matches[matches.length - 1]; return m?.result ? (outcome(u, m).exact ? 2 : 0) : null; },
        contracorriente: (u, p, m) => {
            if (!m?.result) return null;
            const votes = voters.map(v => pick(v, m.id)?.winner).filter(Boolean);
            const same = votes.filter(w => w === pick(u, m.id)?.winner).length;
            return outcome(u, m).right && same < votes.length - same ? 2 : 0;
        },
        red: (u, p, m) => { if (!m?.result) return null; const o = outcome(u, m); return o.voted && !o.right ? 1 : 0; },
        empollon: (u) => soFar((questions.right[u] || 0) >= 2 ? 1 : 0, settled),
        racha: (u) => {
            let run = 0;
            for (const m of matches) { run = outcome(u, m).right ? run + 1 : 0; if (run === 3) return 1; }
            return soFar(0);
        },
        desempate: (u) => (!settled ? null
            : Number(voters.includes(u) && voters.some(v => v !== u && (weekPoints[v] || 0) === (weekPoints[u] || 0)))),
        hincha: (u, p) => {
            const his = matches.filter(m => (m.teams || []).includes(p.data?.team_id));
            return soFar(Math.min(2, his.filter(m => outcome(u, m).right).length), his.every(m => m.result));
        },
        remontada: (u) => soFar(Math.min(2, Math.floor(count(m => outcome(u, m).exact) / 2))),
        segunda: (u, p, m) => {
            if (!m?.result) return null;
            const hit = p.data?.winner === m.result.winner && p.data?.score === m.result.result;
            return hit && !outcome(u, m).exact ? 2 : 0;
        },
        escudo: (u) => (resolved.length ? plenoBonus(openingRun(u, true)) - plenoBonus(openingRun(u, false)) : null),
        comodin: (u) => soFar(resolved.some(m => { const o = outcome(u, m); return o.voted && !o.right; }) ? 2 : 0),
        combo: (u, p) => {
            const his = (p.data?.match_ids || []).map(id => byId[id]);
            if (his.length < COMBO_MATCHES || his.some(m => !m || (m.result && !outcome(u, m).right))) return 0;
            return his.every(m => m.result) ? 5 : null;
        },
        alianza: (u, p) => soFar(Math.min(3, Math.floor(count(m => outcome(u, m).right && outcome(p.target_user_id, m).right) / 2))),
        redonda: (u) => soFar(Math.min(5, count(m => outcome(u, m).exact))),
        todo: (u, p, m) => (m?.result ? outcome(u, m).base : null),
    };

    // Hasta 2 cartas de puntos por jugador, sin repetir, un Gafe por objetivo y una
    // Alianza por persona: si se cuela alguna de más (no debería), cuentan las primeras.
    const ordered = plays.filter(p => CARDS[p.card]).sort((a, b) => a.id - b.id);
    const used = {};     // userId → Set de cartas ya jugadas
    const limited = {};  // userId → cuántas de puntos
    const gafed = new Set();
    const allied = new Set();

    const deltas = {};
    const effects = Object.fromEntries(plays.map(p => [p.id, 0]));
    const rebounds = {};
    const add = (u, n) => { deltas[u] = (deltas[u] || 0) + n; };
    const losses = []; // Todo o nada fallados
    const gafes = [];
    const guards = { espejo: {}, candado: {}, amuleto: {} }; // carta → userId → su jugada

    for (const play of ordered) {
        const u = play.user_id;
        const mine = used[u] || (used[u] = new Set());
        if (mine.has(play.card)) continue;
        if (CARDS[play.card].limited) {
            if ((limited[u] || 0) >= EFFECTS_PER_ROUND) continue;
            limited[u] = (limited[u] || 0) + 1;
        }
        mine.add(play.card);

        if (guards[play.card]) {
            guards[play.card][u] = play;
        } else if (play.card === 'gafe') {
            if (gafed.has(play.target_user_id)) continue;
            gafed.add(play.target_user_id);
            gafes.push(play);
        } else if (play.card === 'alianza') {
            if (allied.has(u) || allied.has(play.target_user_id)) continue;
            allied.add(u).add(play.target_user_id);
            const v = VALUE.alianza(u, play);
            effects[play.id] = v;
            if (v) { add(u, v); add(play.target_user_id, v); }
        } else if (VALUE[play.card]) {
            const v = VALUE[play.card](u, play, byId[play.match_id]);
            effects[play.id] = v;
            if (v) add(u, v);
            if (play.card === 'todo' && v === 0) losses.push(play);
        } else {
            effects[play.id] = null; // Prismáticos y Hucha
        }
    }

    // Lo que resta, al final: nunca deja la jornada de nadie por debajo de 0.
    const room = (u) => Math.max(0, (weekPoints[u] || 0) + (deltas[u] || 0));
    for (const play of losses) {
        const hit = Math.min(TODO_LOSS, room(play.user_id));
        effects[play.id] = hit ? -hit : 0;
        add(play.user_id, -hit);
    }

    // Los Gafes. Con Espejo, rebota: se evalúa al revés, sobre quien lo echó, y cuenta
    // como Gafe recibido (si ya tenía uno, el rebote se pierde). El Candado lo anula y el
    // Amuleto lo deja en 1, también si llega rebotado.
    const saved = {}; // playId de la defensa → puntos
    for (const play of gafes) {
        const m = byId[play.match_id];
        const mirror = guards.espejo[play.target_user_id];
        const victim = mirror ? play.user_id : play.target_user_id;
        if (mirror) {
            rebounds[play.id] = true;
            if (gafed.has(victim)) continue;
            gafed.add(victim);
        }
        if (!m || !m.result) { effects[play.id] = null; continue; }
        if (outcome(victim, m).right) continue;
        const full = Math.min(GAFE_POINTS, room(victim));
        const lock = guards.candado[victim];
        const charm = guards.amuleto[victim];
        const hit = lock ? 0 : charm ? Math.min(AMULETO_POINTS, full) : full;
        effects[play.id] = hit ? -hit : 0;
        add(victim, -hit);
        if (mirror) saved[mirror.id] = hit;
        const guard = lock || charm;
        if (guard) saved[guard.id] = full - hit;
    }
    // Una defensa no dice nada hasta que sirve o acaba la jornada: si no, «Pendiente»
    // delataría que alguien te ha echado un Gafe.
    for (const p of Object.values(guards).flatMap(g => Object.values(g))) effects[p.id] = soFar(saved[p.id] || 0);
    return { deltas, effects, rebounds };
}

/** Los equipos de cada partido: matchId → [teamId]. */
async function teamsByMatch(matchIds) {
    if (!matchIds.length) return {};
    // A mano y no con `include`: los scripts puntúan sin cargar las asociaciones de server.js.
    const [rows] = await sequelize.query('SELECT match_id AS match, team_id AS team FROM "TeamMatches" WHERE match_id IN (:matchIds)', { replacements: { matchIds } });
    const out = {};
    rows.forEach(r => { (out[r.match] = out[r.match] || []).push(r.team); });
    return out;
}

const median = (list) => {
    const s = [...list].sort((a, b) => a - b);
    return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/**
 * Quién acaba una jornada en la mitad de abajo y quién en la de arriba: entre los que la
 * jugaron entera, por debajo de la mediana de puntos o no. Por debajo y no «en la
 * mitad»: así los empates no dependen del orden. Con un solo jugador, nadie.
 *
 * @param {Array<Object>} rows - Filas de PlayerWeekStat de la jornada.
 * @returns {Object} userId → 'top' | 'bottom' (solo los que la jugaron entera).
 */
function halvesOf(rows) {
    const complete = rows.filter(r => r.matches_available > 0 && r.predictions >= r.matches_available);
    if (complete.length < 2) return {};
    const middle = median(complete.map(r => r.points));
    return Object.fromEntries(complete.map(r => [r.user_id, r.points < middle ? 'bottom' : 'top']));
}

/**
 * Las jugadas de una jornada y lo que vale cada una ahora, con los datos de la base.
 * Para enseñarlas: el agregador hace lo mismo con lo que ya tiene cargado.
 */
async function roundEffects(round) {
    const plays = await CardPlay.findAll({ where: { round_id: round.id, status: 'active' }, order: [['id', 'ASC']] });
    if (!plays.length) return { plays, effects: {}, rebounds: {} };
    const matches = await Match.findAll({ where: { round_id: round.id }, order: [['date', 'ASC']] });
    const ids = matches.map(m => m.id);
    const [results, preds, weeks, questions, teams] = await Promise.all([
        Result.findAll({ where: { match_id: ids } }),
        Prediction.findAll({ where: { match_id: ids } }),
        PlayerWeekStat.findAll({ where: { league_id: round.league_id, week: round.order } }),
        Question.findAll({ where: { round_id: round.id } }),
        plays.some(p => p.card === 'hincha') ? teamsByMatch(ids) : {},
    ]);
    const resultOf = Object.fromEntries(results.map(r => [r.match_id, { winner: r.winner, result: r.result }]));
    const newest = {};
    preds.forEach(p => { const k = `${p.user_id}:${p.match_id}`; if (!newest[k] || p.id > newest[k].id) newest[k] = p; });
    const weekPoints = {};
    // Sin cartas ni duelos: lo mismo que ve el agregador al aplicar las cartas.
    weeks.forEach(w => { weekPoints[w.user_id] = w.points - (w.points_card || 0) - (w.points_duel || 0); });
    const open = questions.some(q => !isSettled(q));
    const { effects, rebounds } = cardPoints({
        matches: matches.map(m => ({ id: m.id, format: m.format, teams: teams[m.id], result: resultOf[m.id] || null })),
        pick: (u, mid) => newest[`${u}:${mid}`] || null,
        voters: [...new Set(preds.map(p => p.user_id))],
        weekPoints,
        questions: { right: Object.fromEntries(weeks.map(w => [w.user_id, w.questions_correct])), open },
        plays,
    });
    // La Hucha paga pachanguitas, no puntos (las paga utils/coinRewards.js).
    if (!open && matches.every(m => resultOf[m.id])) {
        const halves = halvesOf(weeks);
        plays.filter(p => p.card === 'hucha').forEach(p => { effects[p.id] = halves[p.user_id] === 'top' ? HUCHA_COINS : 0; });
    }
    return { plays, effects, rebounds };
}

// ── Cuándo se bloquea ───────────────────────────────────────────────────────────

/** Si un partido ya ha empezado: en juego, terminado o con su hora pasada. */
const hasStarted = (match, resolvedIds, now = new Date()) =>
    match.status !== 'scheduled' || new Date(match.date) <= now || resolvedIds.has(match.id);

/**
 * El partido (o la jornada, o los tres partidos del Combo) que bloquea una jugada, y si
 * ya ha empezado. Es lo mismo que decide cuándo se revela.
 */
async function lockOf(play) {
    if (isRoundAim(CARDS[play.card]?.aim) || play.data?.match_ids) {
        const matches = await Match.findAll({ where: play.data?.match_ids ? { id: play.data.match_ids } : { round_id: play.round_id } });
        const resolved = new Set((await Result.findAll({ where: { match_id: matches.map(m => m.id) }, attributes: ['match_id'] })).map(r => r.match_id));
        return { started: matches.length === 0 || matches.some(m => hasStarted(m, resolved)) };
    }
    const match = await Match.findByPk(play.match_id);
    if (!match) return { started: true };
    const resolved = new Set((await Result.findAll({ where: { match_id: match.id }, attributes: ['match_id'] })).map(r => r.match_id));
    return { started: hasStarted(match, resolved) };
}

// ── La mano ─────────────────────────────────────────────────────────────────────

const lockHand = (userId, transaction) => sequelize.query('SELECT pg_advisory_xact_lock(:ns, :uid)', {
    replacements: { ns: LOCK_HAND, uid: Number(userId) }, transaction,
});

/**
 * La carta gratis solo vale en su jornada. Caduca cuando ya no se puede jugar: las de
 * toda la jornada, en cuanto empieza el primer partido; las demás, cuando ya no queda ningún
 * partido de la jornada sin empezar. La carta del partido (de la tienda), cuando
 * empieza su partido. Idempotente.
 */
async function expireFreeCards(userId, leagueId, transaction) {
    await expireMatchCards(userId, leagueId, transaction);
    const free = await UserCard.findAll({ where: { user_id: userId, league_id: leagueId, status: 'in_hand', source: 'free' }, transaction });
    if (!free.length) return;
    const roundIds = [...new Set(free.map(c => Number(c.source_ref)).filter(Boolean))];
    const matches = await Match.findAll({ where: { round_id: roundIds }, transaction });
    const resolved = new Set((await Result.findAll({ where: { match_id: matches.map(m => m.id) }, attributes: ['match_id'], transaction })).map(r => r.match_id));
    const expired = [];
    for (const c of free) {
        const ms = matches.filter(m => m.round_id === Number(c.source_ref));
        const started = ms.map(m => hasStarted(m, resolved));
        const gone = isRoundAim(CARDS[c.card]?.aim) ? started.some(Boolean) || !ms.length : started.every(Boolean);
        if (gone) expired.push(c.id);
    }
    if (expired.length) await UserCard.update({ status: 'expired' }, { where: { id: expired }, transaction });
}

/** Las cartas del partido (source 'match', source_ref = Match.id) caducan al empezar su partido. */
async function expireMatchCards(userId, leagueId, transaction) {
    const cards = await UserCard.findAll({ where: { user_id: userId, league_id: leagueId, status: 'in_hand', source: 'match' }, transaction });
    if (!cards.length) return;
    const matches = await Match.findAll({ where: { id: cards.map(c => Number(c.source_ref)) }, transaction });
    const resolved = new Set((await Result.findAll({ where: { match_id: matches.map(m => m.id) }, attributes: ['match_id'], transaction })).map(r => r.match_id));
    const gone = cards.filter(c => {
        const m = matches.find(x => x.id === Number(c.source_ref));
        return !m || hasStarted(m, resolved);
    }).map(c => c.id);
    if (gone.length) await UserCard.update({ status: 'expired' }, { where: { id: gone }, transaction });
}

/** Las cartas que caducan cuando una liga termina. Idempotente. */
async function expireIfFinished(league) {
    if (league.status !== 'finished') return;
    await UserCard.update({ status: 'expired' }, { where: { league_id: league.id, status: 'in_hand' } });
}

/**
 * Da una carta a alguien en una liga. La mano no tiene límite.
 *
 * Con `source` y `sourceRef`, no da dos veces lo mismo (la carta gratis de una
 * jornada).
 *
 * @returns {Promise<{card: Object|null, duplicate: boolean}>}
 */
async function giveCard({ userId, leagueId, card, source, sourceRef = null }) {
    if (!CARDS[card]) throw new CardError(400, `Carta desconocida: "${card}"`);
    return sequelize.transaction(async (transaction) => {
        await lockHand(userId, transaction);
        if (sourceRef !== null) {
            const dup = await UserCard.findOne({ where: { user_id: userId, league_id: leagueId, source, source_ref: String(sourceRef) }, transaction });
            if (dup) return { card: null, duplicate: true };
        }
        const row = await UserCard.create({
            user_id: userId, league_id: leagueId, card, source,
            source_ref: sourceRef === null ? null : String(sourceRef),
            status: 'in_hand',
        }, { transaction });
        return { card: row, duplicate: false };
    });
}

/** Una carta al azar de las gratis, con un azar de verdad. */
const randomFreeCard = () => FREE_POOL[crypto.randomInt(FREE_POOL.length)];

/**
 * La carta gratis de una jornada completa, si la liga juega cartas. La llama
 * utils/coinRewards.js en el mismo momento que paga la jornada completa.
 */
async function grantFreeCard({ userId, league, round }) {
    if (!league.cards_enabled || league.status === 'finished') return null;
    return giveCard({ userId, leagueId: league.id, card: randomFreeCard(), source: 'free', sourceRef: round.id });
}

// ── Jugar ───────────────────────────────────────────────────────────────────

/**
 * Juega una carta.
 *
 * @param {Object} p
 * @param {number} p.userId
 * @param {number} p.userCardId
 * @param {number} [p.matchId] - Las de un partido.
 * @param {number} [p.roundId] - Las de toda la jornada y el Combo.
 * @param {number} [p.targetUserId] - Gafe (rival) y Alianza (compañero).
 * @param {number[]} [p.matchIds] - Combo: los tres partidos.
 * @param {number} [p.teamId] - Hincha: el equipo.
 * @param {number} [p.winner] - Segunda opinión: quién gana…
 * @param {string} [p.score] - …y por cuánto ('2-1').
 * @returns {Promise<{play: Object}>}
 * @throws {CardError}
 */
async function playCard({ userId, userCardId, matchId, roundId, targetUserId, matchIds, teamId, winner, score }) {
    return sequelize.transaction(async (transaction) => {
        await lockHand(userId, transaction);

        const owned = await UserCard.findOne({ where: { id: userCardId, user_id: userId }, transaction });
        if (!owned) throw new CardError(404, 'Esa carta no es tuya');
        await expireFreeCards(userId, owned.league_id, transaction);
        const userCard = await UserCard.findByPk(owned.id, { transaction });
        if (userCard.status === 'expired' && userCard.source === 'free') throw new CardError(409, 'Esa carta gratis ha caducado: solo valía en su jornada');
        if (userCard.status === 'expired' && userCard.source === 'match') throw new CardError(409, 'Esa carta del partido ha caducado: su partido ya ha empezado');
        if (userCard.status !== 'in_hand') throw new CardError(409, 'Esa carta ya no está en tu mano');
        const info = CARDS[userCard.card];
        if (!info) throw new CardError(400, 'Carta desconocida');

        const league = await League.findByPk(userCard.league_id, { transaction });
        if (!league || !league.cards_enabled) throw new CardError(409, 'En esta liga no se juegan cartas');
        if (league.status === 'finished') throw new CardError(409, 'La liga ha terminado');

        // Dónde se juega y si aún se puede.
        let round;
        let match = null;
        let data = null;
        const resolvedOf = async (ids) => new Set((await Result.findAll({ where: { match_id: ids }, attributes: ['match_id'], transaction })).map(r => r.match_id));
        if (isRoundAim(info.aim)) {
            round = await Round.findOne({ where: { id: roundId, league_id: league.id }, transaction });
            if (!round) throw new CardError(400, 'Elige una jornada de esta liga');
            const matches = await Match.findAll({ where: { round_id: round.id }, transaction });
            if (!matches.length) throw new CardError(409, 'Esa jornada no tiene partidos');
            const resolved = await resolvedOf(matches.map(m => m.id));
            if (matches.some(m => hasStarted(m, resolved))) throw new CardError(409, `La jornada ya ha empezado: ${info.label} se juega antes del primer partido`);
            if (info.aim === 'team') {
                const teams = await teamsByMatch(matches.map(m => m.id));
                if (!Object.values(teams).flat().includes(Number(teamId))) throw new CardError(400, 'Elige un equipo que juegue esta jornada');
                data = { team_id: Number(teamId) };
            }
        } else if (info.aim === 'three') {
            const ids = [...new Set((matchIds || []).map(Number))];
            if (ids.length !== COMBO_MATCHES) throw new CardError(400, `Elige ${COMBO_MATCHES} partidos distintos`);
            round = await Round.findOne({ where: { id: roundId, league_id: league.id }, transaction });
            const matches = round ? await Match.findAll({ where: { id: ids, round_id: round.id }, transaction }) : [];
            if (matches.length !== COMBO_MATCHES) throw new CardError(400, 'Los partidos tienen que ser de la misma jornada');
            const resolved = await resolvedOf(ids);
            if (matches.some(m => hasStarted(m, resolved))) throw new CardError(409, 'Alguno de esos partidos ya ha empezado');
            data = { match_ids: ids };
        } else {
            match = await Match.findOne({ where: { id: matchId, league_id: league.id }, transaction });
            if (!match) throw new CardError(400, 'Elige un partido de esta liga');
            if (!match.round_id) throw new CardError(409, 'Ese partido no tiene jornada');
            if (hasStarted(match, await resolvedOf([match.id]))) throw new CardError(409, 'Ese partido ya ha empezado');
            round = await Round.findByPk(match.round_id, { transaction });
            if (info.aim === 'score') {
                if (!SCORES[match.format]) throw new CardError(400, `${info.label} solo vale en partidos BO3 o BO5`);
                const teams = (await teamsByMatch([match.id]))[match.id] || [];
                if (!teams.includes(Number(winner)) || !SCORES[match.format].includes(score)) throw new CardError(400, 'Elige un ganador y un marcador');
                data = { winner: Number(winner), score };
            }
            if (userCard.card === 'prismaticos') data = { top: await topScore(match.id, transaction) };
        }

        // La carta gratis, solo en su jornada.
        if (userCard.source === 'free' && Number(userCard.source_ref) !== round.id) {
            const own = await Round.findByPk(Number(userCard.source_ref), { transaction });
            throw new CardError(409, `Esa carta gratis solo vale en su jornada${own ? ` (${own.name || 'J' + own.order})` : ''}`);
        }

        // La carta del partido, solo en su partido.
        if (userCard.source === 'match' && (!match || Number(userCard.source_ref) !== match.id)) {
            throw new CardError(409, 'Esa carta solo vale para su partido');
        }

        // Hasta 2 de puntos por jornada y nunca la misma dos veces.
        const mine = await CardPlay.findAll({ where: { user_id: userId, round_id: round.id, status: 'active' }, transaction });
        if (mine.some(p => p.card === userCard.card)) throw new CardError(409, `Ya has jugado ${info.label} esta jornada: cada carta, una vez por jornada`);
        if (info.limited && mine.filter(p => CARDS[p.card]?.limited).length >= EFFECTS_PER_ROUND) {
            throw new CardError(409, `Ya has jugado ${EFFECTS_PER_ROUND} cartas de puntos esta jornada`);
        }
        if (userCard.card === 'remontada' && !(await isBehind(userId, league.id, transaction))) throw new CardError(409, BEHIND_ONLY);

        // El Gafe pide un rival que aún no tenga uno esta jornada; la Alianza, un
        // compañero sin otra alianza (y que tú tampoco la tengas).
        if (needsTarget(info.aim)) {
            const ally = info.aim === 'ally';
            const target = Number(targetUserId);
            if (!target) throw new CardError(400, ally ? 'Elige con quién te alías' : `Elige a quién echarle el ${info.label}`);
            if (target === Number(userId)) throw new CardError(400, ally ? 'No puedes aliarte contigo' : `No puedes echarte el ${info.label} a ti mismo`);
            const member = await LeagueParticipation.count({ where: { user_id: target, league_id: league.id }, transaction });
            if (!member) throw new CardError(400, 'Ese jugador no está en la liga');
            // Los candados, siempre en el mismo orden: dos alianzas cruzadas no se bloquean.
            for (const uid of (ally ? [Number(userId), target].sort((a, b) => a - b) : [target])) {
                await sequelize.query('SELECT pg_advisory_xact_lock(:ns, :uid)', { replacements: { ns: LOCK_PUNISHED, uid }, transaction });
            }
            if (ally) {
                const allied = (uid) => CardPlay.count({ where: { card: 'alianza', round_id: round.id, status: 'active', [Op.or]: [{ user_id: uid }, { target_user_id: uid }] }, transaction });
                if (await allied(userId)) throw new CardError(409, 'Ya estás en una alianza esta jornada');
                if (await allied(target)) throw new CardError(409, 'Ese jugador ya está en una alianza esta jornada');
            } else {
                const punished = await CardPlay.findOne({ where: { card: 'gafe', target_user_id: target, round_id: round.id, status: 'active' }, transaction });
                if (punished) throw new CardError(409, 'Ese jugador ya tiene un Gafe esta jornada');
            }
        }

        const play = await CardPlay.create({
            user_card_id: userCard.id,
            user_id: userId,
            league_id: league.id,
            round_id: round.id,
            card: userCard.card,
            match_id: match ? match.id : null,
            target_user_id: needsTarget(info.aim) ? Number(targetUserId) : null,
            data,
        }, { transaction });
        await userCard.update({ status: 'played' }, { transaction });

        return { play };
    });
}

/**
 * El marcador más votado de un partido, para los Prismáticos: { total, winner, score,
 * votes }, o { total: 0 } si aún no ha votado nadie. Cuenta una predicción por persona
 * (la más nueva), como el agregador.
 */
async function topScore(matchId, transaction) {
    const preds = await Prediction.findAll({ where: { match_id: matchId }, order: [['id', 'ASC']], transaction });
    const newest = new Map(preds.map(p => [p.user_id, p]));
    const tally = {};
    for (const p of newest.values()) {
        const k = `${p.winner}:${p.description}`;
        tally[k] = tally[k] || { winner: p.winner, score: p.description, votes: 0 };
        tally[k].votes += 1;
    }
    const top = Object.values(tally).sort((a, b) => b.votes - a.votes)[0];
    return { total: newest.size, ...top };
}

const BEHIND_ONLY = 'Solo se juega si vas en la mitad de abajo de la liga';

/** Si alguien va en la mitad de abajo de su liga (por debajo de la mediana de puntos). */
async function isBehind(userId, leagueId, transaction) {
    const rows = await LeagueParticipation.findAll({ where: { league_id: leagueId, week: -1 }, attributes: ['user_id', 'points'], transaction });
    const me = rows.find(r => r.user_id === Number(userId));
    return Boolean(me) && me.points < median(rows.map(r => r.points));
}

// ── Lo que se enseña ────────────────────────────────────────────────────────────

const PUBLIC_USER = ['id', 'username', 'logo_url'];

/**
 * Mi mano en una liga, mis jugadas y lo que necesita la pantalla para jugar.
 *
 * @returns {Promise<Object>}
 */
async function handOf(userId, leagueId) {
    const league = await League.findByPk(leagueId, { attributes: ['id', 'name', 'status', 'cards_enabled'] });
    if (!league) throw new CardError(404, 'Liga no encontrada');
    await expireIfFinished(league);
    await expireFreeCards(userId, leagueId);

    const [hand, plays] = await Promise.all([
        UserCard.findAll({ where: { user_id: userId, league_id: leagueId, status: 'in_hand', card: KEYS }, order: [['id', 'ASC']] }),
        CardPlay.findAll({ where: { user_id: userId, league_id: leagueId, card: KEYS }, order: [['id', 'DESC']] }),
    ]);
    const behind = hand.some(c => c.card === 'remontada') && await isBehind(userId, leagueId);
    const rounds = {};
    for (const p of plays) if (!rounds[p.round_id]) rounds[p.round_id] = await Round.findByPk(p.round_id);
    const effectsByRound = {};
    const reboundsByRound = {};
    for (const r of Object.values(rounds)) {
        if (!r) continue;
        const re = await roundEffects(r);
        effectsByRound[r.id] = re.effects;
        reboundsByRound[r.id] = re.rebounds;
    }
    const targets = await User.findAll({ where: { id: plays.map(p => p.target_user_id).filter(Boolean) }, attributes: PUBLIC_USER });

    return {
        league: { id: league.id, status: league.status },
        enabled: league.cards_enabled,
        effectsPerRound: EFFECTS_PER_ROUND,
        catalog: Object.keys(CARDS).map(cardInfo),
        hand: await Promise.all(hand.map(async c => {
            const base = { id: c.id, source: c.source, created_at: c.created_at, ...cardInfo(c.card), blocked: c.card === 'remontada' && !behind ? BEHIND_ONLY : null };
            if (c.source === 'match') {
                // La del partido dice de qué partido es: solo vale ahí.
                const Team = require('../models/team');
                const m = await Match.findByPk(Number(c.source_ref), { include: [{ model: Team, attributes: ['id', 'name', 'acronym'], through: { attributes: [] } }] });
                return { ...base, match: m ? { id: m.id, round_id: m.round_id, date: m.date, Teams: m.Teams } : null };
            }
            if (c.source !== 'free') return base;
            // La gratis dice de qué jornada es: solo vale ahí.
            const r = await Round.findByPk(Number(c.source_ref), { attributes: ['id', 'order', 'name'] });
            return { ...base, round: r ? { id: r.id, order: r.order, name: r.name } : null };
        })),
        plays: await Promise.all(plays.map(async p => ({
            id: p.id,
            round_id: p.round_id,
            round_order: rounds[p.round_id]?.order ?? null,
            match_id: p.match_id,
            status: p.status,
            target: targets.find(t => t.id === p.target_user_id) || null,
            effect: effectsByRound[p.round_id]?.[p.id] ?? null,
            rebounded: Boolean(reboundsByRound[p.round_id]?.[p.id]),
            locked: (await lockOf(p)).started,
            key: p.card,
            data: p.data,
            card: cardInfo(p.card),
        }))),
    };
}

/**
 * Las cartas jugadas en una jornada, tal como las puede ver quien pregunta: las
 * suyas siempre; las de los demás, cuando empieza su partido (o la jornada); un admin,
 * todas.
 */
async function roundPlaysFor({ viewerId, isAdmin, roundId }) {
    const round = await Round.findByPk(roundId);
    if (!round) throw new CardError(404, 'Jornada no encontrada');
    const { plays, effects, rebounds } = await roundEffects(round);
    const visible = [];
    for (const p of plays) {
        if (!CARDS[p.card]) continue; // una carta retirada
        const revealed = (await lockOf(p)).started;
        if (revealed || isAdmin || p.user_id === viewerId) visible.push({ play: p, revealed });
    }
    const users = await User.findAll({
        where: { id: [...new Set(visible.flatMap(v => [v.play.user_id, v.play.target_user_id]).filter(Boolean))] },
        attributes: PUBLIC_USER,
    });
    const userOf = (id) => users.find(u => u.id === id) || null;
    return visible.map(({ play, revealed }) => ({
        id: play.id,
        revealed,
        mine: play.user_id === viewerId,
        user: userOf(play.user_id),
        target: userOf(play.target_user_id),
        match_id: play.match_id,
        data: play.data,
        effect: effects[play.id] ?? null,
        rebounded: Boolean(rebounds[play.id]),
        key: play.card,
        card: cardInfo(play.card),
    }));
}

// ── Admin ───────────────────────────────────────────────────────────────────────

/**
 * Anula una jugada: deja de contar (la carta no vuelve) y la jornada se vuelve a
 * puntuar, por diferencia.
 */
async function annulPlay(playId) {
    const play = await CardPlay.findByPk(playId);
    if (!play) throw new CardError(404, 'Jugada no encontrada');
    if (play.status === 'annulled') return play;
    await play.update({ status: 'annulled' });
    const round = await Round.findByPk(play.round_id);
    if (round) {
        const statsAggregator = require('./statsAggregator');
        await statsAggregator.applyWeekPoints(round.league_id, round.order);
    }
    return play;
}

/** Todas las jugadas de una liga, para el panel. */
async function leaguePlays(leagueId) {
    const plays = await CardPlay.findAll({ where: { league_id: leagueId, card: KEYS }, order: [['id', 'DESC']] });
    const rounds = await Round.findAll({ where: { id: [...new Set(plays.map(p => p.round_id))] } });
    const effectsByRound = {};
    const reboundsByRound = {};
    for (const r of rounds) {
        const re = await roundEffects(r);
        effectsByRound[r.id] = re.effects;
        reboundsByRound[r.id] = re.rebounds;
    }
    const users = await User.findAll({
        where: { id: [...new Set(plays.flatMap(p => [p.user_id, p.target_user_id]).filter(Boolean))] },
        attributes: PUBLIC_USER,
    });
    const userOf = (id) => users.find(u => u.id === id) || null;
    return plays.map(p => ({
        id: p.id,
        round_id: p.round_id,
        round_order: rounds.find(r => r.id === p.round_id)?.order ?? null,
        match_id: p.match_id,
        status: p.status,
        user: userOf(p.user_id),
        target: userOf(p.target_user_id),
        effect: p.status === 'active' ? (effectsByRound[p.round_id]?.[p.id] ?? null) : 0,
        rebounded: Boolean(reboundsByRound[p.round_id]?.[p.id]),
        created_at: p.created_at,
        key: p.card,
        card: cardInfo(p.card),
    }));
}

/**
 * Los avisos de Gafe que le quedan por ver a alguien, para el aviso a pantalla
 * completa al entrar.
 *
 * Un Gafe avisa dos veces como mucho: al empezar su partido (`pending`: ya no es
 * secreto, aún no se sabe) y con el resultado (`hit` si falló el ganador o no votó,
 * `miss` si acertó). Quien entra ya con el resultado ve solo el segundo.
 *
 * `points` es lo que le ha quitado de verdad (el castigo no deja la jornada por debajo
 * de 0, así que puede ser 0 aunque le haya pillado).
 */
async function gafeNotices(userId) {
    const Team = require('../models/team');
    const plays = await CardPlay.findAll({
        where: {
            target_user_id: userId,
            card: 'gafe',
            status: 'active',
            [Op.or]: [{ target_seen: null }, { target_seen: 'pending' }],
        },
        order: [['id', 'ASC']],
    });
    const notices = [];
    const effectsOf = {};
    for (const play of plays) {
        if (!(await lockOf(play)).started) continue; // aún es secreto
        if (!effectsOf[play.round_id]) effectsOf[play.round_id] = await roundEffects(await Round.findByPk(play.round_id));
        const effect = effectsOf[play.round_id].effects[play.id];
        const rebounded = Boolean(effectsOf[play.round_id].rebounds[play.id]);
        const result = await Result.findOne({ where: { match_id: play.match_id } });
        const resolved = Boolean(result) && effect !== null && effect !== undefined;
        if (!resolved && play.target_seen === 'pending') continue;

        let state = 'pending';
        let locked = false;
        if (resolved) {
            const pick = await Prediction.findOne({ where: { user_id: userId, match_id: play.match_id }, order: [['id', 'DESC']] });
            // Si rebotó en tu Espejo o lo paró tu Candado, te has librado aunque fallaras.
            locked = !rebounded && await CardPlay.count({ where: { user_id: userId, round_id: play.round_id, card: 'candado', status: 'active' } }) > 0;
            state = rebounded || locked || (pick && pick.winner === result.winner) ? 'miss' : 'hit';
        }
        const [from, match, league] = await Promise.all([
            User.findByPk(play.user_id, { attributes: PUBLIC_USER }),
            Match.findByPk(play.match_id, { include: [{ model: Team, attributes: ['id', 'name', 'acronym'], through: { attributes: [] } }] }),
            League.findByPk(play.league_id, { attributes: ['id', 'name'] }),
        ]);
        notices.push({
            id: play.id,
            state,
            points: resolved ? (rebounded ? 0 : Math.abs(effect)) : null,
            rebounded,
            locked,
            from,
            league,
            match: match && { id: match.id, Teams: match.Teams },
        });
    }
    return notices;
}

/**
 * Marca un aviso de Gafe como visto por quien lo recibió. Solo avanza (de nada a
 * `pending`, de lo que sea a `resolved`), así que dos pestañas no lo desordenan.
 */
async function markNoticeSeen({ userId, playId, state }) {
    if (!['pending', 'resolved'].includes(state)) throw new CardError(400, 'Estado de aviso no válido');
    const play = await CardPlay.findByPk(playId);
    if (!play || play.target_user_id !== userId) throw new CardError(404, 'Aviso no encontrado');
    if (play.target_seen === 'resolved' || play.target_seen === state) return;
    play.target_seen = state;
    await play.save();
}

module.exports = {
    lockHand,
    gafeNotices,
    markNoticeSeen,
    CARDS,
    FREE_POOL,
    EFFECTS_PER_ROUND,
    HUCHA_COINS,
    AMULETO_POINTS,
    isRoundAim,
    needsTarget,
    halvesOf,
    teamsByMatch,
    expireFreeCards,
    GAFE_POINTS,
    CardError,
    cardPoints,
    hasStarted,
    giveCard,
    grantFreeCard,
    playCard,
    handOf,
    roundPlaysFor,
    annulPlay,
    leaguePlays,
    expireIfFinished,
};
