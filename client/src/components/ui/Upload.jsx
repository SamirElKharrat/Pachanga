import React, { useId, useRef, useState } from 'react';
import { Upload as UploadIcon } from 'lucide-react';
import Button from './Button';
import { cx } from './cx';

/**
 * Upload — elegir archivos con un <input type="file"> nativo (botón o zona de soltar).
 * No sube nada: entrega los File y la subida la hace quien llama.
 *
 * <Upload accept="image/*" onFiles={([f]) => subir(f)}>Cambiar foto</Upload>
 * <Upload dropzone multiple accept=".csv" onFiles={setArchivos} hint="CSV, máx. 2 MB" />
 *
 * @param {(files: File[]) => void} onFiles
 * @param {string} [accept]
 * @param {boolean} [multiple]
 * @param {boolean} [dropzone]     zona grande donde soltar archivos
 * @param {boolean} [disabled] @param {boolean} [loading]
 * @param {React.ReactNode} [children='Subir archivo']   texto del botón
 * @param {React.ReactNode} [hint]  texto de ayuda bajo la zona
 * @param {'primary'|'secondary'|'ghost'} [variant='secondary']
 */
export default function Upload({
    onFiles, accept, multiple = false, dropzone = false, disabled = false, loading = false,
    variant = 'secondary', hint, className, children = 'Subir archivo',
}) {
    const input = useRef(null);
    const id = useId();
    const [over, setOver] = useState(false);
    const emit = (list) => {
        const files = Array.from(list || []);
        if (files.length) onFiles?.(multiple ? files : files.slice(0, 1));
    };
    const hidden = (
        <input
            ref={input}
            id={id}
            type="file"
            accept={accept}
            multiple={multiple}
            disabled={disabled}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => { emit(e.target.files); e.target.value = ''; }}
        />
    );
    if (!dropzone) {
        return (
            <span className={className}>
                {hidden}
                <Button variant={variant} icon={<UploadIcon size={16} />} loading={loading} disabled={disabled} onClick={() => input.current?.click()}>
                    {children}
                </Button>
            </span>
        );
    }
    return (
        <div className={className}>
            {hidden}
            <button
                type="button"
                disabled={disabled}
                onClick={() => input.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); if (!disabled) emit(e.dataTransfer.files); }}
                className={cx(
                    'pg-focus flex w-full flex-col items-center gap-2 rounded-[14px] border-2 border-dashed bg-field px-4 py-8 text-sm text-ink-soft transition-colors',
                    over ? 'border-primary text-ink' : 'border-line hover:border-edge',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                )}
            >
                <UploadIcon size={28} aria-hidden="true" />
                <span className="font-bold text-ink">{children}</span>
                {hint && <span className="text-xs">{hint}</span>}
            </button>
        </div>
    );
}
