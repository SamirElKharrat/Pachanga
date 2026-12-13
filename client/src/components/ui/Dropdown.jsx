import React from 'react';
import { Menu, MenuButton, MenuItems, MenuItem, MenuSeparator } from '@headlessui/react';
import { cx } from './cx';

/**
 * Dropdown — menú de acciones (Headless UI Menu: flechas, Escape, typeahead).
 *
 * <Dropdown items={[
 *   { key: 'perfil', label: 'Mi Perfil', icon: <User size={16} />, onClick: () => nav('/user') },
 *   { type: 'divider' },
 *   { key: 'salir', label: 'Cerrar sesión', danger: true, onClick: salir },
 * ]}>
 *   <button …>Abrir</button>
 * </Dropdown>
 *
 * @param {React.ReactElement} children   el disparador (un único elemento que acepte ref)
 * @param {Array<{key, label, icon?, onClick?, danger?, disabled?} | {type:'divider'}>} items
 * @param {string} [anchor='bottom start']  'bottom', 'bottom end', 'top start'…
 * @param {string} [className]  del panel (p. ej. w-(--button-width) para igualar el ancho)
 */
export default function Dropdown({ items = [], anchor = 'bottom start', className, children }) {
    return (
        <Menu>
            <MenuButton as={React.Fragment}>{children}</MenuButton>
            <MenuItems
                anchor={{ to: anchor, gap: 6 }}
                transition
                className={cx(
                    'pg-card z-[1060] min-w-44 p-1 text-sm shadow-hard-sm outline-none',
                    'transition duration-100 data-closed:opacity-0 motion-reduce:transition-none',
                    className,
                )}
            >
                {items.map((it, i) => (it.type === 'divider'
                    ? <MenuSeparator key={`d${i}`} className="my-1 h-0.5 bg-line" />
                    : (
                        <MenuItem key={it.key} disabled={it.disabled}>
                            <button
                                type="button"
                                onClick={it.onClick}
                                className={cx(
                                    'flex min-h-10 w-full items-center gap-2.5 rounded-[8px] border-0 bg-transparent px-2.5 text-left font-semibold',
                                    it.danger ? 'text-danger' : 'text-ink',
                                    'data-focus:bg-raised data-disabled:opacity-50',
                                )}
                            >
                                {it.icon && <span aria-hidden="true" className="inline-flex shrink-0">{it.icon}</span>}
                                {it.label}
                            </button>
                        </MenuItem>
                    )))}
            </MenuItems>
        </Menu>
    );
}
