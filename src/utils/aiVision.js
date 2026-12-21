import {
  ALL_FIELDS,
  RATINGS,
  createEmptyField,
} from '../constants/reportSchema';

function normalizeRating(raw) {
  if (!raw || typeof raw !== 'string') return 'Not visible';
  const r = raw.trim().toLowerCase();
  if (r === 'good') return 'Good';
  if (r === 'fair' || r === 'needs attention') return 'Needs attention';
  if (r === 'poor') return 'Poor';
  return 'Not visible';
}

export async function runAiVisionAnalysis({ photos, locationData, onProgress }) {
  if (!photos || photos.length === 0) {
    throw new Error('Please upload at least one photo before running analysis.');
  }

  const fieldIds = ALL_FIELDS.map((f) => `${f.id} (${f.label})`).join(', ');
  onProgress?.(1, 1);

  let res;
  try {
    res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        photos: photos.map((p) => ({
          id: p.id,
          label: p.label,
          dataUrl: p.dataUrl,
        })),
        locationData: locationData ? { displayName: locationData.displayName } : null,
        fieldIds,
      }),
    });
  } catch {
    throw new Error('Network failure. Please make sure the HomeLens server is running.');
  }

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(payload.error || `Analysis failed (${res.status}).`);
    err.details = payload.details || null;
    err.cooldownSeconds = payload.cooldownSeconds || 60;
    throw err;
  }

  const result = payload.result || {};
  const usedModel = payload.model || 'qwen/qwen3.8-27b';
  const usedProvider = payload.provider || 'Groq';

  const mergedFields = {};
  ALL_FIELDS.forEach((f) => {
    mergedFields[f.id] = createEmptyField(f);
  });

  const overallRaw = result.overall_condition;
  const overallCondition = ['Good', 'Fair', 'Poor'].includes(overallRaw)
    ? overallRaw
    : 'Fair';

  const concerns = Array.isArray(result.top_concerns)
    ? result.top_concerns.filter((c) => typeof c === 'string' && c.trim()).slice(0, 3)
    : [];

  const incomingFields = result.fields || {};
  for (const fieldDef of ALL_FIELDS) {
    const inc = incomingFields[fieldDef.id];
    if (!inc || typeof inc !== 'object') continue;

    const existing = mergedFields[fieldDef.id];
    const rating = normalizeRating(inc.rating);
    const incConf =
      typeof inc.confidence === 'number'
        ? Math.max(0, Math.min(100, Math.round(inc.confidence)))
        : 0;

    if (rating !== 'Not visible') {
      mergedFields[fieldDef.id] = {
        ...existing,
        value:
          typeof inc.value === 'string' && inc.value.trim()
            ? inc.value.trim()
            : existing.value,
        rating: RATINGS.includes(rating) ? rating : 'Not visible',
        confidence: incConf,
        evidence: {
          photoIds: Array.isArray(inc.evidence?.photoIds) ? inc.evidence.photoIds : [],
          description:
            typeof inc.evidence?.description === 'string' ? inc.evidence.description.trim() : '',
        },
        recommended_action:
          typeof inc.recommended_action === 'string' ? inc.recommended_action.trim() : '',
      };
    }
  }

  return {
    overall_condition: overallCondition,
    top_concerns: concerns,
    fields: mergedFields,
    notes: '',
    metadata: {
      inspectionDate: new Date().toISOString().slice(0, 10),
      assessorName: '',
      reportVersion: '1.0 (AI Draft)',
      propertyAddress: locationData?.displayName || locationData?.query || 'Not specified',
      provider: usedProvider,
      model: usedModel,
    },
  };
}
