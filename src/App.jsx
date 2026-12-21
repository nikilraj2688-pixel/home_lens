import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import AnimatedBackground from './components/AnimatedBackground';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import HowItWorks from './components/HowItWorks';
import SettingsModal from './components/SettingsModal';
import LocateStep from './components/steps/LocateStep';
import UploadStep from './components/steps/UploadStep';
import AnalyseStep from './components/steps/AnalyseStep';
import ReviewExportStep from './components/steps/ReviewExportStep';
import { runAiVisionAnalysis } from './utils/aiVision';
import { DEMO_LOCATION, DEMO_PHOTOS, createDemoReport } from './data/demoData';

const SETTINGS_KEY = 'homelens_settings_v1';
const DRAFT_KEY = 'homelens_draft_v1';

const STEP_LABELS = ['Locate', 'Upload', 'Analyse', 'Review & Export'];

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [settings, setSettings] = useState(() =>
    loadJson(SETTINGS_KEY, {
      mapillaryToken: '',
    })
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  const savedDraft = loadJson(DRAFT_KEY, null);
  const [currentStep, setCurrentStep] = useState(savedDraft?.currentStep || 1);
  const [locationData, setLocationData] = useState(savedDraft?.locationData || null);
  const [photos, setPhotos] = useState(savedDraft?.photos || []);
  const [privacyAccepted, setPrivacyAccepted] = useState(savedDraft?.privacyAccepted || false);
  const [report, setReport] = useState(savedDraft?.report || null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });
  const [analysisError, setAnalysisError] = useState(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [showSparkle, setShowSparkle] = useState(false);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const t = setInterval(() => {
      setCooldownSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldownSeconds]);

  // Autosave progress in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          currentStep,
          locationData,
          photos,
          privacyAccepted,
          report,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [currentStep, locationData, photos, privacyAccepted, report]);

  const handleSaveSettings = (next) => {
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  };

  const scrollToTool = () => {
    document.getElementById('report-tool')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleStartReport = () => {
    setCurrentStep(1);
    scrollToTool();
  };

  const handleTryDemo = () => {
    setLocationData(DEMO_LOCATION);
    setPhotos(DEMO_PHOTOS);
    setPrivacyAccepted(true);
    setReport(createDemoReport());
    setCurrentStep(4);
    setShowSparkle(true);
    scrollToTool();
  };

  const handleRunAnalysis = async () => {
    if (isAnalyzing || cooldownSeconds > 0) return;
    setAnalysisError(null);
    setIsAnalyzing(true);
    setBatchProgress({ current: 1, total: 1 });
    try {
      const result = await runAiVisionAnalysis({
        photos,
        locationData,
        onProgress: (current, total) => setBatchProgress({ current, total }),
      });
      setReport(result);
      setShowSparkle(true);
      setCurrentStep(4);
    } catch (err) {
      setAnalysisError({
        message: err.message || 'Analysis failed.',
        details: err.details || null,
      });
      setCooldownSeconds(err.cooldownSeconds || 60);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUpdateField = (fieldId, key, value) => {
    setReport((prev) => {
      if (!prev) return prev;
      const existing = prev.fields[fieldId];
      if (!existing) return prev;
      return {
        ...prev,
        fields: {
          ...prev.fields,
          [fieldId]: {
            ...existing,
            [key]: value,
          },
        },
      };
    });
  };

  const handleUpdateNotes = (notes) => {
    setReport((prev) => (prev ? { ...prev, notes } : prev));
  };

  const handleUpdateMetadata = (key, value) => {
    setReport((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        metadata: {
          ...prev.metadata,
          [key]: value,
        },
      };
    });
  };

  const canGoNext =
    (currentStep === 1 && Boolean(locationData?.confirmed)) ||
    (currentStep === 2 && photos.length > 0 && privacyAccepted) ||
    (currentStep === 3 && Boolean(report));

  return (
    <div className="min-h-screen flex flex-col relative">
      <AnimatedBackground isAnalyzing={isAnalyzing} />
      <Navbar onOpenSettings={() => setSettingsOpen(true)} />

      <main className="flex-1 relative z-10">
        <Hero onStartReport={handleStartReport} onTryDemo={handleTryDemo} />
        <HowItWorks />

        {/* Guided Stepper Report Tool */}
        <section id="report-tool" className="py-12 sm:py-16 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto">
            <div className="rounded-[28px] bg-white/85 backdrop-blur-md border border-[#14213D]/12 shadow-lg p-5 sm:p-8 md:p-10 print-card">
              {/* Stepper Header & Progress Bar */}
              <div className="mb-8 no-print">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#C8A24A]">
                    Step {currentStep} of 4 · {STEP_LABELS[currentStep - 1]}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {STEP_LABELS.map((label, idx) => {
                      const stepNum = idx + 1;
                      const isActive = stepNum === currentStep;
                      const isDone = stepNum < currentStep;
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            if (stepNum <= currentStep || (stepNum === 4 && report)) {
                              setCurrentStep(stepNum);
                            }
                          }}
                          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#14213D] text-[#FAF6EE]'
                              : isDone
                              ? 'bg-[#C8A24A]/20 text-[#14213D]'
                              : 'bg-[#FAF6EE] text-[#5C6B8A]'
                          }`}
                        >
                          {stepNum}. {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-[#14213D]/10 overflow-hidden">
                  <div
                    className="h-full bg-[#C8A24A] transition-all duration-300 rounded-full"
                    style={{ width: `${(currentStep / 4) * 100}%` }}
                  />
                </div>
              </div>

              {/* Active Step Content */}
              {currentStep === 1 && (
                <LocateStep
                  locationData={locationData}
                  onSelectLocation={setLocationData}
                  onConfirmLocation={(confirmed) => {
                    if (confirmed) {
                      setLocationData((prev) => ({ ...prev, confirmed: true }));
                    } else {
                      setLocationData(null);
                    }
                  }}
                  mapillaryToken={settings.mapillaryToken}
                />
              )}

              {currentStep === 2 && (
                <UploadStep
                  photos={photos}
                  onAddPhotos={(newPhotos) => setPhotos((prev) => [...prev, ...newPhotos])}
                  onRemovePhoto={(id) => setPhotos((prev) => prev.filter((p) => p.id !== id))}
                  onUpdateLabel={(id, label) =>
                    setPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, label } : p)))
                  }
                  privacyAccepted={privacyAccepted}
                  onTogglePrivacy={setPrivacyAccepted}
                />
              )}

              {currentStep === 3 && (
                <AnalyseStep
                  isAnalyzing={isAnalyzing}
                  batchProgress={batchProgress}
                  error={analysisError}
                  cooldownSeconds={cooldownSeconds}
                  onRunAnalysis={handleRunAnalysis}
                  photosCount={photos.length}
                />
              )}

              {currentStep === 4 && (
                <ReviewExportStep
                  report={report}
                  photos={photos}
                  onUpdateField={handleUpdateField}
                  onUpdateMetadata={handleUpdateMetadata}
                  onUpdateNotes={handleUpdateNotes}
                  showSparkle={showSparkle}
                />
              )}

              {/* Stepper Footer Navigation */}
              <div className="mt-8 pt-6 border-t border-[#14213D]/10 flex items-center justify-between no-print">
                <button
                  type="button"
                  onClick={() => setCurrentStep((s) => Math.max(1, s - 1))}
                  disabled={currentStep === 1 || isAnalyzing}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white border border-[#14213D]/15 text-sm font-semibold text-[#14213D] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back
                </button>

                {currentStep < 4 && (
                  <button
                    type="button"
                    onClick={() => setCurrentStep((s) => Math.min(4, s + 1))}
                    disabled={!canGoNext || isAnalyzing}
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[#14213D] text-[#FAF6EE] text-sm font-semibold disabled:opacity-40 hover:-translate-y-0.5 transition-all cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 text-[#C8A24A]" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-[#14213D]/10 bg-[#FAF6EE]/90 py-8 px-4 sm:px-6 text-center text-sm text-[#5C6B8A] no-print">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-medium text-[#14213D]">
            AI-assisted drafts only. Not a substitute for a licensed inspection.
          </p>
          <div className="flex items-center gap-5">
            <a href="#privacy" onClick={(e) => e.preventDefault()} className="hover:text-[#14213D]">
              Privacy
            </a>
            <a href="#terms" onClick={(e) => e.preventDefault()} className="hover:text-[#14213D]">
              Terms
            </a>
          </div>
        </div>
      </footer>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
