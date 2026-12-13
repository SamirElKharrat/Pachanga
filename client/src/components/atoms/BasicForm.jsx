import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Eye, EyeOff, Plus, Save, X } from 'lucide-react';
import dayjs from 'dayjs';
import { Button, DateInput, Divider, Field, Input, Segmented, Select, Switch, TextArea } from '../ui';
import ImagePicker from './admin/ImagePicker';
import TagsInput from './admin/TagsInput';
import { showAlert } from './AlertInfo';
import { API } from '../../services/api';
import { fetchLeagueRounds, defaultRound } from '../../utils/rounds';

// Static options for selects
const FORMAT_OPTIONS  = [{ value: 'BO1', label: 'BO1' }, { value: 'BO3', label: 'BO3' }, { value: 'BO5', label: 'BO5' }];
const STATUS_OPTIONS  = [{ value: 'scheduled', label: 'Programado' }, { value: 'live', label: 'En vivo' }, { value: 'finished', label: 'Finalizado' }];
const TYPE_OPTIONS    = [{ value: 'question', label: 'Pregunta' }, { value: 'score', label: 'Puntuación' }];
// Qué clase de cambio es una línea de las novedades. Se llama `kind` y no `type`
// porque `type` ya está cogido por el de las predicciones, justo aquí arriba.
const KIND_OPTIONS    = [
    { value: 'new', label: 'Nuevo' },
    { value: 'change', label: 'Cambio' },
    { value: 'fix', label: 'Arreglo' },
];
// La piel que lleva la web mientras la liga esté viva. Se marca una vez al crearla.
const THEME_OPTIONS   = [{ value: 'default', label: 'Normal' }, { value: 'worlds', label: 'Worlds — mundial' }];

// Cómo se contesta una pregunta. Va en su propio tipo de campo (`answer_type`) y no
// como `select`: todo `select` llama a handleSelect, que pide los equipos de una liga
// con el valor elegido.
const ANSWER_TYPE_OPTIONS = [{ value: 'choice', label: 'Opciones' }, { value: 'text', label: 'Texto libre' }];

/** Si el formulario está describiendo una pregunta de texto. */
const isTextQuestion = (values) => values.answer_type === 'text';

// Las fases de una jornada. Las mismas, y en el mismo orden, que STAGES en
// server/utils/rounds.js.
const STAGE_OPTIONS = [
    { value: 'regular', label: 'Fase regular' },
    { value: 'playin', label: 'Play-in' },
    { value: 'swiss', label: 'Fase suiza' },
    { value: 'playoffs', label: 'Playoffs' },
    { value: 'quarterfinal', label: 'Cuartos de final' },
    { value: 'semifinal', label: 'Semifinales' },
    { value: 'final', label: 'Final' },
];
const ROUND_STATUS_LABEL = { scheduled: 'programada', live: 'en juego', settled: 'resuelta' };

// Los desplegables que sí dependen de otro dato. Antes cualquier `select` llamaba a
// handleSelect, que pedía los equipos de una liga con el valor elegido: elegir un
// formato o un estado pedía /leagues/getTeams/BO3 y podía saltar un aviso de error.
const DEPENDENT_SELECTS = ['leagues', 'match_id'];

// Result options per match format
const RESULT_OPTIONS = {
    BO1: [{ value: '1-0', label: '1-0' }],
    BO3: [{ value: '2-0', label: '2-0' }, { value: '2-1', label: '2-1' }],
    BO5: [{ value: '3-0', label: '3-0' }, { value: '3-1', label: '3-1' }, { value: '3-2', label: '3-2' }],
};

/**
 * Helper to parse dates that might come formatted as "DD-MM-YYYY HH:mm"
 * back into ISO format for dayjs to read safely.
 */
const parseFriendlyDate = (dateStr) => {
    if (!dateStr) return null;
    const regex = /^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2})$/;
    const match = dateStr.match(regex);
    if (match) {
        const [, day, month, year, hour, minute] = match;
        return `${year}-${month}-${day}T${hour}:${minute}:00`;
    }
    return dateStr;
};

