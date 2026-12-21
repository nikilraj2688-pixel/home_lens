import { ALL_FIELDS, createEmptyField } from '../constants/reportSchema';

function makeSvgPhoto(title, subtitle, bg, accent) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">
    <rect width="640" height="480" fill="${bg}"/>
    <rect x="40" y="40" width="560" height="400" rx="24" fill="none" stroke="${accent}" stroke-width="4" stroke-dasharray="10 8"/>
    <path d="M220 250 L320 165 L420 250 L400 250 L400 330 L240 330 L240 250 Z" fill="none" stroke="#14213D" stroke-width="5" stroke-linejoin="round"/>
    <text x="320" y="380" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="bold" fill="#14213D">${title}</text>
    <text x="320" y="410" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#5C6B8A">${subtitle}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEMO_LOCATION = {
  query: '221B Baker Street, London',
  displayName: '221B Baker Street, Marylebone, London, NW1 6XE, United Kingdom',
  lat: 51.52377,
  lon: -0.15854,
  confirmed: true,
  elevation: 28,
  amenities: { total: 42, nodes: 42 },
};

export const DEMO_PHOTOS = [
  {
    id: 'demo-1',
    name: 'front-exterior.svg',
    label: 'Exterior',
    dataUrl: makeSvgPhoto('Front Exterior', 'Brick facade & entry steps', '#FAF6EE', '#C8A24A'),
  },
  {
    id: 'demo-2',
    name: 'roof-gutter.svg',
    label: 'Roof',
    dataUrl: makeSvgPhoto('Roof & Gutters', 'Asphalt shingles & downspout', '#F4EFE4', '#5C6B8A'),
  },
  {
    id: 'demo-3',
    name: 'kitchen.svg',
    label: 'Kitchen',
    dataUrl: makeSvgPhoto('Kitchen', 'Cabinets, sink & backsplash', '#FAF6EE', '#C8A24A'),
  },
  {
    id: 'demo-4',
    name: 'panel.svg',
    label: 'Panel',
    dataUrl: makeSvgPhoto('Electrical Panel', 'Labeled breaker box', '#F4EFE4', '#14213D'),
  },
];

export function createDemoReport() {
  const fields = {};
  ALL_FIELDS.forEach((f) => {
    fields[f.id] = createEmptyField(f);
  });

  fields.roof = {
    ...fields.roof,
    value: 'Shingles look intact from street level with light moss near the eaves.',
    rating: 'Needs attention',
    confidence: 78,
    evidence: { photoIds: ['demo-2'], description: 'Roof photo' },
    recommended_action: 'Clear light moss during routine maintenance.',
  };

  fields.walls_paint = {
    ...fields.walls_paint,
    value: 'Brickwork and trim paint look clean with no major cracks.',
    rating: 'Good',
    confidence: 88,
    evidence: { photoIds: ['demo-1'], description: 'Exterior photo' },
    recommended_action: 'Continue standard exterior upkeep.',
  };

  fields.drainage = {
    ...fields.drainage,
    value: 'Gutters are attached, with slight leaf debris near the corner.',
    rating: 'Needs attention',
    confidence: 72,
    evidence: { photoIds: ['demo-2'], description: 'Roof photo' },
    recommended_action: 'Clean gutters before heavy rain.',
  };

  fields.kitchen = {
    ...fields.kitchen,
    value: 'Cabinets and countertops look well-aligned with no visible water swelling.',
    rating: 'Good',
    confidence: 85,
    evidence: { photoIds: ['demo-3'], description: 'Kitchen photo' },
    recommended_action: 'No immediate action needed.',
  };

  fields.electrical = {
    ...fields.electrical,
    value: 'Breaker panel is labeled; cover is closed so internal wiring is not visible.',
    rating: 'Good',
    confidence: 55,
    evidence: { photoIds: ['demo-4'], description: 'Panel photo' },
    recommended_action: 'Have a licensed inspector check inside the panel.',
  };

  return {
    overall_condition: 'Fair',
    top_concerns: [
      'Light moss and debris in roof gutters',
      'Electrical panel interior not visible',
      'Several interior rooms not photographed',
    ],
    fields,
    notes: '',
    metadata: {
      inspectionDate: new Date().toISOString().slice(0, 10),
      assessorName: 'Demo User',
      reportVersion: '1.0 (Demo Draft)',
      propertyAddress: DEMO_LOCATION.displayName,
      provider: 'Demo Mode',
      model: 'Sample Report',
    },
  };
}
