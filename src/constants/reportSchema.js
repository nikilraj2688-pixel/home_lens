export const MAX_PHOTOS = 10;

export const PHOTO_LABELS = [
  'Exterior',
  'Roof',
  'Kitchen',
  'Bathroom',
  'Panel',
  'Defect',
  'Living Area',
  'Plumbing',
  'HVAC',
  'Other',
];

export const RATINGS = ['Good', 'Needs attention', 'Poor', 'Not visible'];

export const AI_PROVIDERS = {
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    keyUrl: 'https://openrouter.ai/keys',
    defaultModel: 'meta-llama/llama-3.2-11b-vision-instruct:free',
    models: [],
  },
  groq: {
    id: 'groq',
    name: 'Groq',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    keyUrl: 'https://console.groq.com/keys',
    defaultModel: 'qwen/qwen3.8-27b',
    models: [],
  },
};

export const REPORT_CATEGORIES = [
  {
    id: 'outside',
    title: 'Outside',
    fields: [
      { id: 'roof', label: 'Roof' },
      { id: 'walls_paint', label: 'Walls & Paint' },
      { id: 'windows_doors', label: 'Windows & Doors' },
      { id: 'drainage', label: 'Drainage' },
    ],
  },
  {
    id: 'inside',
    title: 'Inside',
    fields: [
      { id: 'walls_ceilings', label: 'Walls & Ceilings' },
      { id: 'floors', label: 'Floors' },
      { id: 'kitchen', label: 'Kitchen' },
      { id: 'bathroom', label: 'Bathroom' },
    ],
  },
  {
    id: 'systems',
    title: 'Systems',
    fields: [
      { id: 'electrical', label: 'Electrical' },
      { id: 'plumbing', label: 'Plumbing' },
    ],
  },
  {
    id: 'problems',
    title: 'Problems',
    fields: [
      { id: 'cracks', label: 'Cracks' },
      { id: 'damp_stains', label: 'Damp or Water Stains' },
    ],
  },
];

export const ALL_FIELDS = REPORT_CATEGORIES.flatMap((cat) =>
  cat.fields.map((f) => ({ ...f, categoryId: cat.id, categoryTitle: cat.title }))
);

export function createEmptyField(field) {
  return {
    id: field.id,
    label: field.label,
    categoryId: field.categoryId,
    categoryTitle: field.categoryTitle,
    value: 'Not visible in your photos.',
    rating: 'Not visible',
    confidence: 0,
    evidence: {
      photoIds: [],
      description: '',
    },
    recommended_action: '',
  };
}
