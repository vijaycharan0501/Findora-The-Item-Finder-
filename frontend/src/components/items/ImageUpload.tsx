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
      <label className="block text-xs font-medium text-[#111827]">
        Item Photo <span className="text-[#64748B]">(optional, up to 5 MB)</span>
      </label>

      {previewUrl && file ? (
        <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-slate-50">
          <img
            src={previewUrl}
            alt="Selected item preview"
            className="h-56 w-full bg-slate-100 object-contain p-2"
          />
          <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-white px-4 py-2.5 text-xs">
            <span className="truncate text-[#111827]">
              {file.name} ({(file.size / 1024).toFixed(0)} KB)
            </span>
            <div className="flex items-center gap-2">
              <label
                htmlFor={inputId}
                className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 font-medium text-[#111827] transition hover:bg-slate-50"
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
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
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
              ? 'border-[#4F46E5] bg-indigo-50'
              : 'border-[#E2E8F0] bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/30'
          } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
        >
          {isDragging ? (
            <ImagePlus className="h-8 w-8 text-[#4F46E5]" />
          ) : (
            <Camera className="h-8 w-8 text-[#4F46E5]" />
          )}
          <p className="mt-2 text-sm font-medium text-[#111827]">
            Click to upload or drag &amp; drop a photo
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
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
        <p className="text-xs text-rose-600" role="alert">
          {localError}
        </p>
      )}
    </div>
  );
}
