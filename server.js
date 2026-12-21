import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

const PROVIDERS = {
  groq: {
    id: 'groq',
    name: 'Groq',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'qwen/qwen3.8-27b',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'meta-llama/llama-3.2-11b-vision-instruct:free',
  },
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        callback(null, true);
      } else {
        callback(new Error('CORS: Origin not allowed'));
      }
    },
  })
);

app.use(express.json({ limit: '25mb' }));

const analyzeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a minute and try again.' },
});

function stripThinkAndFences(text) {
  return text
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function parseFinalJson(rawText) {
  const cleaned = stripThinkAndFences(rawText);
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('MALFORMED_JSON');
  }
}

function buildPrompt(photos, locationData, fieldIds, shortMode = false) {
  const photoList = photos
    .map((p, i) => `Photo ${i + 1}: id="${p.id}", label="${p.label}"`)
    .join('\n');

  const contextLine = locationData?.displayName
    ? `Property address (context only): ${locationData.displayName}.`
    : '';

  const prefix = shortMode ? '/no_think\n' : '';

  return `${prefix}You are a property condition assistant creating a DRAFT inspection report.
${contextLine}

Uploaded photos:
${photoList}

RULES:
1. Only report what is VISIBLY supported by the photos.
2. Use rating "Unknown" and confidence 0 when not visible. Never guess hidden conditions.
3. Return ONLY valid JSON matching this schema:
{
  "overall_condition": "Good | Fair | Poor | Unknown",
  "top_concerns": ["short string"],
  "fields": {
    "<field_id>": {
      "value": "concise observation",
      "rating": "Good | Fair | Poor | Unknown | Not visible | Not applicable",
      "confidence": 0,
      "evidence": { "photoIds": ["photo-id"], "description": "what is visible" },
      "source_type": "Seen in photo",
      "verify_on_site": true,
      "severity": "None | Low | Moderate | High | Critical | Unknown",
      "urgency": "Routine | Soon (1-3 months) | Prompt (weeks) | Immediate | Unknown",
      "recommended_action": "short next step"
    }
  }
}

${shortMode ? 'Only include fields clearly visible in the photos.' : `Fields:\n${fieldIds}`}`;
}

function isKeyConfigured(key) {
  return Boolean(key && !key.startsWith('PASTE_MY_'));
}

function getProviderConfig(providerId) {
  if (providerId === 'openrouter') {
    return {
      ...PROVIDERS.openrouter,
      apiKey: (process.env.OPENROUTER_API_KEY || '').trim(),
      model: (process.env.OPENROUTER_MODEL || PROVIDERS.openrouter.defaultModel).trim(),
    };
  }
  return {
    ...PROVIDERS.groq,
    apiKey: (process.env.GROQ_API_KEY || '').trim(),
    model: (process.env.GROQ_MODEL || PROVIDERS.groq.defaultModel).trim(),
  };
}

