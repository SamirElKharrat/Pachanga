import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Upload } from '../../ui';

/**
 * Una imagen del formulario: la que ya hay (por su URL) o un fichero recién elegido. No
 * sube nada; eso lo hace el formulario al guardar.
 *
 * @param {Object} props
 * @param {{name?: string, url?: string, originFileObj?: File}} [props.file]
 * @param {(f: File|null) => void} props.onPick - null al quitarla.
 * @param {string} props.label - Para el texto alternativo y los botones.
 */
export default function ImagePicker({ file, onPick, label }) {
    const picked = file?.originFileObj;
    const [preview, setPreview] = useState(null);

    useEffect(() => {
        if (!picked) { setPreview(null); return undefined; }
        const url = URL.createObjectURL(picked);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [picked]);

    if (!file) return <Upload accept="image/*" onFiles={([f]) => onPick(f)}>Subir</Upload>;

    const src = preview || file.url;
    return (
        <div className="flex items-center gap-3 rounded-field border-2 border-line bg-field p-2">
            <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-raised">
                {src && <img src={src} alt={label} className="size-full object-contain" />}
            </span>
            <span className="min-w-0 flex-1 truncate text-xs text-ink-soft" title={file.name}>{file.name}</span>
            <button
                type="button"
                aria-label={`Quitar ${label}`}
                onClick={() => onPick(null)}
                className="pg-focus grid size-9 shrink-0 place-items-center rounded-[10px] border-0 bg-transparent text-danger hover:bg-raised pointer-coarse:size-11"
            >
                <X size={16} aria-hidden="true" />
            </button>
        </div>
    );
}
