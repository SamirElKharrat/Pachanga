import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { API } from '../../services/api';
import { showAlert } from './AlertInfo';
import { safeNext } from '../../utils/loginRedirect';
import BrandMark from './BrandMark';
import { Button, Checkbox, Field, Input } from '../ui';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Los errores de cada campo; vacío si todo está bien. */
const validate = ({ username, email, password }, isRegister) => {
    const errors = {};
    if (!username) errors.username = 'Ingresa tu nombre de usuario';
    if (isRegister) {
        if (!email) errors.email = 'Ingresa tu correo';
        else if (!EMAIL.test(email)) errors.email = 'Ingresa un correo válido';
    }
    if (!password) errors.password = 'Ingresa tu contraseña';
    return errors;
};

/**
 * Authentication form component for Login and Registration.
 * Handles user input, validation, and API communication.
 *
 * @param {Object} props - Component props.
 * @param {'login'|'register'} props.method - The authentication mode.
 * @returns {React.ReactElement} The AuthForm component.
 */
const AuthForm = ({ method }) => {
    const [values, setValues] = useState({ username: '', email: '', password: '', keepSession: false });
    const [errors, setErrors] = useState({});
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const nav = useNavigate();
    // A dónde volver tras entrar: la ruta que pediste sin sesión (ver SessionGate).
    const [searchParams] = useSearchParams();

    const isRegister = method === 'register';

    /** Cambia un campo. Si estaba marcado con error, se vuelve a comprobar al escribir. */
    const setField = (name, value) => {
        const next = { ...values, [name]: value };
        setValues(next);
        if (errors[name]) setErrors({ ...errors, [name]: validate(next, isRegister)[name] });
    };

    /**
     * Handles form submission.
     * @param {React.FormEvent} event
     */
    const onSubmit = async (event) => {
        event.preventDefault();
        if (loading) return;

        const found = validate(values, isRegister);
        setErrors(found);
        const firstInvalid = ['username', 'email', 'password'].find(name => found[name]);
        if (firstInvalid) {
            event.currentTarget.elements[firstInvalid]?.focus();
            return;
        }

        const endpoint = isRegister ? 'users/register' : 'users/login';
        const payload = {
            // Capitalize username
            username: values.username.charAt(0).toUpperCase() + values.username.slice(1),
            password: values.password,
            ...(isRegister ? { email: values.email } : { keepSession: values.keepSession }),
        };

        try {
            setLoading(true);
            const data = await API.post(`/${endpoint}`, payload);

            if (data.error) {
                showAlert('error', data.error);
                return;
            }

            if (isRegister) {
                showAlert('success', '¡Registro completado! Ahora puedes iniciar sesión.');
                nav('/login');
            } else {
                showAlert('success', 'Sesión iniciada con éxito.');
                nav(safeNext(searchParams.get('next')), { replace: true });
            }
        } catch (error) {
            console.error("Auth error:", error);
            showAlert('error', isRegister ? 'Error al crear la cuenta' : 'Error al iniciar sesión. Revisa tus credenciales.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="relative isolate flex min-h-screen flex-col items-center justify-center overflow-hidden bg-canvas px-5 py-10 text-ink">
            {/* Círculos planos de fondo, como en la portada. */}
            <span aria-hidden="true" className="absolute -left-24 -top-24 -z-10 size-72 rounded-full bg-primary/20" />
            <span aria-hidden="true" className="absolute -bottom-32 -right-20 -z-10 size-80 rounded-full bg-accent/20" />

            <BrandMark className="mb-8" logoWidth={180} crestSize={96} wordmark onClick={() => nav('/')} />

            {/* Sin sesión, `/` es la portada: para quien llega aquí sin saber qué es esto. */}
            {!isRegister && (
                <Button variant="ghost" icon={<ArrowLeft size={16} />} onClick={() => nav('/')} className="mb-4 text-primary-ink">
                    Qué es la Pachanga
                </Button>
            )}

            <div className="pg-card w-full max-w-[420px] p-6 shadow-hard-lg">
                <div className="mb-6 text-center">
                    <h1 className="pg-title text-3xl">{isRegister ? 'Crear Cuenta' : 'Bienvenido'}</h1>
                    <p className="m-0 mt-1.5 text-ink-soft">
                        {isRegister ? 'Únete a la mejor comunidad de Esports' : 'Ingresa para gestionar tus predicciones'}
                    </p>
                </div>

                <form name="auth" noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
                    <Field label="Nombre de Usuario" required error={errors.username}>
                        <Input
                            name="username"
                            autoComplete="username"
                            required
                            value={values.username}
                            onChange={e => setField('username', e.target.value)}
                            invalid={!!errors.username}
                            prefix={<User size={16} />}
                            placeholder="Ej: Faker123"
                            className="min-h-12 text-base"
                        />
                    </Field>

                    {isRegister && (
                        <Field label="Correo Electrónico" required error={errors.email}>
                            <Input
                                name="email"
                                type="email"
                                autoComplete="email"
                                required
                                value={values.email}
                                onChange={e => setField('email', e.target.value)}
                                invalid={!!errors.email}
                                prefix={<Mail size={16} />}
                                placeholder="tu@email.com"
                                className="min-h-12 text-base"
                            />
                        </Field>
                    )}

                    <Field label="Contraseña" required error={errors.password}>
                        <Input
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete={isRegister ? 'new-password' : 'current-password'}
                            required
                            value={values.password}
                            onChange={e => setField('password', e.target.value)}
                            invalid={!!errors.password}
                            prefix={<Lock size={16} />}
                            placeholder="••••••••"
                            className="min-h-12 pr-0 text-base"
                            suffix={(
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(v => !v)}
                                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                    className="pg-focus grid size-11 cursor-pointer place-items-center rounded-[10px] border-0 bg-transparent text-ink-soft hover:text-ink"
                                >
                                    {showPassword ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
                                </button>
                            )}
                        />
                    </Field>

                    {!isRegister && (
                        <Checkbox className="min-h-11 self-start" checked={values.keepSession} onChange={v => setField('keepSession', v)}>
                            Mantener sesión iniciada
                        </Checkbox>
                    )}

                    <Button type="submit" variant="primary" size="lg" block loading={loading} icon={<ArrowRight size={18} />}>
                        {isRegister ? 'Registrarse' : 'Entrar'}
                    </Button>
                </form>

                <div className="mt-5 text-center">
                    {isRegister ? (
                        <Button variant="ghost" onClick={() => nav('/login')} className="text-primary-ink">
                            Volver al Inicio de Sesión
                        </Button>
                    ) : (
                        <p className="m-0 text-sm italic text-ink-soft">
                            Los registros están cerrados actualmente. contacta con un administrador.
                        </p>
                    )}
                </div>
            </div>
        </main>
    );
};

export default AuthForm;
