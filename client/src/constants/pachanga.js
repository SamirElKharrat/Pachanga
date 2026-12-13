/** Valores de la Pachanga que comparten varias pantallas. */

/**
 * El id de usuario de Guille. Lo usa ¿Está ganando Guille?
 */
export const GUILLE_ID = 27;

/** Lo que vale acertar una pregunta. Igual que QUESTION_POINTS en el servidor. */
export const QUESTION_POINTS = 4;

/**
 * Lo más largo que se puede escribir en una pregunta de texto. Igual que
 * TEXT_ANSWER_MAX en server/utils/pointsCalculator.js, que es quien lo hace cumplir.
 */
export const TEXT_ANSWER_MAX = 60;

/**
 * Lo que vale cada acierto en un partido, tal como lo cuenta la portada.
 *
 * El cálculo de verdad está en server/utils/pointsCalculator.js
 * (calculatePredictionBreakdown y plenoBonus). Si cambia allí, hay que cambiarlo aquí.
 */
export const MATCH_POINTS = {
    winner: 2,
    exactBO3: 3,
    exactBO5: 5,
    favoriteOnExact: 1,
    // Plenos en la misma semana: 3 → +1, 5 → +2, 6 o más → +3.
    streak: [{ length: 3, bonus: 1 }, { length: 5, bonus: 2 }, { length: 6, bonus: 3 }],
};
