// Se ejecuta con `npm test` (node:test, sin dependencias).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTheme, THEMES } from './resolveTheme.js';

test('por defecto, oscuro', () => {
    assert.equal(resolveTheme(), 'dark');
});

test('la preferencia explícita manda sobre el sistema', () => {
    assert.equal(resolveTheme({ themePreference: 'light', prefiereOscuro: true }), 'light');
    assert.equal(resolveTheme({ themePreference: 'dark', prefiereOscuro: false }), 'dark');
});

test('«sistema» sigue al sistema operativo', () => {
    assert.equal(resolveTheme({ themePreference: 'system', prefiereOscuro: true }), 'dark');
    assert.equal(resolveTheme({ themePreference: 'system', prefiereOscuro: false }), 'light');
});

test('Worlds va por encima de la preferencia', () => {
    assert.equal(resolveTheme({ hayWorlds: true, themePreference: 'light' }), 'worlds');
    assert.equal(resolveTheme({ hayWorlds: true, themePreference: 'system', prefiereOscuro: false }), 'worlds');
});

test('quien apaga Worlds vuelve a su preferencia', () => {
    assert.equal(resolveTheme({ hayWorlds: true, worldsOptOut: true, themePreference: 'light' }), 'light');
});

test('apagar Worlds sin mundial no cambia nada', () => {
    assert.equal(resolveTheme({ hayWorlds: false, worldsOptOut: true, themePreference: 'dark' }), 'dark');
});

test('una preferencia desconocida cae en «sistema»', () => {
    assert.equal(resolveTheme({ themePreference: 'loquesea', prefiereOscuro: false }), 'light');
});

test('siempre devuelve uno de los temas que pinta pegatina.css', () => {
    for (const hayWorlds of [true, false])
        for (const worldsOptOut of [true, false])
            for (const themePreference of ['system', 'light', 'dark'])
                for (const prefiereOscuro of [true, false])
                    assert.ok(THEMES.includes(resolveTheme({ hayWorlds, worldsOptOut, themePreference, prefiereOscuro })));
});

test('la vista previa de Worlds se ve sin mundial y aunque esté apagado', () => {
    assert.equal(resolveTheme({ vistaPrevia: 'worlds', worldsOptOut: true, themePreference: 'light' }), 'worlds');
});

test('First Stand y MSI siguen la preferencia, también durante el mundial', () => {
    for (const vistaPrevia of ['first-stand', 'msi']) {
        assert.equal(resolveTheme({ vistaPrevia, hayWorlds: true, themePreference: 'light' }), 'light');
        assert.equal(resolveTheme({ vistaPrevia, themePreference: 'dark' }), 'dark');
    }
});
