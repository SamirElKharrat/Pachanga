import { API } from '../services/api';
import { showAlert } from '../components/atoms/AlertInfo';

/**
 * Ayudas de las cartas para el cliente. Las reglas viven en el servidor
 * (server/utils/cards.js): aquí solo se pinta lo que llega.
 */

/** Lo que ha valido una jugada, en texto, con su clase para pintarla. */
export function effectText(effect) {
    if (effect === null || effect === undefined) return { text: 'Pendiente', cls: 'pending' };
    if (effect === 0) return { text: '0', cls: 'zero' };
    return { text: `${effect > 0 ? '+' : '−'}${Math.abs(effect)}`, cls: effect > 0 ? 'up' : 'down' };
}

const PENDING = { text: 'Pendiente', cls: 'pending' };

/**
 * Lo que ha valido una jugada. Las que no dan puntos lo dicen a su manera (lo que
 * devolvió el Espejo, lo que ahorró el Candado, las pachanguitas de la Hucha); los
 * Prismáticos no valen nada: null.
 */
export function playEffectText(p) {
    if (p.key === 'prismaticos') return null;
    const known = p.effect !== null && p.effect !== undefined;
    if (['espejo', 'candado', 'amuleto'].includes(p.key)) {
        if (!known) return PENDING;
        return p.effect > 0 ? { text: `${p.key === 'espejo' ? 'Devolvió' : 'Ahorró'} ${p.effect}`, cls: 'up' } : { text: 'Sin usar', cls: 'zero' };
    }
    if (p.key === 'hucha') {
        if (!known) return PENDING;
        return p.effect > 0 ? { text: `+${p.effect} pachanguitas`, cls: 'up' } : { text: 'Nada', cls: 'zero' };
    }
    if (p.rebounded) {
        if (!known) return { text: 'Rebotó', cls: 'pending' };
        return { text: p.effect ? `Rebotó · −${Math.abs(p.effect)}` : 'Rebotó · 0', cls: p.effect ? 'down' : 'zero' };
    }
    return effectText(p.effect);
}

/** Si una carta se juega sobre toda la jornada (y se bloquea al empezar el primer partido). */
export const isRoundAim = (aim) => ['round', 'team', 'ally'].includes(aim);
/** Si una carta pide elegir a alguien (rival o compañero). */
export const needsTarget = (aim) => aim === 'rival' || aim === 'ally';
/** Los marcadores que puede poner la Segunda opinión. */
export const SECOND_SCORES = { BO3: ['2-0', '2-1'], BO5: ['3-0', '3-1', '3-2'] };
/** Partidos que pide el Combo. */
export const COMBO_MATCHES = 3;

const teamName = (t) => t?.acronym || t?.name || '¿?';
/** Los equipos que juegan en unos partidos, sin repetir. */
export const teamsIn = (matches) => [...new Map(matches.flatMap(m => m.Teams || []).map(t => [t.id, t])).values()];

/** A qué se jugó: «a Bruno · G2 vs KC», «Toda la jornada», «2-1 para G2 · G2 vs KC»… */
export function playDetail(p, matches) {
    const nameOf = (id) => { const m = matches.find(x => x.id === id); return m ? matchName(m) : 'un partido'; };
    const team = (id) => teamName(teamsIn(matches).find(t => t.id === id));
    const where = nameOf(p.match_id);
    switch (p.key) {
        case 'gafe': return `a ${p.target?.username || '¿?'} · ${where}`;
        case 'alianza': return `con ${p.target?.username || '¿?'}`;
        case 'hincha': return `con ${team(p.data?.team_id)}`;
        case 'combo': return (p.data?.match_ids || []).map(nameOf).join(', ');
        case 'segunda': return `${p.data?.score} para ${team(p.data?.winner)} · ${where}`;
        case 'prismaticos': {
            const top = p.data?.top;
            return `${where} · ${top?.total ? `lo más votado, ${top.score} para ${team(top.winner)} (${top.votes} de ${top.total})` : 'aún no había votos'}`;
        }
        default: return isRoundAim(p.card.aim) ? 'Toda la jornada' : where;
    }
}

/** «G2 vs FNC», a partir de un partido con sus Teams. */
export const matchName = (match) => (match?.Teams?.length === 2
    ? `${match.Teams[0].acronym || match.Teams[0].name} vs ${match.Teams[1].acronym || match.Teams[1].name}`
    : match?.name || 'Partido');

/** Si un partido ya ha empezado: lo mismo que mira el servidor para bloquear cartas. */
export const matchStarted = (match, now = new Date()) =>
    !match || match.status !== 'scheduled' || new Date(match.date) <= now;

/**
 * Avisa de las cartas gratis que acaban de llegar (las de los últimos minutos). Se
 * llama al enviar la jornada, que es cuando llegan.
 *
 * @param {number} leagueId
 */
export async function announceFreeCards(leagueId) {
    try {
        const hand = await API.get(`/cards/hand/${leagueId}`);
        if (!hand?.enabled) return;
        const recent = (hand.hand || []).filter(c => c.source === 'free' && Date.now() - new Date(c.created_at).getTime() < 3 * 60 * 1000);
        recent.forEach(c => showAlert('success', `Carta gratis por la jornada completa: ${c.label}`));
    } catch {
        // Sin cartas o sin liga: no hay nada que avisar.
    }
}

/** El nombre de cada rareza, como se enseña en la carta. */
export const RARITY_LABEL = {
    comun: 'Común',
    poco: 'Infrecuente',
    raro: 'Rara',
    epico: 'Épica',
    leg: 'Legendaria',
};