/** Formato de la API para las fechas con hora local (sin zona). */
const LOCAL_DATE_FIELDS = ['date', 'start_date', 'end_date'];
/** Formato de <input type="datetime-local">. */
const INPUT_DATE = 'YYYY-MM-DDTHH:mm';

/** Vacío para un campo obligatorio: sin valor, texto vacío o lista vacía (false y 0 valen). */
const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

const labelOf = (name) => name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

/**
 * Las opciones, con el valor actual delante si no está entre ellas. Al editar, un usuario
 * trae el NOMBRE de su rol y no su id, y un ganador llega antes que sus equipos: sin esto
 * el desplegable parecería vacío.
 */
const withCurrent = (options, value) => (isEmpty(value) || options.some(o => o.value === value)
    ? options
    : [{ value, label: String(value) }, ...options]);

/** Contraseña con el botón de verla. */
const PasswordInput = (props) => {
    const [shown, setShown] = useState(false);
    const Icon = shown ? EyeOff : Eye;
    return (
        <Input
            type={shown ? 'text' : 'password'}
            autoComplete="new-password"
            suffix={(
                <button
                    type="button"
                    aria-label={shown ? 'Ocultar contraseña' : 'Ver contraseña'}
                    onClick={() => setShown(v => !v)}
                    className="pg-focus grid size-8 place-items-center rounded-[8px] border-0 bg-transparent p-0 text-ink-soft hover:text-ink pointer-coarse:size-11"
                >
                    <Icon size={16} aria-hidden="true" />
                </button>
            )}
            {...props}
        />
    );
};

/** Un Select que se puede dejar en blanco. Al vaciarlo entrega undefined. */
const ClearableSelect = ({ clearable, label, value, onChange, ...rest }) => (
    <div className="flex items-center gap-1.5">
        <Select value={value} onChange={onChange} className="min-w-0 flex-1" {...rest} />
        {clearable && !isEmpty(value) && (
            <Button variant="ghost" icon={<X size={16} />} aria-label={`Vaciar ${label}`} onClick={() => onChange(undefined)} />
        )}
    </div>
);

/**
 * A dynamic form for admin CRUD operations.
 *
 * @param {Object} props
 * @param {Array<string>} [props.optional] - Campos que pueden ir vacíos al crear. El
 *   resto es obligatorio, como siempre.
 */
