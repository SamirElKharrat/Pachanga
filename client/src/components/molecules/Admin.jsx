import React, { useState } from 'react';
import { Tab, TabGroup, TabList, TabPanel, TabPanels } from '@headlessui/react';
import {
    BarChart3, CalendarDays, CalendarClock, CircleHelp, FileText, Globe, ListChecks,
    Megaphone, ShieldCheck, TrendingUp, Trophy, User, Users, Zap,
} from 'lucide-react';
import { Card, StickerTitle } from '../ui';
import AdminPanel from '../atoms/AdminPanel';
import StatsRecalc from '../atoms/StatsRecalc';
import QuestionCorrection from '../atoms/QuestionCorrection';
import CoinsAdmin from '../atoms/CoinsAdmin';
import CardsAdmin from '../atoms/cards/CardsAdmin';
import EconomyAdmin from '../atoms/EconomyAdmin';
import { CoinIcon } from '../atoms/CoinBalance';

// Fuera del componente a propósito: si `fields` y `names` fueran arrays nuevos en cada
// pintado, los formularios creerían que han cambiado y volverían a rellenarse encima de
// lo que se está escribiendo.
const TABS = [
    {
        key: '1',
        label: 'Usuarios',
        icon: <User size={16} />,
        children: (
            <AdminPanel
                table="users"
                relation={['roles']}
                name="Usuario"
                fields={['text', 'text', 'password', 'file', 'select']}
                names={['username', 'email', 'password', 'logo_url', 'roles']}
            />
        )
    },
    {
        key: '2',
        label: 'Roles',
        icon: <ShieldCheck size={16} />,
        children: (
            <AdminPanel
                table="roles"
                name="Rol"
                fields={['text']}
                names={['name']}
            />
        )
    },
    {
        key: '3',
        label: 'Ligas',
        icon: <Globe size={16} />,
        children: (
            <AdminPanel
                table="leagues"
                relation={['teams']}
                name="Liga"
                fields={['text', 'date', 'date', 'file', 'multiselect', 'select', 'select', 'boolean']}
                names={['name', 'start_date', 'end_date', 'logo_url', 'teams', 'status', 'theme', 'cards_enabled']}
                optional={['cards_enabled']}
            />
        )
    },
    {
        key: '4',
        label: 'Equipos',
        icon: <Users size={16} />,
        children: (
            <AdminPanel
                table="teams"
                name="Equipo"
                fields={['text', 'text', 'file']}
                names={['name', 'acronym', 'logo_url']}
            />
        )
    },
    {
        key: '4b',
        label: 'Jornadas',
        icon: <CalendarDays size={16} />,
        children: (
            // Orden y nombre pueden ir vacíos: el orden va detrás de la última
            // jornada de la liga y el nombre se genera a partir de la fase.
            <AdminPanel
                table="rounds"
                relation={['leagues']}
                name="Jornada"
                fields={['select', 'select', 'number', 'text']}
                names={['leagues', 'stage', 'order', 'name']}
                optional={['order', 'name']}
            />
        )
    },
    {
        key: '5',
        label: 'Partidos',
        icon: <CalendarClock size={16} />,
        children: (
            // La jornada puede ir vacía: entonces el servidor le pone la de la
            // semana de su fecha, como antes.
            <AdminPanel
                table="matches"
                relation={['leagues', 'teams']}
                name="Partido"
                fields={['select', 'round_select', 'date', 'select', 'select', 'multiselect']}
                names={['leagues', 'round_id', 'date', 'format', 'status', 'teams']}
                optional={['round_id']}
            />
        )
    },
    {
        key: '6',
        label: 'Resultados',
        icon: <Trophy size={16} />,
        children: (
            <AdminPanel
                table="results"
                relation={['matches', 'teams']}
                name="Resultado"
                fields={['select', 'select', 'result_select']}
                names={['match_id', 'winner', 'result']}
            />
        )
    },
    {
        key: '7',
        label: 'Predicciones',
        icon: <FileText size={16} />,
        children: (
            <AdminPanel
                table="predictions"
                relation={['matches', 'teams']}
                name="Predicción"
                fields={['select', 'select', 'select', 'text', 'number']}
                names={['match_id', 'type', 'winner', 'description', 'points']}
            />
        )
    },
    {
        key: '8',
        label: 'Preguntas',
        icon: <CircleHelp size={16} />,
        children: (
            // Las de opciones se crean con la correcta en blanco y se vuelven a
            // editar al cerrar la jornada para marcarla: ese guardado es el que
            // reparte los puntos. Las de texto se corrigen en la pestaña siguiente.
            <AdminPanel
                table="questions"
                relation={['leagues']}
                name="Pregunta"
                fields={['select', 'answer_type', 'round_select', 'text', 'taglist', 'option_select']}
                names={['leagues', 'answer_type', 'round_id', 'text', 'options', 'correct_option']}
            />
        )
    },
    {
        key: '8b',
        label: 'Corregir respuestas',
        icon: <ListChecks size={16} />,
        children: <Card padding="sm"><QuestionCorrection /></Card>
    },
    {
        key: '9',
        label: 'Novedades',
        icon: <Megaphone size={16} />,
        children: (
            // Una fila por cambio. La versión se repite en todas las líneas que
            // pertenecen a ella: es la etiqueta que las agrupa al pintarlas.
            <AdminPanel
                table="changelog"
                name="Novedad"
                fields={['text', 'date', 'select', 'textarea']}
                names={['version', 'release_date', 'kind', 'text']}
            />
        )
    },
    {
        key: '10',
        label: 'Estadísticas',
        icon: <BarChart3 size={16} />,
        children: <Card padding="sm"><StatsRecalc /></Card>
    },
    {
        key: '11',
        label: 'Pachanguitas',
        icon: <CoinIcon size={13} />,
        children: <CoinsAdmin />
    },
    {
        key: '12',
        label: 'Cartas',
        icon: <Zap size={16} />,
        children: <CardsAdmin />
    },
    {
        key: '13',
        label: 'Economía',
        icon: <TrendingUp size={16} />,
        children: <EconomyAdmin />
    }
];

