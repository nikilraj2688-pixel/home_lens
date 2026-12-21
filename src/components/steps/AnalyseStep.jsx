import React, { useEffect, useState } from 'react';
import { Sparkles, AlertCircle, RotateCcw, Loader2 } from 'lucide-react';

const PROGRESS_MESSAGES = [
  'Checking the roof…',
  'Looking for cracks…',
  'Inspecting windows and walls…',
  'Comparing with the map…',
  'Drafting your evidence-backed report…',
];

export default function AnalyseStep({
  isAnalyzing,
  batchProgress,
  error,
  cooldownSeconds = 0,
  onRunAnalysis,
  photosCount,
}) {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (!isAnalyzing) return;
    const timer = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % PROGRESS_MESSAGES.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [isAnalyzing]);

  const isLocked = isAnalyzing || cooldownSeconds > 0;

  return (
    <div className="space-y-6 text-center py-6">
      <div className="max-w-lg mx-auto space-y-2">
        <h3 className="font-heading text-2xl font-bold text-[#14213D]">
          Ready to draft your report
        </h3>
        <p className="text-sm text-[#5C6B8A]">
          We&apos;ll examine your {photosCount} uploaded photo{photosCount === 1 ? '' : 's'} and
          only report what is visibly supported. Anything hidden will be marked{' '}
          <strong>Unknown</strong>.
        </p>
      </div>

      {isAnalyzing ? (
        <div className="max-w-md mx-auto p-8 rounded-3xl bg-[#FAF6EE] border border-[#C8A24A]/50 shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#14213D] text-[#C8A24A] flex items-center justify-center mx-auto">
            <Loader2 className="w-7 h-7 animate-spin" />
          </div>
          <p className="font-heading text-lg font-semibold text-[#14213D]">
            {PROGRESS_MESSAGES[msgIndex]}
          </p>
          {batchProgress.total > 1 && (
            <p className="text-xs text-[#5C6B8A]">
              Analyzing batch {batchProgress.current} of {batchProgress.total}…
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            disabled={isLocked}
            onClick={onRunAnalysis}
            className="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full bg-[#14213D] text-[#FAF6EE] font-semibold text-base shadow-md hover:shadow-lg hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 transition-all cursor-pointer"
          >
            <Sparkles className="w-5 h-5 text-[#C8A24A]" />
            <span>
              {cooldownSeconds > 0
                ? `Wait ${cooldownSeconds}s before retrying`
                : 'Run AI analysis'}
            </span>
          </button>
        </div>
      )}

      {error && (
        <div className="max-w-lg mx-auto p-5 rounded-2xl bg-red-50 border border-red-200 text-left space-y-3">
          <div className="flex items-start gap-2.5 text-red-900 text-sm">
            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p className="font-medium">{error.message}</p>
              {error.details && (
                <p className="text-xs font-mono text-red-800/80 break-all">
                  Details: {error.details}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pl-7">
            <button
              type="button"
              disabled={isLocked}
              onClick={onRunAnalysis}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#14213D] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {cooldownSeconds > 0 ? `Retry (${cooldownSeconds}s)` : 'Retry'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