async function callProvider({
  provider,
  photos,
  locationData,
  fieldIds,
  attempt = 1,
  shortMode = false,
  useJsonFormat = true,
  reasoningEffort = 'none',
}) {
  const promptText = buildPrompt(photos, locationData, fieldIds, shortMode);
  const content = [
    { type: 'text', text: promptText },
    ...photos.map((p) => ({
      type: 'image_url',
      image_url: { url: p.dataUrl },
    })),
  ];

  const body = {
    model: provider.model,
    messages: [{ role: 'user', content }],
    temperature: 0.3,
    max_completion_tokens: 4000,
  };

  if (provider.id === 'groq' && reasoningEffort) {
    body.reasoning_effort = reasoningEffort;
  }
  if (useJsonFormat) {
    body.response_format = { type: 'json_object' };
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${provider.apiKey}`,
  };
  if (provider.id === 'openrouter') {
    headers['HTTP-Referer'] = `http://localhost:${PORT}`;
    headers['X-Title'] = 'HomeLens';
  }

  const response = await fetch(provider.endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (response.status === 429) {
    const errBody = await response.text().catch(() => '');
    console.log(`[${provider.name}] status=429 body=${errBody.slice(0, 200)}`);
    const err = new Error('Rate limit or daily limit reached.');
    err.status = 429;
    err.isRateLimit = true;
    err.cooldownSeconds = parseInt(response.headers.get('retry-after') || '60', 10) || 60;
    throw err;
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    console.log(`[${provider.name}] status=${response.status} body=${errBody.slice(0, 300)}`);

    if (response.status === 400 && attempt === 1 && (reasoningEffort || useJsonFormat)) {
      return callProvider({
        provider,
        photos,
        locationData,
        fieldIds,
        attempt: 2,
        shortMode: true,
        useJsonFormat: false,
        reasoningEffort: null,
      });
    }

    if (response.status === 401 || response.status === 403) {
      const err = new Error("AI isn't configured yet. Add your key to the .env file and restart.");
      err.status = 401;
      throw err;
    }

    const err = new Error(`AI provider error (${response.status}).`);
    err.status = response.status;
    err.details = errBody.slice(0, 300);
    throw err;
  }

  const data = await response.json();
  const choice = data?.choices?.[0];
  const finishReason = choice?.finish_reason || 'unknown';
  const usage = data?.usage || {};
  const rawText = choice?.message?.content || '';

  console.log(
    `[${provider.name}] status=200 finish_reason=${finishReason} prompt_tokens=${usage.prompt_tokens ?? '?'} completion_tokens=${usage.completion_tokens ?? '?'} preview=${JSON.stringify(rawText.slice(0, 300))}`
  );

  const isTruncated = finishReason === 'length';
  if (!isTruncated && rawText) {
    try {
      return parseFinalJson(rawText);
    } catch {
      // fall through to single retry
    }
  }

  if (!shortMode) {
    return callProvider({
      provider,
      photos,
      locationData,
      fieldIds,
      attempt: attempt + 1,
      shortMode: true,
      useJsonFormat,
      reasoningEffort: provider.id === 'groq' ? 'low' : null,
    });
  }

  const err = new Error("The AI's answer was cut off. Try again, or use fewer photos.");
  err.status = 502;
  err.cooldownSeconds = 60;
  err.details = `finish_reason=${finishReason}, completion_tokens=${usage.completion_tokens ?? '?'}`;
  throw err;
}

app.post('/api/analyze', analyzeLimiter, async (req, res) => {
  const primaryId = (process.env.AI_PROVIDER || 'groq').trim().toLowerCase() === 'openrouter'
    ? 'openrouter'
    : 'groq';
  const fallbackId = primaryId === 'groq' ? 'openrouter' : 'groq';

  const primary = getProviderConfig(primaryId);
  const fallback = getProviderConfig(fallbackId);

  if (!isKeyConfigured(primary.apiKey)) {
    return res.status(503).json({
      error: "AI isn't configured yet. Add your key to the .env file and restart.",
    });
  }

  const { photos, locationData, fieldIds } = req.body || {};
  if (!Array.isArray(photos) || photos.length === 0) {
    return res.status(400).json({ error: 'Please upload at least one photo.' });
  }

  try {
    const result = await callProvider({ provider: primary, photos, locationData, fieldIds });
    return res.json({ result, model: primary.model, provider: primary.name });
  } catch (err) {
    if (err.isRateLimit && isKeyConfigured(fallback.apiKey)) {
      console.log(`[Fallback] ${primary.name} hit rate limit; trying ${fallback.name}...`);
      try {
        const result = await callProvider({ provider: fallback, photos, locationData, fieldIds });
        return res.json({ result, model: fallback.model, provider: fallback.name });
      } catch (fallbackErr) {
        return res.status(fallbackErr.status || 500).json({
          error: fallbackErr.message || 'Analysis failed on both providers.',
          details: fallbackErr.details || null,
          cooldownSeconds: fallbackErr.cooldownSeconds || 60,
        });
      }
    }

    return res.status(err.status || 500).json({
      error: err.message || 'Analysis failed.',
      details: err.details || null,
      cooldownSeconds: err.cooldownSeconds || 60,
    });
  }
});

app.use(express.static(path.join(__dirname, 'dist')));

app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`HomeLens listening on http://localhost:${PORT}`);
});