/**
 * Administrative dashboard for managing application entities.
 *
 * Las pestañas van con Headless UI y no con `Tabs` del kit porque aquí hace falta que una
 * pestaña visitada siga montada: salir de Partidos a dar de alta un equipo no puede tirar
 * la tanda a medio hacer. Cada una se monta la primera vez que se abre.
 */
const Admin = () => {
    const [selected, setSelected] = useState(0);
    const [visited, setVisited] = useState(() => new Set([0]));

    const open = (i) => {
        setSelected(i);
        setVisited(prev => (prev.has(i) ? prev : new Set(prev).add(i)));
    };

    return (
        <div className="px-3 pb-10 pt-3">
            <StickerTitle as="h1" className="mb-5">Panel de Administración</StickerTitle>
            <TabGroup selectedIndex={selected} onChange={open}>
                {/* Son quince: en pantalla ancha ocupan dos filas; en estrecha se desplazan. */}
                <TabList
                    aria-label="Administración"
                    className="mb-4 flex gap-1 overflow-x-auto px-0.5 pb-2 pt-1 lg:flex-wrap lg:overflow-visible"
                >
                    {TABS.map(tab => (
                        <Tab
                            key={tab.key}
                            className="pg-focus inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-btn border-2 border-transparent bg-transparent px-3 text-[13px] font-semibold text-ink-soft transition-colors hover:bg-raised hover:text-ink data-selected:bg-accent data-selected:font-extrabold data-selected:text-on-accent data-selected:shadow-key-accent pointer-coarse:min-h-11 motion-reduce:transition-none"
                        >
                            <span aria-hidden="true" className="inline-flex">{tab.icon}</span>
                            {tab.label}
                        </Tab>
                    ))}
                </TabList>
                <TabPanels>
                    {TABS.map((tab, i) => (
                        <TabPanel key={tab.key} unmount={false} className="pg-focus rounded-[8px]">
                            {visited.has(i) && tab.children}
                        </TabPanel>
                    ))}
                </TabPanels>
            </TabGroup>
        </div>
    );
};

export default Admin;
