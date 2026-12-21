import React, { useState, useEffect } from 'react';
import { X, MapPin } from 'lucide-react';

export default function SettingsModal({ isOpen, onClose, settings, onSave }) {
  const [mapillaryToken, setMapillaryToken] = useState(settings.mapillaryToken || '');

  useEffect(() => {
    if (isOpen) {
      setMapillaryToken(settings.mapillaryToken || '');
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    onSave({
      mapillaryToken: mapillaryToken.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14213D]/40 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#FAF6EE] border border-[#14213D]/15 shadow-2xl p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#14213D] text-[#C8A24A] flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </span>
            <h2 id="settings-title" className="font-heading text-2xl font-bold text-[#14213D]">
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-full hover:bg-[#14213D]/10 text-[#5C6B8A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label htmlFor="mapillary-token" className="block text-sm font-semibold text-[#14213D] mb-1.5">
              Mapillary Client Token <span className="font-normal text-[#5C6B8A]">(optional)</span>
            </label>
            <input
              id="mapillary-token"
              type="password"
              value={mapillaryToken}
              onChange={(e) => setMapillaryToken(e.target.value)}
              placeholder="Optional Mapillary access token for street photos"
              className="w-full rounded-xl bg-white border border-[#14213D]/15 px-3.5 py-2.5 text-sm text-[#14213D]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-sm font-medium text-[#5C6B8A] hover:text-[#14213D] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-[#14213D] text-[#FAF6EE] text-sm font-semibold shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
