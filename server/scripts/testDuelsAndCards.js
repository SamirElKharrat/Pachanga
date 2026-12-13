/**
 * Prueba de punta a punta de los duelos y de las cartas.
 *
 * Crea una base desechable (`pachanga_duels_test`), juega jornadas cuyos números se
 * saben a mano y comprueba la clasificación, el desglose y las pachanguitas. Pasa por
 * el mismo camino que la web: retar, aceptar, jugar la carta, poner el resultado y
 * puntuar. Nunca toca la base de verdad.
 *
 *   npm run test:duels
 */
const TEST_DB = 'pachanga_duels_test';
const { Sequelize } = require('sequelize');
require('dotenv').config();

const USER = process.env.DB_USER || 'postgres';
const PASS = process.env.DB_PASSWORD || 'samir123';
const HOST = process.env.DB_HOST || 'localhost';
const PORT = process.env.DB_PORT || 5432;

let fallos = 0;
let total = 0;
const check = (nombre, real, esperado) => {
    const ok = JSON.stringify(real) === JSON.stringify(esperado);
    total++;
    if (!ok) fallos++;
    console.log(`${ok ? 'OK   ' : 'FALLO'}  ${nombre}${ok ? '' : `  -> ${JSON.stringify(real)} (esperado ${JSON.stringify(esperado)})`}`);
};
/** El mensaje con el que se rechaza algo, o 'no falló' si cuela. */
const rejects = async (fn) => { try { await fn(); return 'no falló'; } catch (e) { return e.status || `error raro: ${e.message}`; } };
const admin = () => new Sequelize('postgres', USER, PASS, { host: HOST, port: PORT, dialect: 'postgres', logging: false });

