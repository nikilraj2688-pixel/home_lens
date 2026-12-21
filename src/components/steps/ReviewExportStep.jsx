import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Printer,
  Sparkles,
  Pencil,
  X,
} from 'lucide-react';
import { ALL_FIELDS, RATINGS } from '../../constants/reportSchema';

function getStatusBadgeClass(rating) {
  switch (rating) {
    case 'Good':
      return 'bg-emerald-100 text-emerald-900 border-emerald-200';
    case 'Needs attention':
    case 'Fair':
      return 'bg-amber-100 text-amber-900 border-amber-200';
    case 'Poor':
      return 'bg-red-100 text-red-900 border-red-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export default function ReviewExportStep({
  report,
  photos,
  onUpdateField,
  onUpdateMetadata,
  onUpdateNotes,
  showSparkle,
}) {
  const [editingId, setEditingId] = useState(null);
  const [showNotVisible, setShowNotVisible] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  if (!report) return null;

  const photoMap = Object.fromEntries((photos || []).map((p) => [p.id, p]));

  const allItems = ALL_FIELDS.map((def) => report.fields?.[def.id]).filter(Boolean);
  const assessedItems = allItems.filter((item) => item.rating !== 'Not visible');
  const notVisibleItems = allItems.filter((item) => item.rating === 'Not visible');

  const handleDownloadJson = () => {
    const payload = {
      ...report,
      exportedAt: new Date().toISOString(),
      disclaimer: 'AI-assisted draft, not a substitute for a licensed inspection.',
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `homelens-report-${report.metadata?.inspectionDate || 'draft'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderItemCard = (item) => {
    const isEditing = editingId === item.id;
    const firstPhotoId = item.evidence?.photoIds?.[0];
    const thumb = firstPhotoId ? photoMap[firstPhotoId] : null;
    const isLowConfidence = item.rating !== 'Not visible' && item.confidence > 0 && item.confidence < 60;

    return (
      <div
        key={item.id}
        className="rounded-2xl bg-white/90 border border-[#14213D]/12 p-4 sm:p-5 shadow-xs space-y-3 print-card print-avoid-break"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            {thumb && (
              <button
                type="button"
                onClick={() => setLightboxPhoto(thumb)}
                className="w-12 h-12 rounded-xl overflow-hidden border border-[#14213D]/15 shrink-0 hover:ring-2 hover:ring-[#C8A24A] cursor-pointer"
                title="View photo"
              >
                <img src={thumb.dataUrl} alt={thumb.label} className="w-full h-full object-cover" />
              </button>
            )}
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-semibold text-base text-[#14213D]">{item.label}</h4>
                <span className="text-xs text-[#5C6B8A]">· {item.categoryTitle}</span>
                {isLowConfidence && (
                  <span className="text-[11px] font-medium text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    Low confidence
                  </span>
                )}
              </div>
              <p className="text-sm text-[#5C6B8A] leading-relaxed">{item.value}</p>
              {item.recommended_action && (
                <p className="text-xs text-[#14213D]/80">
                  <strong>Action:</strong> {item.recommended_action}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStatusBadgeClass(
                item.rating
              )}`}
            >
              {item.rating}
            </span>
            <button
              type="button"
              onClick={() => setEditingId(isEditing ? null : item.id)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5C6B8A] hover:text-[#14213D] cursor-pointer no-print"
            >
              <Pencil className="w-3 h-3" />
              {isEditing ? 'Done' : 'Edit details'}
            </button>
          </div>
        </div>

        {isEditing && (
          <div className="pt-3 border-t border-[#14213D]/10 grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
            <div>
              <label className="block text-xs font-semibold text-[#5C6B8A] mb-1">Status</label>
              <select
                value={item.rating}
                onChange={(e) => onUpdateField(item.id, 'rating', e.target.value)}
                className="w-full rounded-xl bg-[#FAF6EE] border border-[#14213D]/15 px-3 py-2 text-sm text-[#14213D]"
              >
                {RATINGS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#5C6B8A] mb-1">Note</label>
              <input
                type="text"
                value={item.value}
                onChange={(e) => onUpdateField(item.id, 'value', e.target.value)}
                className="w-full rounded-xl bg-[#FAF6EE] border border-[#14213D]/15 px-3 py-2 text-sm text-[#14213D]"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-[#5C6B8A] mb-1">
                Action needed
              </label>
              <input
                type="text"
                value={item.recommended_action || ''}
                onChange={(e) => onUpdateField(item.id, 'recommended_action', e.target.value)}
                placeholder="Optional next step..."
                className="w-full rounded-xl bg-[#FAF6EE] border border-[#14213D]/15 px-3 py-2 text-sm text-[#14213D]"
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {showSparkle && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="p-4 rounded-2xl bg-[#C8A24A]/15 border border-[#C8A24A] flex items-center gap-3 text-sm font-medium text-[#14213D] no-print"
        >
          <Sparkles className="w-5 h-5 text-[#C8A24A] shrink-0" />
          <span>Your draft report is ready. Tap &ldquo;Edit details&rdquo; on any item to adjust it.</span>
        </motion.div>
      )}

      {/* Compact Header Row */}
      <div className="rounded-2xl bg-white/80 border border-[#14213D]/10 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 print-card">
        <div>
          <label className="block text-xs font-semibold text-[#5C6B8A] mb-1">Inspection date</label>
          <input
            type="date"
            value={report.metadata?.inspectionDate || ''}
            onChange={(e) => onUpdateMetadata('inspectionDate', e.target.value)}
            className="w-full rounded-xl bg-[#FAF6EE] border border-[#14213D]/12 px-3 py-1.5 text-sm text-[#14213D]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#5C6B8A] mb-1">Assessor name</label>
          <input
            type="text"
            value={report.metadata?.assessorName || ''}
            onChange={(e) => onUpdateMetadata('assessorName', e.target.value)}
            placeholder="Your name"
            className="w-full rounded-xl bg-[#FAF6EE] border border-[#14213D]/12 px-3 py-1.5 text-sm text-[#14213D]"
          />
        </div>
        <div>
          <p className="text-xs font-semibold text-[#5C6B8A] mb-1">Property address</p>
          <p className="text-sm font-medium text-[#14213D] truncate" title={report.metadata?.propertyAddress}>
            {report.metadata?.propertyAddress || 'Not specified'}
          </p>
        </div>
      </div>

      {/* Simple Summary Card */}
      <div className="rounded-3xl bg-[#FAF6EE] border border-[#C8A24A]/40 p-6 shadow-xs space-y-5 print-card print-avoid-break">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-[#5C6B8A]">Overall condition:</span>
              <span
                className={`px-4 py-1.5 rounded-full text-base font-bold border ${getStatusBadgeClass(
                  report.overall_condition
                )}`}
              >
                {report.overall_condition || 'Fair'}
              </span>
            </div>
            <p className="text-sm text-[#5C6B8A]">
              {assessedItems.length} of {allItems.length} items checked from your photos
            </p>
          </div>

          <div className="flex flex-wrap gap-2 no-print">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#14213D]/15 text-sm font-semibold text-[#14213D] hover:bg-[#14213D]/5 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C8A24A]" />
              Download JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#14213D] text-[#FAF6EE] text-sm font-semibold shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#C8A24A]" />
              Print / Save as PDF
            </button>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#14213D]/10">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#5C6B8A] mb-2">
            Top 3 concerns
          </p>
          {report.top_concerns?.length > 0 ? (
            <ul className="space-y-1.5 text-sm text-[#14213D] list-disc pl-4">
              {report.top_concerns.slice(0, 3).map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[#5C6B8A]">No major concerns spotted in your photos.</p>
          )}
        </div>
      </div>

      {/* Assessed Items */}
      <div className="space-y-3">
        {assessedItems.length > 0 ? (
          assessedItems.map(renderItemCard)
        ) : (
          <p className="text-sm text-[#5C6B8A] text-center py-4">
            None of the 12 items were clearly visible in the uploaded photos.
          </p>
        )}
      </div>

      {/* Collapsed Not Visible Section */}
      {notVisibleItems.length > 0 && (
        <div className="rounded-2xl bg-white/70 border border-[#14213D]/10 overflow-hidden print-card">
          <button
            type="button"
            onClick={() => setShowNotVisible((v) => !v)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left text-sm font-semibold text-[#5C6B8A] hover:text-[#14213D] cursor-pointer"
          >
            <span>Not visible in your photos ({notVisibleItems.length} items)</span>
            <span className="no-print">
              {showNotVisible ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </span>
          </button>
          {showNotVisible && (
            <div className="p-4 pt-0 space-y-3">
              {notVisibleItems.map(renderItemCard)}
            </div>
          )}
        </div>
      )}

      {/* Single "Your notes" Box */}
      <div className="rounded-2xl bg-white/85 border border-[#14213D]/12 p-5 space-y-2 print-card print-avoid-break">
        <label htmlFor="report-notes" className="block text-sm font-semibold text-[#14213D]">
          Your notes
        </label>
        <textarea
          id="report-notes"
          rows={3}
          value={report.notes || ''}
          onChange={(e) => onUpdateNotes(e.target.value)}
          placeholder="Add any extra observations, questions for the inspector, or follow-up notes..."
          className="w-full rounded-xl bg-[#FAF6EE]/60 border border-[#14213D]/12 px-3.5 py-2.5 text-sm text-[#14213D]"
        />
      </div>

      {/* Subtle Footer Metadata + Disclaimer */}
      <div className="text-xs text-[#5C6B8A] flex flex-wrap items-center justify-between gap-2 pt-2">
        <span>AI-assisted draft, not a substitute for a licensed inspection.</span>
        <span>
          {report.metadata?.reportVersion} · {report.metadata?.provider} ({report.metadata?.model})
        </span>
      </div>

      {/* Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#14213D]/70 backdrop-blur-xs flex items-center justify-center p-4 no-print"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Close photo preview"
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#14213D]/80 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.label}
              className="w-full max-h-[75vh] object-contain bg-[#FAF6EE]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
