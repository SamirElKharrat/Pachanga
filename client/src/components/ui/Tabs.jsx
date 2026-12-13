import React from 'react';
import { TabGroup, TabList, Tab, TabPanels, TabPanel } from '@headlessui/react';
import { cx } from './cx';

/**
 * Tabs — pestañas (Headless UI Tabs: flechas, Inicio/Fin, roles ARIA).
 * La pestaña activa es una pieza amarilla con sombra, como el menú.
 *
 * <Tabs items={[{ key: 'resumen', label: 'Resumen', children: <Resumen /> }, …]}
 *       activeKey={tab} onChange={setTab} />
 *
 * @param {Array<{key:string, label:React.ReactNode, icon?:React.ReactNode, children?:React.ReactNode, disabled?:boolean}>} items
 * @param {string} [activeKey]        controlado
 * @param {string} [defaultActiveKey] no controlado
 * @param {(key: string) => void} [onChange]
 * @param {string} [aria-label]       nombre de la lista de pestañas
 */
export default function Tabs({ items = [], activeKey, defaultActiveKey, onChange, className, 'aria-label': ariaLabel }) {
    const idx = (k) => Math.max(0, items.findIndex(i => i.key === k));
    const controlled = activeKey !== undefined;
    return (
        <TabGroup
            className={className}
            {...(controlled ? { selectedIndex: idx(activeKey) } : { defaultIndex: idx(defaultActiveKey) })}
            onChange={(i) => onChange?.(items[i]?.key)}
        >
            <TabList aria-label={ariaLabel} className="flex gap-1.5 overflow-x-auto px-0.5 pb-2 pt-1 [scrollbar-width:none]">
                {items.map(item => (
                    <Tab
                        key={item.key}
                        disabled={item.disabled}
                        className={cx(
                            'pg-focus inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-[12px] border-2 border-transparent bg-transparent px-3.5 text-sm font-semibold text-ink-soft transition-colors',
                            'hover:bg-raised hover:text-ink data-disabled:opacity-50',
                            'data-selected:bg-accent data-selected:font-extrabold data-selected:text-on-accent data-selected:shadow-key-accent',
                        )}
                    >
                        {item.icon && <span aria-hidden="true" className="inline-flex">{item.icon}</span>}
                        {item.label}
                    </Tab>
                ))}
            </TabList>
            <TabPanels>
                {items.map(item => (
                    <TabPanel key={item.key} className="outline-none">{item.children}</TabPanel>
                ))}
            </TabPanels>
        </TabGroup>
    );
}
