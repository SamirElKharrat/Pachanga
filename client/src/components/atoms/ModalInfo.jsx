import React from 'react';
import { Button, Modal } from '../ui';

/**
 * A reusable modal component for displaying information or prompts.
 *
 * @param {Object} props - Component props.
 * @param {string} props.title - The modal title.
 * @param {React.ReactNode} props.description - The modal content.
 * @param {boolean} props.open - Whether the modal is visible.
 * @param {Function} props.onSuccess - Callback on OK button click.
 * @param {Function} props.onClose - Callback on Cancel/Close.
 * @param {string} [props.okText] - Label for the OK button.
 * @param {string} [props.cancelText] - Label for the Cancel button.
 * @param {boolean} [props.confirmLoading] - Mientras dura la acción del OK: lo deja
 *   girando y no se puede volver a pulsar. Lo necesita todo OK que haga una petición.
 * @returns {React.ReactElement} The rendered Modal component.
 */
const ModalInfo = ({ title, description, open, onSuccess, onClose, okText = 'Aceptar', cancelText = 'Cancelar', confirmLoading = false }) => {
    return (
        <Modal
            title={title}
            open={open}
            onClose={onClose}
            width={800}
            footer={(
                <>
                    <Button variant="secondary" onClick={onClose}>{cancelText}</Button>
                    <Button variant="primary" loading={confirmLoading} onClick={() => onSuccess(true)}>{okText}</Button>
                </>
            )}
        >
            {/* Solo con el modal abierto, como hacía `destroyOnClose`. */}
            {open && <div className="py-2 text-ink">{description}</div>}
        </Modal>
    );
};

export default ModalInfo;
