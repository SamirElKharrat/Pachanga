import { toast } from '../ui';

/** Los tipos de siempre a los del kit. */
const TONE = { success: 'success', error: 'error', info: 'info', warning: 'warning' };

/**
 * Utility function to show global alerts.
 *
 * Ahora es un aviso del kit (`toast` de components/ui): se puede llamar desde
 * cualquier sitio, también fuera de React (hooks, utils).
 *
 * @param {'success'|'error'|'info'|'warning'} type - The type of alert to show.
 * @param {string} content - The message content.
 * @example
 * showAlert('success', 'Operation completed!');
 */
export const showAlert = (type, content) => {
    const fn = toast[TONE[type]] || toast.info;
    fn(content);
};

/**
 * Antes capturaba la API de mensajes. El kit ya no la necesita
 * (ToastProvider está montado en main.jsx), así que solo deja pasar a sus hijos.
 * Se conserva para no tocar a quien lo envuelve.
 *
 * @param {Object} props - Component props.
 * @param {React.ReactNode} props.children - Child components.
 * @returns {React.ReactNode} Los hijos, tal cual.
 */
const AlertProvider = ({ children }) => children;

export default AlertProvider;
