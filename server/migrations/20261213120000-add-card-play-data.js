'use strict';

/**
 * CardPlay.data: lo que se elige al jugar las cartas nuevas (el equipo del Hincha, los
 * tres partidos del Combo, el marcador de la Segunda opinión…). Idempotente: el servidor
 * también la crea al arrancar si falta.
 */
module.exports = {
    async up(queryInterface, Sequelize) {
        const table = await queryInterface.describeTable('CardPlay');
        if (!table.data) await queryInterface.addColumn('CardPlay', 'data', { type: Sequelize.JSONB, allowNull: true });
    },

    async down(queryInterface) {
        const table = await queryInterface.describeTable('CardPlay');
        if (table.data) await queryInterface.removeColumn('CardPlay', 'data');
    },
};
