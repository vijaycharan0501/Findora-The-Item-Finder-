import { useEffect, useId, useState, type ChangeEvent, type DragEvent } from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import { validateImageFile } from '../../services/item.service';

interface ImageUploadProps {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}

export function ImageUpload({ file, onChange, disabled = false }: ImageUploadProps) {
  const inputId = useId();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const handleSelectedFile = (selected: File | undefined) => {
    if (!selected) return;

    const validationError = validateImageFile(selected);
    if (validationError) {
      setLocalError(validationError);
      onChange(null);
      return;
    }

    setLocalError(null);
    onChange(selected);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleSelectedFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    handleSelectedFile(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-slate-300">
        Item Photo <span className="text-slate-500">(optional, up to 5 MB)</span>
      </label>

      {previewUrl && file ? (
        <div className="relative overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">
          <img
            src={previewUrl}
            alt="Selected item preview"
            className="h-56 w-full object-contain bg-slate-950 p-2"
          />
          <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900/90 px-4 py-2.5 text-xs">
            <span className="truncate text-slate-300">
              {file.name} ({(file.size / 1024).toFixed(0)} KB)
            </span>
            <div className="flex items-center gap-2">
              <label
                htmlFor={inputId}
                className="cursor-pointer rounded-lg border border-slate-700 px-2.5 py-1 font-medium text-slate-200 transition hover:bg-slate-800"
              >
                Change
              </label>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setLocalError(null);
                  onChange(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-7 text-center transition ${
            isDragging
              ? 'border-indigo-400 bg-indigo-500/10'
              : 'border-slate-700 bg-slate-950/60 hover:border-indigo-500/60 hover:bg-slate-900/60'
          } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
        >
          {isDragging ? (
            <ImagePlus className="h-8 w-8 text-indigo-300" />
          ) : (
            <Camera className="h-8 w-8 text-indigo-400" />
          )}
          <p className="mt-2 text-sm font-medium text-slate-200">
            Click to upload or drag &amp; drop a photo
          </p>
          <p className="mt-1 text-xs text-slate-500">
            JPEG, PNG, WebP, or GIF (max 5 MB). Stored safely in Supabase Storage.
          </p>
        </label>
      )}

      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleInputChange}
        disabled={disabled}
        className="sr-only"
      />

      {localError && (
        <p className="text-xs text-rose-400" role="alert">
          {localError}
        </p>
      )}
    </div>
  );
}