const BasicForm = ({ fields, names, record, onCancel, onSuccess, table, maxTagCount, selectData, onCollect, optional = [] }) => {
    // Al crear, una pregunta es de opciones mientras no se diga otra cosa.
    const [values, setValues]               = useState(() => (
        !record && fields.includes('answer_type') ? { [names[fields.indexOf('answer_type')]]: 'choice' } : {}
    ));
    const [errors, setErrors]               = useState({});
    // Lo último escrito, para leerlo después de una espera (handleSelect) o justo tras
    // salir de un campo, sin depender de que React haya vuelto a pintar.
    const valuesRef                         = useRef(values);
    const [relationData, setRelationData]   = useState([]);
    const [loading, setLoading]             = useState(false);
    const [selectedFormat, setSelectedFormat] = useState(null); // for result_select
    // Las jornadas de la liga elegida, para el campo `round_select`.
    const [rounds, setRounds]               = useState([]);
    const hasRoundField = fields.includes('round_select');

    /** Cambia campos desde el código: se guarda el valor y se olvida su error. */
    const patch = useCallback((changes) => {
        valuesRef.current = { ...valuesRef.current, ...changes };
        setValues(valuesRef.current);
        setErrors(prev => Object.fromEntries(Object.entries(prev).filter(([k]) => !(k in changes))));
    }, []);

    /** El error de un campo con ese valor, o undefined. Solo hay obligatorios al crear. */
    const errorOf = (field, name, value) => {
        // La respuesta correcta nunca es obligatoria: se marca días después.
        if (record || optional.includes(name) || field === 'option_select') return undefined;
        return isEmpty(value) ? `${labelOf(name)} es obligatorio` : undefined;
    };

    /** Cambia un campo a mano: además, se comprueba en el momento. */
    const change = (field, name, value) => {
        patch({ [name]: value });
        const error = errorOf(field, name, value);
        if (error) setErrors(prev => ({ ...prev, [name]: error }));
    };

    /** Una pregunta de texto no tiene opciones ni «la correcta»: esos campos desaparecen. */
    const isShown = (field, current) => !(
        (field === 'taglist' || field === 'option_select') && isTextQuestion(current)
    );

    // ── Handle dynamic dependent selects ─────────────────────────────────────
    const handleSelect = useCallback(async (option) => {
        const url = option.name === 'match_id' ? '/matches/getTeams' : '/leagues/getTeams';
        try {
            // Las jornadas, si el formulario las pide. Al crear se deja elegida la
            // actual; al editar se respeta la que ya tiene.
            if (option.name === 'leagues' && hasRoundField) {
                const list = await fetchLeagueRounds(option.value);
                setRounds(list);
                const elegida = valuesRef.current.round_id;
                if (!record && !list.some(r => r.roundId === elegida)) {
                    const actual = defaultRound(list);
                    patch({ round_id: actual ? actual.roundId : undefined });
                }
            }

            const response = await API.get(`${url}/${option.value}`);
            setRelationData(response.Teams || []);

            if (option.name === 'match_id') {
                const matchRes = await API.get(`/matches/get/${option.value}`);
                const fmt = matchRes[0]?.format || matchRes?.format || 'BO1';
                setSelectedFormat(fmt);
                // Clear result field when match changes
                patch({ result: undefined });
            }
        } catch {
            showAlert('error', 'Error al cargar datos relacionados');
        }
    }, [patch, hasRoundField, record]);

    // ── Pre-fill form when editing / default values ────────────────────────────
    useEffect(() => {
        if (record) {
            const source = record[0];
            const initial = {};
            names.forEach((name, i) => {
                if (!(name in source)) return;
                let value = source[name];
                if (name.includes('date')) {
                    const parsed = parseFriendlyDate(value);
                    value = parsed ? dayjs(parsed).format(INPUT_DATE) : null;
                } else if (fields[i] === 'file' && typeof value === 'string' && value) {
                    // La imagen que ya hay, con la misma forma que una recién elegida.
                    value = [{ uid: '-1', name: value.substring(value.lastIndexOf('/') + 1) || 'logo', url: value }];
                }
                initial[name] = value;
            });
            patch(initial);
            if ((table === 'matches' || hasRoundField) && source.league_id) {
                handleSelect({ value: source.league_id, name: 'leagues' });
            }
        } else {
            if ((table === 'matches' || hasRoundField) && selectData?.length > 0) {
                const leagueData = selectData.find(d => d.name === 'leagues');
                if (leagueData && leagueData.data?.length > 0) {
                    const newestLeagueId = leagueData.data[0].value;
                    patch({ leagues: newestLeagueId });
                    handleSelect({ value: newestLeagueId, name: 'leagues' });
                }
            }
        }
    }, [record, patch, names, fields, selectData, table, handleSelect, hasRoundField]);

    // ── Submit ────────────────────────────────────────────────────────────────
    const onFinish = async (e) => {
        e.preventDefault();

        const current = valuesRef.current;
        const shown = fields.map((field, i) => ({ field, name: names[i] })).filter(f => isShown(f.field, current));
        const found = Object.fromEntries(shown
            .map(({ field, name }) => [name, errorOf(field, name, current[name])])
            .filter(([, error]) => error));
        setErrors(found);
        if (Object.keys(found).length > 0) return;

        // Solo viaja lo que se ve en el formulario.
        const values = Object.fromEntries(shown.map(({ name }) => [name, current[name]]));

        setLoading(true);
        try {
            const endpoint = record
                ? `/${table}/update/${record[0].id}`
                : (table === 'users' ? `/${table}/register` : `/${table}/set`);

            // File upload
            if (values.logo_url?.length > 0) {
                if (record && values.logo_url[0].url === record[0].logo_url) {
                    values.logo_url = record[0].logo_url;
                } else {
                    const formData = new FormData();
                    formData.append('file', values.logo_url[0].originFileObj);
                    const response = await API.post('/upload/', formData);
                    values.logo_url = response.url;
                }
            }

            // Date formatting
            // Las de partidos y ligas van en hora local, sin zona; cualquier otra
            // (release_date, en las novedades) viaja en UTC.
            fields.forEach((f, i) => {
                const name = names[i];
                if (f !== 'date' || !values[name]) return;
                values[name] = LOCAL_DATE_FIELDS.includes(name)
                    ? dayjs(values[name]).format('YYYY-MM-DDTHH:mm:ss')
                    : dayjs(values[name]).toISOString();
            });

            // leagues → league_id
            if (values.leagues) { values.league_id = values.leagues; delete values.leagues; }

            // roles → role (backend reads req.body.role)
            if (values.roles) { values.role = values.roles; delete values.roles; }

            // Un `option_select` que se vacía a propósito tiene que llegar como null
            // y no perderse en el filtro de undefined de abajo: vaciar la respuesta
            // correcta de una pregunta es lo que la descorrige y devuelve sus puntos.
            // Al borrarlo se queda en undefined, y undefined ahí significaría
            // «no lo toques».
            fields.forEach((f, i) => {
                if (f === 'option_select' && values[names[i]] === undefined) {
                    values[names[i]] = null;
                }
            });

            // Predictions need current user
            if (table === 'predictions') {
                const user = await API.getUserByToken();
                values.user_id = user.id;
            }

            // Modo masivo: en vez de enviar, se entrega arriba y el formulario se
            // queda como está. Que NO se vacíe es deliberado: metiendo los cinco
            // partidos de una jornada, la liga y el formato se repiten y lo único que
            // cambia son los equipos y la hora.
            if (onCollect) {
                onCollect(values);

                // Los campos de fichero SÍ se vacían. Un logo no se repite entre dos
                // registros, y dejarlo puesto haría que el siguiente subiera otra vez
                // la misma imagen y acabara con una copia suya. El resto se queda.
                fields.forEach((f, i) => {
                    if (f === 'file') patch({ [names[i]]: undefined });
                });

                showAlert('success', 'Añadido a la lista');
                return;
            }

            if (record) {
                const updatedValues = Object.fromEntries(
                    Object.entries(values).filter(([, v]) => v !== undefined)
                );
                await API.put(endpoint, updatedValues);
                showAlert('success', 'Actualizado correctamente');
            } else {
                await API.post(endpoint, values);
                showAlert('success', 'Creado correctamente');
            }

            onSuccess?.();
            onCancel?.();
        } catch (error) {
            console.error('Form submission error:', error);
            showAlert('error', 'Hubo un problema al procesar la solicitud');
        } finally {
            setLoading(false);
        }
    };

    // ── Dynamic field renderer ────────────────────────────────────────────────
    const renderFormItem = (field, index) => {
        const name  = names[index];
        if (!isShown(field, values)) return null;

        const label = labelOf(name);
        const value = values[name];
        const error = errors[name];
        const set = (v) => change(field, name, v);
        // Al borrar lo escrito en un buscador, el kit avisa con null: aquí no se puede
        // dejar vacío, así que se ignora y vuelve el valor que había.
        const pick = (v) => { if (v !== null && v !== undefined) set(v); };
        // OJO: `key` NO va aquí. React lo trata aparte del resto de props y avisa por
        // consola en cuanto se le cuela dentro de un spread; cada `return` lo pone
        // explícito.
        const fieldProps = {
            label,
            error,
            required: !record && !optional.includes(name),
            className: 'max-w-[400px]',
        };

        switch (field) {
            case 'text':
            case 'number':
                // El número viaja como texto, tal cual se escribe.
                return (
                    <Field key={name} {...fieldProps}>
                        <Input
                            type={field}
                            invalid={!!error}
                            value={value ?? ''}
                            onChange={e => set(e.target.value)}
                            placeholder={`Ingresar ${label.toLowerCase()}`}
                        />
                    </Field>
                );

            case 'password':
                return (
                    <Field key={name} {...fieldProps}>
                        <PasswordInput invalid={!!error} value={value ?? ''} onChange={e => set(e.target.value)} placeholder="Ingresar nueva contraseña" />
                    </Field>
                );

            case 'boolean':
                return (
                    <Field key={name} {...fieldProps}>
                        <Switch checked={!!value} onChange={set} />
                    </Field>
                );

            case 'date':
                return (
                    <Field key={name} {...fieldProps}>
                        <DateInput
                            type="datetime-local"
                            max="9999-12-31T23:59"
                            invalid={!!error}
                            aria-invalid={!!error || undefined}
                            value={value || ''}
                            onChange={v => set(v || null)}
                        />
                    </Field>
                );

            case 'textarea':
                return (
                    <Field key={name} {...fieldProps}>
                        <TextArea rows={4} invalid={!!error} value={value ?? ''} onChange={e => set(e.target.value)} placeholder={`Ingresar ${label.toLowerCase()}`} />
                    </Field>
                );

            case 'file':
                return (
                    <Field key={name} {...fieldProps}>
                        <ImagePicker
                            label={label}
                            file={value?.[0]}
                            onPick={f => set(f ? [{ uid: f.name, name: f.name, originFileObj: f }] : [])}
                        />
                    </Field>
                );

            case 'select': {
                let options = [];
                if (name === 'format')   options = FORMAT_OPTIONS;
                else if (name === 'status') options = STATUS_OPTIONS;
                else if (name === 'type')   options = TYPE_OPTIONS;
                else if (name === 'kind')   options = KIND_OPTIONS;
                else if (name === 'theme')  options = THEME_OPTIONS;
                else if (name === 'stage')  options = STAGE_OPTIONS;
                else if (name === 'winner') options = relationData.map(t => ({ value: t.id ?? t.value, label: t.name ?? t.label }));
                else {
                    const relName = name === 'match_id' ? 'matches' : (name === 'leagues' ? 'leagues' : name);
                    const matchData = selectData.find(d => d.name === relName);
                    if (matchData) options = matchData.data;
                }

                return (
                    <Field key={name} {...fieldProps}>
                        <Select
                            searchable
                            aria-invalid={!!error || undefined}
                            className={error && 'border-danger'}
                            placeholder={`Seleccionar ${label.toLowerCase()}`}
                            value={value}
                            onChange={(v) => {
                                if (v === null || v === undefined) return;
                                set(v);
                                if (DEPENDENT_SELECTS.includes(name)) handleSelect({ value: v, name });
                            }}
                            options={withCurrent(options, value)}
                        />
                    </Field>
                );
            }

            case 'multiselect': {
                const options = name === 'teams' && relationData.length > 0
                    ? relationData.map(t => ({ value: t.id ?? t.value, label: t.name ?? t.label }))
                    : (selectData.find(d => d.name === name)?.data || []);
                const chosen = Array.isArray(value) ? value : [];
                // Con tope (los dos equipos de un partido), al llenarse solo se puede quitar.
                const full = maxTagCount > 0 && chosen.length >= maxTagCount;
                return (
                    <Field key={name} {...fieldProps}>
                        <Select
                            multiple
                            aria-invalid={!!error || undefined}
                            placeholder={`Seleccionar ${label.toLowerCase()}`}
                            value={chosen}
                            onChange={set}
                            options={[
                                // Los elegidos que ya no salen (se cambió de liga) siguen a la
                                // vista para poder quitarlos.
                                ...chosen.filter(v => !options.some(o => o.value === v)).map(v => ({ value: v, label: String(v) })),
                                ...options,
                            ].map(o => ({ ...o, disabled: full && !chosen.includes(o.value) }))}
                        />
                    </Field>
                );
            }

            // ── Lista de textos libre: las opciones de una pregunta ───────────
            // Las opciones se inventan al escribir la pregunta, así que no salen de
            // ninguna lista. El valor es un array de textos y va tal cual al JSONB.
            //
            // Una pregunta de texto no tiene opciones: el campo desaparece (isShown).
            case 'taglist':
                return (
                    <Field key={name} {...fieldProps} help="Escribe cada opción y pulsa Enter">
                        <TagsInput value={value} onChange={set} invalid={!!error} placeholder="Sí, No, G2…" />
                    </Field>
                );

            // ── Cómo se contesta una pregunta ─────────────────────────────────
            // Por defecto, opciones: es lo que eran todas hasta ahora.
            case 'answer_type':
                return (
                    <Field key={name} {...fieldProps} label="Tipo de respuesta" help="Las de texto se corrigen en la pestaña «Corregir respuestas»">
                        <Segmented className="self-start" aria-label="Tipo de respuesta" value={value} onChange={set} options={ANSWER_TYPE_OPTIONS} />
                    </Field>
                );

            // ── Elegir entre las opciones de este mismo formulario ────────────
            // Nunca es obligatorio: la pregunta se crea sin corregir y se corrige
            // días después.
            case 'option_select': {
                const opts = values.options || [];
                return (
                    <Field
                        key={name}
                        {...fieldProps}
                        required={false}
                        help={opts.length ? 'Se deja en blanco hasta que acabe la jornada' : 'Escribe antes las opciones'}
                    >
                        <ClearableSelect
                            clearable
                            label={label}
                            placeholder="Sin corregir"
                            disabled={opts.length === 0}
                            value={value}
                            onChange={set}
                            options={withCurrent(opts.map(o => ({ value: o, label: o })), value)}
                        />
                    </Field>
                );
            }

            // ── La jornada de un partido o de una pregunta ────────────────────
            // Sale de la liga elegida arriba. Va por id de jornada (round_id), no
            // por número: el servidor deduce de ella el número que usan las
            // estadísticas.
            case 'round_select':
                return (
                    <Field
                        key={name}
                        {...fieldProps}
                        label="Jornada"
                        help={rounds.length
                            ? 'Por defecto, la jornada actual de la liga'
                            : 'Elige antes la liga. Si aún no tiene jornadas, créalas en la pestaña Jornadas'}
                    >
                        <ClearableSelect
                            clearable={optional.includes(name) && rounds.length > 0}
                            label="Jornada"
                            aria-invalid={!!error || undefined}
                            placeholder="Seleccionar jornada"
                            disabled={rounds.length === 0}
                            value={value}
                            onChange={set}
                            options={withCurrent(rounds.map(r => ({
                                value: r.roundId,
                                label: `${r.stageLabel} · ${r.name} (${ROUND_STATUS_LABEL[r.status] || r.status})`,
                            })), value)}
                        />
                    </Field>
                );

            // ── NEW: Smart result select based on match format ────────────────
            case 'result_select': {
                const resultOptions = RESULT_OPTIONS[selectedFormat] || [];
                return (
                    <Field
                        key={name}
                        {...fieldProps}
                        help={!selectedFormat ? 'Selecciona un partido primero para ver las opciones' : undefined}
                    >
                        <Select
                            aria-invalid={!!error || undefined}
                            placeholder={selectedFormat ? `Resultado (${selectedFormat})` : 'Selecciona un partido primero'}
                            value={value}
                            onChange={pick}
                            options={withCurrent(resultOptions, value)}
                            disabled={!selectedFormat || resultOptions.length === 0}
                        />
                    </Field>
                );
            }

            default:
                return null;
        }
    };

    return (
        <form onSubmit={onFinish} noValidate className="flex flex-col gap-4">
            {fields.map((field, index) => renderFormItem(field, index))}

            <Divider className="my-1" />

            <div className="flex flex-wrap justify-end gap-3">
                <Button onClick={onCancel} icon={<X size={16} />}>Cancelar</Button>
                <Button variant="primary" type="submit" loading={loading} icon={onCollect ? <Plus size={16} /> : <Save size={16} />}>
                    {onCollect ? 'Añadir a la lista' : (record ? 'Actualizar' : 'Guardar')}
                </Button>
            </div>
        </form>
    );
};

export default BasicForm;
