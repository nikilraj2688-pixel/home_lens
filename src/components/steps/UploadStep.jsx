import React, { useRef, useState } from 'react';
import { UploadCloud, X, ShieldAlert, Loader2 } from 'lucide-react';
import { MAX_PHOTOS, PHOTO_LABELS } from '../../constants/reportSchema';
import { compressImageToDataUrl } from '../../utils/imageUtils';

export default function UploadStep({
  photos,
  onAddPhotos,
  onRemovePhoto,
  onUpdateLabel,
  privacyAccepted,
  onTogglePrivacy,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  const remaining = MAX_PHOTOS - photos.length;

  const processFiles = async (fileList) => {
    setUploadError('');
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const files = Array.from(fileList).filter((f) => validTypes.includes(f.type));

    if (files.length === 0) {
      setUploadError('Please choose JPG, PNG, or WebP images.');
      return;
    }

    if (remaining <= 0) {
      setUploadError(`You've reached the ${MAX_PHOTOS} photo limit.`);
      return;
    }

    const slice = files.slice(0, remaining);
    if (files.length > remaining) {
      setUploadError(`Only ${remaining} more photo(s) can be added (limit: ${MAX_PHOTOS}).`);
    }

    setIsProcessing(true);
    try {
      const processed = await Promise.all(
        slice.map(async (file, idx) => {
          const dataUrl = await compressImageToDataUrl(file, 640, 0.82);
          return {
            id: `photo-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            label: 'Exterior',
            dataUrl,
          };
        })
      );
      onAddPhotos(processed);
    } catch (err) {
      setUploadError(err.message || 'Could not process one or more images.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      processFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-heading text-2xl font-bold text-[#14213D] mb-1">
            Upload property photos
          </h3>
          <p className="text-sm text-[#5C6B8A]">
            Drop your photos here, we&apos;ll do the heavy lifting.
          </p>
        </div>
        <span className="px-4 py-1.5 rounded-full bg-[#FAF6EE] border border-[#C8A24A]/40 text-sm font-semibold text-[#14213D]">
          {photos.length} / {MAX_PHOTOS} photos
        </span>
      </div>

      {/* Drag and drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        aria-label="Upload property photos"
        className={`rounded-3xl border-2 border-dashed p-8 sm:p-10 text-center cursor-pointer transition-all ${
          isDragging
            ? 'border-[#C8A24A] bg-[#C8A24A]/10 scale-[1.01] animate-pulse'
            : 'border-[#14213D]/20 bg-[#FAF6EE]/60 hover:border-[#C8A24A] hover:bg-[#FAF6EE]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) {
              processFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <div className="w-12 h-12 rounded-2xl bg-white border border-[#14213D]/10 flex items-center justify-center mx-auto mb-3 shadow-xs">
          {isProcessing ? (
            <Loader2 className="w-6 h-6 text-[#C8A24A] animate-spin" />
          ) : (
            <UploadCloud className="w-6 h-6 text-[#14213D]" />
          )}
        </div>
        <p className="font-semibold text-[#14213D] text-base mb-1">
          {isProcessing ? 'Resizing & compressing photos…' : 'Click to browse or drag & drop'}
        </p>
        <p className="text-xs sm:text-sm text-[#5C6B8A]">
          JPG, PNG, or WebP · Up to {MAX_PHOTOS} photos · Resized to max 1024px in your browser
        </p>
      </div>

      {uploadError && (
        <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
          {uploadError}
        </p>
      )}

      {/* Thumbnail Grid */}
      {photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {photos.map((photo, index) => (
            <div
              key={photo.id}
              className="rounded-2xl bg-white border border-[#14213D]/12 overflow-hidden shadow-xs flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-[#FAF6EE]">
                <img
                  src={photo.dataUrl}
                  alt={`${photo.label} photo ${index + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => onRemovePhoto(photo.id)}
                  aria-label={`Remove photo ${index + 1}`}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[#14213D]/80 text-white flex items-center justify-center hover:bg-red-600 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-[#14213D]/75 text-white text-[11px] font-medium">
                  #{index + 1}
                </span>
              </div>
              <div className="p-2.5">
                <label className="sr-only" htmlFor={`label-${photo.id}`}>
                  Photo label
                </label>
                <select
                  id={`label-${photo.id}`}
                  value={photo.label}
                  onChange={(e) => onUpdateLabel(photo.id, e.target.value)}
                  className="w-full rounded-lg bg-[#FAF6EE] border border-[#14213D]/12 px-2.5 py-1.5 text-xs font-medium text-[#14213D]"
                >
                  {PHOTO_LABELS.map((lbl) => (
                    <option key={lbl} value={lbl}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Prominent Privacy Notice */}
      <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-300/80 space-y-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" />
          <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
            <strong>Privacy notice:</strong> Photos are sent to your chosen AI provider
            (OpenRouter/Groq) for analysis. Don&apos;t upload images you aren&apos;t allowed to
            share. Free tiers may use prompts to improve their models, so avoid private client
            photos.
          </p>
        </div>
        <label className="flex items-center gap-2.5 cursor-pointer select-none pl-8">
          <input
            type="checkbox"
            checked={privacyAccepted}
            onChange={(e) => onTogglePrivacy(e.target.checked)}
            className="w-4 h-4 rounded accent-[#14213D]"
          />
          <span className="text-sm font-semibold text-[#14213D]">
            I understand and want to continue
          </span>
        </label>
      </div>
    </div>
  );
}