async function main() {
    const a = admin();
    await a.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
    await a.query(`CREATE DATABASE ${TEST_DB}`);
    await a.close();

    // configdb lee DB_NAME al cargarse: hay que ponerlo antes.
    process.env.DB_NAME = TEST_DB;
    const sequelize = require('../config/configdb');
    sequelize.options.logging = false;
    const M = (n) => require(`../models/${n}`);
    const [User, Team, League, Round, Match, Result, Prediction, LeagueParticipation, PlayerWeekStat, UserCard, CardPlay, Duel] = [
        'user', 'team', 'league', 'round', 'match', 'result', 'prediction', 'leagueParticipation', 'playerWeekStat', 'userCard', 'cardPlay', 'duel',
    ].map(M);
    ['role', 'favoriteTeam', 'matchStat', 'playerLeagueStat', 'question', 'questionAnswer', 'coinTransaction', 'chestOpen', 'userCosmetic'].forEach(M);
    const [Question, QuestionAnswer] = ['question', 'questionAnswer'].map(M);
    // Como en server.js: el Hincha y la Segunda opinión miran qué equipos juegan.
    Team.belongsToMany(Match, { through: 'TeamMatches' });
    Match.belongsToMany(Team, { through: 'TeamMatches' });
    const agg = require('../utils/statsAggregator');
    const duels = require('../utils/duels');
    const cards = require('../utils/cards');
    const coins = require('../utils/coins');
    await sequelize.sync({ force: true });

    const [ANA, BEA, CARO, DANI] = [1, 2, 3, 4];
    const ALL = [ANA, BEA, CARO, DANI];
    await User.bulkCreate(ALL.map(i => ({ id: i, username: ['', 'Ana', 'Bea', 'Caro', 'Dani'][i], email: `${i}@t.es`, password: 'x' })));
    await Team.bulkCreate([1, 2].map(i => ({ id: i, name: `Team ${i}`, acronym: `T${i}` })));

    const day = 86400000;
    let leagueId = 0;
    let matchId = 0;
    /**
     * Una liga nueva con una jornada de partidos BO1 (2 puntos por acierto, sin bonus
     * de marcador) que empieza mañana. `picks` es quién acierta cada partido: gana
     * siempre el equipo 1, y quien falla vota al 2. null = no votó. Con `format` BO3, cada
     * voto es ganador y marcador: '1 2-0'.
     */
    async function scene(picks, n = picks[ANA].length, format = 'BO1') {
        leagueId++;
        await League.create({ id: leagueId, name: `Liga ${leagueId}`, start_date: new Date(Date.now() - 3 * day), end_date: new Date(Date.now() + 30 * day), cards_enabled: true });
        await LeagueParticipation.bulkCreate(ALL.map(u => ({ user_id: u, league_id: leagueId, week: -1, points: 0 })));
        const round = await Round.create({ league_id: leagueId, order: 1 });
        const ids = [];
        for (let i = 0; i < n; i++) {
            matchId++;
            ids.push(matchId);
            await Match.create({ id: matchId, league_id: leagueId, round_id: round.id, format, date: new Date(Date.now() + day + i * 3600000), status: 'scheduled' });
            await sequelize.query('INSERT INTO "TeamMatches" (match_id, team_id, created_at, updated_at) VALUES (:m, 1, now(), now()), (:m, 2, now(), now())', { replacements: { m: matchId } });
            for (const [u, hits] of Object.entries(picks)) {
                if (hits[i] === null || hits[i] === undefined) continue;
                const [winner, description] = typeof hits[i] === 'string' ? hits[i].split(' ') : [hits[i] ? 1 : 2, '1-0'];
                await Prediction.create({ user_id: Number(u), match_id: matchId, winner: Number(winner), description });
            }
        }
        const lg = leagueId;
        return {
            league: lg, round: round.id, ids,
            challenge: (userId, rivalId, stakeKind, stake) => duels.challenge({ userId, leagueId: lg, roundId: round.id, rivalId, stakeKind, stake }),
            async play(userId, card, opts = {}) {
                const c = await UserCard.create({ user_id: userId, league_id: lg, card, source: 'admin', status: 'in_hand' });
                return (await cards.playCard({ userId, userCardId: c.id, roundId: round.id, ...opts })).play;
            },
            /** Pone el resultado (gana el 1 salvo que se diga otra cosa) y puntúa, como el panel. */
            async result(i, winner = 1, score = '1-0') {
                const old = await Result.findOne({ where: { match_id: ids[i] } });
                if (old) await old.update({ winner, result: score }); else await Result.create({ match_id: ids[i], winner, result: score });
                await Match.update({ status: 'finished' }, { where: { id: ids[i] } });
                await agg.applyForMatch(ids[i]);
            },
            async unresult(i) { await Result.destroy({ where: { match_id: ids[i] } }); await agg.applyForMatch(ids[i]); },
            async all() { for (let i = 0; i < ids.length; i++) await this.result(i); },
            /** Pone todos los resultados BO3: ['1 2-0', '2 2-1'…]. */
            async bo3(list) { for (let i = 0; i < list.length; i++) { const [w, r] = list[i].split(' '); await this.result(i, Number(w), r); } },
            /** Puntos de la clasificación de la liga, por jugador. */
            async table() {
                const rows = await LeagueParticipation.findAll({ where: { league_id: lg, week: -1 } });
                return ALL.map(u => rows.find(r => r.user_id === u)?.points ?? null);
            },
            async col(name) {
                const rows = await PlayerWeekStat.findAll({ where: { league_id: lg, week: 1 } });
                return ALL.map(u => rows.find(r => r.user_id === u)?.[name] ?? 0);
            },
            /** Lo que la web dice que ha valido cada jugada: id → puntos. */
            effects: async () => Object.fromEntries((await cards.leaguePlays(lg)).map(p => [p.id, p.effect])),
        };
    }
    const wallet = async () => Promise.all(ALL.map(u => coins.balanceOf(u)));
    /** Lo que ha movido un duelo de pachanguitas, por jugador (sin pleno ni otros premios). */
    const duelCoins = async (id) => {
        const rows = await sequelize.query('SELECT user_id, SUM(amount)::int AS n FROM "CoinTransaction" WHERE ref_type = \'duel\' AND ref_id = :id GROUP BY user_id', { replacements: { id: String(id) }, type: 'SELECT' });
        return ALL.map(u => rows.find(r => r.user_id === u)?.n ?? 0);
    };
    const V = true, X = false;

    // ── Duelos de puntos ──────────────────────────────────────────────────────────
    console.log('\n--- Duelos: puntos ---');
    for (const stake of [1, 3, 5]) {
        // Ana 4 (dos aciertos), Bea 2 (uno), Caro 4, Dani 0
        const s = await scene({ [ANA]: [V, V], [BEA]: [V, X], [CARO]: [V, V], [DANI]: [X, X] });
        const d = await s.challenge(ANA, BEA, 'points', stake);
        await duels.respond({ userId: BEA, duelId: d.id, accept: true });
        await s.result(0);
        check(`apuesta ${stake}: a media jornada no se mueve nada`, await s.table(), [2, 2, 2, 0]);
        await s.result(1);
        check(`apuesta ${stake}: gana Ana, +${stake} y −${stake}`, await s.table(), [4 + stake, 2 - stake, 4, 0]);
        check(`apuesta ${stake}: suma cero en el desglose`, await s.col('points_duel'), [stake, -stake, 0, 0]);
        await d.reload();
        check(`apuesta ${stake}: queda resuelto con Ana de ganadora`, [d.status, d.winner_id], ['resolved', ANA]);
    }
    {
        const s = await scene({ [ANA]: [V, X], [BEA]: [V, V] });
        const d = await s.challenge(ANA, BEA, 'points', 5);
        await duels.respond({ userId: BEA, duelId: d.id, accept: true });
        await s.all();
        check('gana el retado: los puntos van al revés', (await s.table()).slice(0, 2), [2 - 5, 4 + 5]);
        await agg.applyForMatch(s.ids[0]); await agg.applyForMatch(s.ids[1]);
        check('volver a puntuar no mueve nada', (await s.table()).slice(0, 2), [-3, 9]);
        await s.result(1, 2);
        check('corregir un resultado le da la vuelta al duelo', (await s.table()).slice(0, 2), [4 + 5, 2 - 5]);
        await d.reload();
        check('y cambia el ganador', d.winner_id, ANA);
        await s.unresult(1);
        check('borrar un resultado deshace el duelo', (await s.table()).slice(0, 2), [2, 2]);
        await s.result(1);
        check('y volver a ponerlo lo rehace', (await s.table()).slice(0, 2), [-3, 9]);
        await duels.annul(d.id);
        check('anularlo devuelve los puntos', (await s.table()).slice(0, 2), [2, 4]);
    }
    {
        const s = await scene({ [ANA]: [V, X], [BEA]: [X, V] });
        const d = await s.challenge(ANA, BEA, 'points', 5);
        await duels.respond({ userId: BEA, duelId: d.id, accept: true });
        await s.all();
        await d.reload();
        check('empate: nadie gana ni pierde', [(await s.table()).slice(0, 2), d.status, d.winner_id], [[2, 2], 'resolved', null]);
    }
    {
        const s = await scene({ [ANA]: [V, V], [BEA]: [X, X], [CARO]: [V, V], [DANI]: [X, X] });
        await s.challenge(ANA, BEA, 'points', 5); // sin contestar
        const d2 = await s.challenge(CARO, DANI, 'points', 3);
        await duels.respond({ userId: DANI, duelId: d2.id, accept: false });
        await s.all();
        check('sin aceptar o rechazado no mueve puntos', await s.table(), [4, 0, 4, 0]);
    }

    // ── Duelos de pachanguitas ────────────────────────────────────────────────────
    console.log('\n--- Duelos: pachanguitas ---');
    for (const u of ALL) await coins.adminAdjust({ userId: u, amount: 60, note: 'prueba', adminId: ANA });
    for (const stake of [5, 10, 15]) {
        const s = await scene({ [ANA]: [V, V], [BEA]: [V, X] });
        const before = await wallet();
        const d = await s.challenge(ANA, BEA, 'coins', stake);
        check(`apuesta ${stake}: al retar paga solo Ana`, (await wallet()).map((n, i) => n - before[i]), [-stake, 0, 0, 0]);
        await duels.respond({ userId: BEA, duelId: d.id, accept: true });
        check(`apuesta ${stake}: al aceptar paga también Bea`, (await wallet()).map((n, i) => n - before[i]), [-stake, -stake, 0, 0]);
        await s.all();
        check(`apuesta ${stake}: Ana se lleva el bote (+${stake}) y Bea pierde lo suyo`, await duelCoins(d.id), [stake, -stake, 0, 0]);
        check(`apuesta ${stake}: los puntos de la liga no se tocan`, (await s.table()).slice(0, 2), [4, 2]);
    }
    {
        const s = await scene({ [ANA]: [V, V], [BEA]: [V, X] });
        const d = await s.challenge(ANA, BEA, 'coins', 15);
        await duels.respond({ userId: BEA, duelId: d.id, accept: true });
        await s.all();
        await s.result(1, 2);
        check('corregir el resultado pasa el bote al otro', await duelCoins(d.id), [-15, 15, 0, 0]);
        await duels.annul(d.id);
        check('anularlo deja a los dos como estaban', await duelCoins(d.id), [0, 0, 0, 0]);
    }
    {
        const s = await scene({ [ANA]: [V, X], [BEA]: [X, V], [CARO]: [V, X], [DANI]: [V, X] });
        const d = await s.challenge(ANA, BEA, 'coins', 10);
        await duels.respond({ userId: BEA, duelId: d.id, accept: true });
        const no = await s.challenge(CARO, DANI, 'coins', 15);
        await duels.respond({ userId: DANI, duelId: no.id, accept: false });
        check('si lo rechazan, se devuelve', await duelCoins(no.id), [0, 0, 0, 0]);
        const back = await s.challenge(CARO, DANI, 'coins', 5);
        await duels.cancel({ userId: CARO, duelId: back.id });
        check('si lo retira quien reta, se devuelve', await duelCoins(back.id), [0, 0, 0, 0]);
        const late = await s.challenge(CARO, DANI, 'coins', 5);
        await s.all();
        check('empate: cada uno recupera lo suyo', await duelCoins(d.id), [0, 0, 0, 0]);
        await duels.expirePending({ id: late.id });
        await late.reload();
        check('sin contestar caduca y se devuelve', [late.status, await duelCoins(late.id)], ['expired', [0, 0, 0, 0]]);
    }

    // ── Lo que no se puede ────────────────────────────────────────────────────────
    console.log('\n--- Duelos: lo que no deja hacer ---');
    {
        const s = await scene({ [ANA]: [V, V], [BEA]: [V, X] });
        for (const n of [0, 2, 4, 6, -1, 1.5]) check(`apostar ${n} puntos`, await rejects(() => s.challenge(ANA, BEA, 'points', n)), 400);
        for (const n of [1, 3, 20, 25, -5]) check(`apostar ${n} pachanguitas`, await rejects(() => s.challenge(ANA, BEA, 'coins', n)), 400);
        check('apostar otra cosa', await rejects(() => s.challenge(ANA, BEA, 'cards', 5)), 400);
        check('retarte a ti', await rejects(() => s.challenge(ANA, ANA, 'points', 1)), 400);
        const d = await s.challenge(ANA, BEA, 'points', 1);
        check('un segundo duelo en la jornada', await rejects(() => s.challenge(ANA, CARO, 'points', 1)), 409);
        check('retar a quien ya tiene uno', await rejects(() => s.challenge(CARO, BEA, 'points', 1)), 409);
        check('aceptar el duelo de otro', await rejects(() => duels.respond({ userId: CARO, duelId: d.id, accept: true })), 404);
        await s.result(0);
        check('aceptar con la jornada empezada', await rejects(() => duels.respond({ userId: BEA, duelId: d.id, accept: true })), 409);
        check('retar con la jornada empezada', await rejects(() => s.challenge(CARO, DANI, 'points', 1)), 409);
        const p = await scene({ [ANA]: [V], [BEA]: [V] });
        const poor = await coins.balanceOf(DANI);
        await coins.adminAdjust({ userId: DANI, amount: 4 - poor, note: 'prueba', adminId: ANA });
        check('apostar más pachanguitas de las que tienes', await rejects(() => p.challenge(DANI, ANA, 'coins', 5)), 409);
    }
    {
        // Duelos de antes del cambio de apuestas (2 puntos, 20 pachanguitas): se siguen resolviendo.
        const s = await scene({ [ANA]: [V, V], [BEA]: [V, X] });
        await Duel.create({ league_id: s.league, round_id: s.round, challenger_id: ANA, rival_id: BEA, stake_kind: 'points', stake: 2, status: 'accepted' });
        await s.all();
        check('un duelo antiguo de 2 puntos se resuelve igual', (await s.table()).slice(0, 2), [6, 0]);
    }

    // ── Gafe ──────────────────────────────────────────────────────────────────────
    console.log('\n--- Gafe ---');
    {
        // Bea acierta el 1 (2 puntos) y el 2 (2) y falla el 3. Caro, Gafe al 3 de Bea.
        const s = await scene({ [ANA]: [V, V, X], [BEA]: [V, V, X], [CARO]: [V, V, X], [DANI]: [V, V, X] });
        const play = await s.play(CARO, 'gafe', { matchId: s.ids[2], targetUserId: BEA });
        await s.result(0); await s.result(1);
        check('antes de su partido no quita nada', [await s.table(), (await s.effects())[play.id]], [[4, 4, 4, 4], null]);
        await s.result(2);
        check('falla: pierde 2, y solo la víctima', await s.table(), [4, 2, 4, 4]);
        check('sale en la columna de cartas', await s.col('points_card'), [0, -2, 0, 0]);
        check('lo que se enseña coincide con lo que se quita', (await s.effects())[play.id], -2);
        await s.result(2, 2);
        // 3 aciertos exactos seguidos: 6 de los partidos y 1 del pleno.
        check('corregir: si al final acertó, se le devuelve', (await s.table())[1], 7);
        await s.result(2, 1);
        check('y si vuelve a fallar, se le quita otra vez', (await s.table())[1], 2);
        await cards.annulPlay(play.id);
        check('anular el Gafe devuelve los 2', (await s.table())[1], 4);
    }
    {
        const s = await scene({ [ANA]: [V, V], [BEA]: [V, V], [CARO]: [V, V], [DANI]: [V, V] });
        await s.play(ANA, 'gafe', { matchId: s.ids[1], targetUserId: BEA });
        await s.all();
        check('acierta: no pierde nada', await s.table(), [4, 4, 4, 4]);
    }
    {
        const s = await scene({ [ANA]: [V, V], [BEA]: [V, null], [CARO]: [V, V] });
        await s.play(ANA, 'gafe', { matchId: s.ids[1], targetUserId: BEA });
        await s.all();
        check('no votó: pierde 2', (await s.table())[1], 0);
    }
    {
        const s = await scene({ [ANA]: [V, V], [BEA]: [X, X] });
        const play = await s.play(ANA, 'gafe', { matchId: s.ids[1], targetUserId: BEA });
        await s.all();
        check('con 0 en la jornada no baja de 0', [(await s.table())[1], (await s.effects())[play.id] || 0], [0, 0]);
    }
    {
        const s = await scene({ [ANA]: [V, V], [BEA]: [V, X], [CARO]: [V, V] });
        await s.play(ANA, 'gafe', { matchId: s.ids[1], targetUserId: BEA });
        check('un segundo castigo al mismo, no', await rejects(() => s.play(CARO, 'gafe', { matchId: s.ids[0], targetUserId: BEA })), 409);
        check('el mismo Gafe dos veces en la jornada, no', await rejects(() => s.play(ANA, 'gafe', { matchId: s.ids[0], targetUserId: CARO })), 409);
        check('echártelo a ti, no', await rejects(() => s.play(CARO, 'gafe', { matchId: s.ids[0], targetUserId: CARO })), 400);
        await s.result(0);
        check('a un partido ya jugado, no', await rejects(() => s.play(CARO, 'gafe', { matchId: s.ids[0], targetUserId: DANI })), 409);
    }
    {
        const s = await scene({ [ANA]: [V, X], [BEA]: [V, X] });
        await s.play(BEA, 'espejo');
        await s.play(ANA, 'gafe', { matchId: s.ids[1], targetUserId: BEA });
        await s.all();
        check('con Espejo rebota: pierde quien lo echó si falló', (await s.table()).slice(0, 2), [0, 2]);
        const t = await scene({ [ANA]: [V, V], [BEA]: [V, X] });
        await t.play(BEA, 'espejo');
        await t.play(ANA, 'gafe', { matchId: t.ids[1], targetUserId: BEA });
        await t.all();
        check('con Espejo, si quien lo echó acertó, nadie pierde', (await t.table()).slice(0, 2), [4, 2]);
    }

    // ── Los dos juntos ────────────────────────────────────────────────────────────
    console.log('\n--- Gafe y duelo a la vez ---');
    {
        // Sin Gafe, Ana y Bea empatan a 2. El Gafe deja a Bea en 0: gana Ana.
        const s = await scene({ [ANA]: [V, X], [BEA]: [V, X], [CARO]: [V, V] });
        const d = await s.challenge(ANA, BEA, 'points', 3);
        await duels.respond({ userId: BEA, duelId: d.id, accept: true });
        await s.play(CARO, 'gafe', { matchId: s.ids[1], targetUserId: BEA });
        await s.all();
        check('el Gafe cuenta para el duelo: Ana 2+3, Bea 2−2−3', (await s.table()).slice(0, 3), [5, -3, 4]);
        check('cartas y duelos, cada uno en su columna', [await s.col('points_card'), await s.col('points_duel')], [[0, -2, 0, 0], [3, -3, 0, 0]]);
        const wk = await LeagueParticipation.findAll({ where: { league_id: s.league, week: 1 } });
        check('la clasificación de la jornada dice lo mismo', [ANA, BEA].map(u => wk.find(r => r.user_id === u)?.points), [5, -3]);
    }

    // ── El resto de cartas ────────────────────────────────────────────────────────
    console.log('\n--- Las demás cartas ---');
    const A20 = '1 2-0', A21 = '1 2-1', B20 = '2 2-0', B21 = '2 2-1';
    const pts = (s) => s.col('points_card');
    /** Juega cartas de Ana en una jornada BO3 y devuelve lo que suman a cada uno. */
    async function bo3(picks, results, ...plays) {
        const s = await scene(picks, results.length, 'BO3');
        for (const [card, opts, who = ANA] of plays) await s.play(who, card, typeof opts === 'function' ? opts(s) : opts);
        await s.bo3(results);
        // Lo que enseña la web y lo que suma el agregador salen de caminos distintos.
        const shown = Object.values(await s.effects());
        return { s, pts: await pts(s), shown };
    }
    const at = (i, more = {}) => (s) => ({ matchId: s.ids[i], ...more });

    let r = await bo3({ [ANA]: [A21, A20] }, [A20, A20], ['calentamiento']);
    check('Calentamiento: acierta el ganador del primero, +1', [r.pts[0], r.shown], [1, [1]]);
    r = await bo3({ [ANA]: [B20, A20] }, [A20, A20], ['calentamiento']);
    check('Calentamiento: falla el primero, 0', [r.pts[0], r.shown], [0, [0]]);
    r = await bo3({ [ANA]: [B20, A20] }, [A20, A20], ['broche']);
    check('Broche final: clava el último, +2', r.pts[0], 2);
    r = await bo3({ [ANA]: [A20, A21] }, [A20, A20], ['broche']);
    check('Broche final: acierta el ganador pero no el marcador, 0', r.pts[0], 0);

    r = await bo3({ [ANA]: [A20], [BEA]: [B20], [CARO]: [B20] }, [A20], ['contracorriente', at(0)]);
    check('Contra corriente: acierta en minoría (1 de 3), +2', [r.pts[0], r.shown], [2, [2]]);
    r = await bo3({ [ANA]: [A20], [BEA]: [B20] }, [A20], ['contracorriente', at(0)]);
    check('Contra corriente: con votos empatados no hay minoría, 0', r.pts[0], 0);
    r = await bo3({ [ANA]: [A20], [BEA]: [B20], [CARO]: [B20] }, [B20], ['contracorriente', at(0)]);
    check('Contra corriente: en minoría y falla, 0', r.pts[0], 0);

    r = await bo3({ [ANA]: [B20] }, [A20], ['red', at(0)]);
    check('Red de seguridad: falla, +1', r.pts[0], 1);
    r = await bo3({ [ANA]: [A20] }, [A20], ['red', at(0)]);
    check('Red de seguridad: acierta, 0', r.pts[0], 0);
    r = await bo3({ [ANA]: [null, A20] }, [A20, A20], ['red', at(0)]);
    check('Red de seguridad: sin votar no hay consuelo', r.pts[0], 0);

    r = await bo3({ [ANA]: [B20, A20, A21, A20] }, [A20, A20, A20, A20], ['racha']);
    check('Racha corta: 3 ganadores seguidos, +1', r.pts[0], 1);
    r = await bo3({ [ANA]: [A20, A20, B20, A20, A20] }, [A20, A20, A20, A20, A20], ['racha']);
    check('Racha corta: 2 y 2, 0', r.pts[0], 0);

    r = await bo3({ [ANA]: [A20], [BEA]: [A20], [CARO]: [A21] }, [A20], ['desempate']);
    check('Desempate: empata con Bea, +1', [r.pts[0], r.shown], [1, [1]]);
    r = await bo3({ [ANA]: [B20], [BEA]: [A20] }, [A20], ['desempate']);
    check('Desempate: empatar a 0 con quien no votó no vale', r.pts[0], 0);

    r = await bo3({ [ANA]: [A20, A20, A21] }, [A20, A20, A20], ['hincha', { teamId: 1 }]);
    check('Hincha: su equipo en 3 aciertos, tope 2', [r.pts[0], r.shown], [2, [2]]);
    r = await bo3({ [ANA]: [B20, A20] }, [A20, A20], ['hincha', { teamId: 2 }]);
    check('Hincha: un acierto suyo, +1', r.pts[0], 1);

    r = await bo3({ [ANA]: [A21] }, [A20], ['segunda', at(0, { winner: 1, score: '2-0' })]);
    check('Segunda opinión: sale el segundo marcador, +2', r.pts[0], 2);
    r = await bo3({ [ANA]: [A20] }, [A20], ['segunda', at(0, { winner: 1, score: '2-0' })]);
    check('Segunda opinión: si ya lo clavaste con el primero, 0', r.pts[0], 0);
    r = await bo3({ [ANA]: [A21] }, [B21], ['segunda', at(0, { winner: 1, score: '2-0' })]);
    check('Segunda opinión: ni uno ni otro, 0', r.pts[0], 0);

    {
        const mk = () => scene({ [ANA]: [A20, A20, B20, A20], [BEA]: [A20, A20, A20, A20] }, 4, 'BO3');
        const s = await mk();
        check('Remontada: con la liga a 0, no deja', await rejects(() => s.play(ANA, 'remontada')), 409);
        await LeagueParticipation.update({ points: 10 }, { where: { league_id: s.league, user_id: [BEA, CARO, DANI], week: -1 } });
        await s.play(ANA, 'remontada');
        await s.bo3([A20, A20, A20, A21]);
        check('Remontada: 2 clavados, +1', (await pts(s))[0], 1);
        const t = await mk();
        await LeagueParticipation.update({ points: 10 }, { where: { league_id: t.league, user_id: ANA, week: -1 } });
        check('Remontada: si vas arriba, no deja', await rejects(() => t.play(ANA, 'remontada')), 409);
    }

    r = await bo3({ [ANA]: [A20, A20, B20, A20] }, [A20, A20, A20, A20], ['escudo']);
    check('Escudo: 3 clavados con un fallo en medio, pleno de 3 (+1)', r.pts[0], 1);
    r = await bo3({ [ANA]: [B20, B20, A20] }, [A20, A20, A20], ['comodin']);
    check('Comodín: solo cuenta el primer fallo, +2', [r.pts[0], r.shown], [2, [2]]);
    r = await bo3({ [ANA]: [A20, A21] }, [A20, A20], ['comodin']);
    check('Comodín: sin fallos, 0', r.pts[0], 0);

    const three = (s) => ({ matchIds: s.ids.slice(0, 3) });
    r = await bo3({ [ANA]: [A20, A21, A20, B20] }, [A20, A20, A20, A20], ['combo', three]);
    check('Combo: los tres, +5', [r.pts[0], r.shown], [5, [5]]);
    r = await bo3({ [ANA]: [A20, A21, B20, A20] }, [A20, A20, A20, A20], ['combo', three]);
    check('Combo: falla uno, 0', r.pts[0], 0);

    r = await bo3({ [ANA]: [A20, A20, A20, A20, B20], [BEA]: [A21, A20, A20, A20, A20] }, [A20, A20, A20, A20, A20], ['alianza', { targetUserId: BEA }]);
    check('Alianza: 4 aciertos juntos, +2 para los dos', [r.pts, r.shown], [[2, 2, 0, 0], [2]]);

    r = await bo3({ [ANA]: [A20, A20, A20, A21] }, [A20, A20, A20, A20], ['redonda']);
    check('Jornada redonda: 3 clavados, +3', r.pts[0], 3);
    r = await bo3({ [ANA]: [A20] }, [A20], ['todo', at(0)]);
    check('Todo o nada: lo clava, +5 más', r.pts[0], 5);
    r = await bo3({ [ANA]: [A21, A20] }, [B20, A20], ['todo', at(0)]);
    check('Todo o nada: falla, −3', [r.pts[0], r.shown], [-3, [-3]]);
    r = await bo3({ [ANA]: [A21, A21] }, [B20, A20], ['todo', at(0)]);
    check('Todo o nada: no baja de 0 (tenía 2)', [r.pts[0], (await r.s.table())[0]], [-2, 0]);

    console.log('\n--- Defensas contra el Gafe ---');
    const gafe = (s) => ({ matchId: s.ids[0], targetUserId: ANA });
    const G = { [ANA]: [B20, A20], [BEA]: [B20, A20] };
    r = await bo3(G, [A20, A20], ['candado'], ['gafe', gafe, BEA]);
    check('Candado: el Gafe no quita nada y dice lo que ahorró', [r.pts, r.shown.sort()], [[0, 0, 0, 0], [0, 2]]);
    r = await bo3(G, [A20, A20], ['amuleto'], ['gafe', gafe, BEA]);
    check('Amuleto: pierde 1 en vez de 2', r.pts, [-1, 0, 0, 0]);
    r = await bo3(G, [A20, A20], ['espejo'], ['gafe', gafe, BEA]);
    check('Espejo: pierde quien lo echó', r.pts, [0, -2, 0, 0]);
    r = await bo3(G, [A20, A20], ['espejo'], ['gafe', gafe, BEA], ['candado', {}, BEA]);
    check('Espejo contra Candado: el rebote se para', r.pts, [0, 0, 0, 0]);
    r = await bo3(G, [A20, A20], ['candado'], ['amuleto'], ['espejo'], ['broche'], ['calentamiento']);
    check('las defensas no gastan las 2 de puntos', r.pts[0], 2);

    console.log('\n--- Empollón, Hucha y Prismáticos ---');
    {
        const s = await scene({ [ANA]: [A20, A20], [BEA]: [A20, B20], [CARO]: [B20, B20], [DANI]: [B20, B20] }, 2, 'BO3');
        const qs = [];
        for (let i = 0; i < 2; i++) qs.push(await Question.create({ league_id: s.league, round_id: s.round, week: 1, text: `P${i}`, options: ['a', 'b'] }));
        for (const q of qs) await QuestionAnswer.create({ user_id: ANA, question_id: q.id, answer: 'a' });
        await s.play(ANA, 'empollon');
        await s.play(ANA, 'hucha');
        await s.play(CARO, 'hucha');
        await s.bo3([A20, A20]);
        const hucha = async (u) => (await sequelize.query('SELECT COALESCE(SUM(amount), 0)::int AS n FROM "CoinTransaction" WHERE reason = \'hucha\' AND user_id = :u AND ref_id = :r', { replacements: { u, r: String(s.round) }, type: 'SELECT' }))[0].n;
        check('con preguntas por corregir, aún no se sabe', [(await pts(s))[0], await hucha(ANA)], [0, 0]);
        for (const q of qs) await q.update({ correct_option: 'a', closed_at: new Date() });
        await agg.applyWeekPoints(s.league, 1);
        check('Empollón: 2 bien, +1', (await pts(s))[0], 1);
        check('Hucha: 12 a quien acabó arriba, nada a quien acabó abajo', [await hucha(ANA), await hucha(CARO)], [12, 0]);
        check('y la web enseña lo mismo', Object.values(await s.effects()).sort((a, b) => a - b), [0, 1, 12]);
        await agg.applyWeekPoints(s.league, 1);
        check('volver a puntuar no la paga dos veces', await hucha(ANA), 12);
        await s.bo3([B20, B20]);
        check('si se corrige y acaba abajo, se devuelve', await hucha(ANA), 0);
        check('y la cobra quien ahora acaba arriba', await hucha(CARO), 12);
    }
    {
        const s = await scene({ [ANA]: [null], [BEA]: [A21], [CARO]: [A21], [DANI]: [B20] }, 1, 'BO3');
        const p = await s.play(ANA, 'prismaticos', { matchId: s.ids[0] });
        check('Prismáticos: ve 2-1 del equipo 1, 2 de 3 votos', [p.data.top.winner, p.data.top.score, p.data.top.votes, p.data.top.total], [1, '2-1', 2, 3]);
        await s.bo3([A20]);
        check('y no da puntos', (await pts(s))[0], 0);
    }

    console.log('\n--- Cartas: lo que no deja hacer ---');
    {
        const s = await scene({ [ANA]: [A20, A20, A20], [BEA]: [A20, A20, A20] }, 3, 'BO3');
        check('Combo con dos partidos', await rejects(() => s.play(ANA, 'combo', { matchIds: s.ids.slice(0, 2) })), 400);
        check('Combo con uno repetido', await rejects(() => s.play(ANA, 'combo', { matchIds: [s.ids[0], s.ids[0], s.ids[1]] })), 400);
        check('Combo con uno de otra jornada', await rejects(() => s.play(ANA, 'combo', { matchIds: [s.ids[0], s.ids[1], 1] })), 400);
        check('Hincha de un equipo que no juega', await rejects(() => s.play(ANA, 'hincha', { teamId: 99 })), 400);
        check('Segunda opinión con un marcador imposible', await rejects(() => s.play(ANA, 'segunda', { matchId: s.ids[0], winner: 1, score: '3-0' })), 400);
        check('Alianza contigo', await rejects(() => s.play(ANA, 'alianza', { targetUserId: ANA })), 400);
        await s.play(ANA, 'alianza', { targetUserId: BEA });
        check('Alianza con quien ya tiene una', await rejects(() => s.play(CARO, 'alianza', { targetUserId: BEA })), 409);
        check('y quien ya está aliado no puede buscar otra', await rejects(() => s.play(BEA, 'alianza', { targetUserId: CARO })), 409);
        check('una Alianza no impide echarle un Gafe a Bea', await rejects(() => s.play(CARO, 'gafe', { matchId: s.ids[0], targetUserId: BEA })), 'no falló');
        await s.play(ANA, 'broche');
        check('una tercera carta de puntos', await rejects(() => s.play(ANA, 'calentamiento')), 409);
        const secret = await cards.roundPlaysFor({ viewerId: DANI, isAdmin: false, roundId: s.round });
        check('antes de empezar, los demás no ven nada', secret.length, 0);
        const bo1 = await scene({ [ANA]: [V] });
        check('Segunda opinión en un BO1', await rejects(() => bo1.play(ANA, 'segunda', { matchId: bo1.ids[0], winner: 2, score: '1-0' })), 400);
        check('una carta retirada', await rejects(() => s.play(DANI, 'doble', { matchId: s.ids[0] })), 400);
    }

    await sequelize.close();
    const b = admin();
    await b.query(`DROP DATABASE IF EXISTS ${TEST_DB}`);
    await b.close();
    console.log(fallos === 0 ? `\nTodo correcto: ${total} comprobaciones.` : `\n${fallos} de ${total} comprobaciones mal.`);
    process.exit(fallos === 0 ? 0 : 1);
}

main().catch(async (e) => {
    console.error('\nERROR:', e);
    try { const b = admin(); await b.query(`DROP DATABASE IF EXISTS ${TEST_DB} WITH (FORCE)`); await b.close(); } catch { /* ya no está */ }
    process.exit(1);
});
