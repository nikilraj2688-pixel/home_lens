export function buildFallbackQueries(raw) {
  const queries = [];
  const add = (q) => {
    const clean = q.replace(/\s+/g, ' ').replace(/^,\s*|,\s*$/g, '').trim();
    if (clean && !queries.includes(clean)) {
      queries.push(clean);
    }
  };

  add(raw);

  const stripped = raw
    .replace(/\b(near|opp\.?|opposite|behind|landmark)\s+[^,]+/gi, '')
    .replace(/\b(no\.?|door\s*no\.?|plot\s*no\.?|flat\s*no\.?)\s*[\w/-]+/gi, '')
    .replace(/(^|,\s*)#?\d+[/-]?\w*\b/g, '$1')
    .replace(/,\s*,+/g, ',');
  add(stripped);

  const segments = stripped
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (let i = 1; i < segments.length - 1; i++) {
    add(segments.slice(i).join(', '));
  }

  const pinMatch = raw.match(/\b\d{6}\b/);
  if (pinMatch) {
    const pin = pinMatch[0];
    const tail = segments.slice(-2).join(', ');
    add(tail ? `${pin}, ${tail}` : pin);
    add(pin);
  }

  return queries;
}

function dmsToDecimal(deg, min = 0, sec = 0, dir = '') {
  const val = Math.abs(parseFloat(deg)) + (parseFloat(min) || 0) / 60 + (parseFloat(sec) || 0) / 3600;
  const upper = (dir || '').toUpperCase();
  return upper === 'S' || upper === 'W' ? -val : val;
}

function validateLatLon(lat, lon) {
  if (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  ) {
    return { lat, lon };
  }
  return null;
}

export function parseCoordinatesOrLink(input) {
  const text = (input || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
  if (!text) return { error: 'Please enter coordinates or paste a map link.' };

  if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(text)) {
    return {
      error:
        'Short Google Maps links (maps.app.goo.gl) cannot be expanded in the browser. Open the link, copy the full URL from your browser address bar, or copy the "lat, lng" coordinates.',
    };
  }

  // 1. Decimal: comma, space, semicolon, or tab separated
  const plainMatch = text.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\t\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (plainMatch) {
    const valid = validateLatLon(parseFloat(plainMatch[1]), parseFloat(plainMatch[2]));
    if (valid) return valid;
  }

  // 2. Map links: Google !3d...!4d..., @lat,lng, ?q=lat,lng, ?ll=lat,lng, OSM #map=z/lat/lng, mlat/mlon
  const linkPatterns = [
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/,
    /[?&](?:q|ll)=(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/,
    /#map=\d+\/(-?\d{1,2}\.\d+)\/(-?\d{1,3}\.\d+)/,
    /mlat=(-?\d{1,2}\.\d+).*?mlon=(-?\d{1,3}\.\d+)/,
  ];
  for (const re of linkPatterns) {
    const m = text.match(re);
    if (m) {
      const valid = validateLatLon(parseFloat(m[1]), parseFloat(m[2]));
      if (valid) return valid;
    }
  }

  // 3. DMS / DDM with symbols or space-separated (e.g. 8°10'55.1"N 77°25'38.9"E, 8°10.918'N 77°25.648'E, N 8 10 55.1 E 77 25 38.9)
  const normalized = text
    .replace(/[′’‘']/g, "'")
    .replace(/[″”“"]/g, '"')
    .replace(/°/g, '° ');

  const dmsRegex =
    /([NSEW])?\s*(\d{1,3}(?:\.\d+)?)\s*(?:°|\s)\s*(\d{1,2}(?:\.\d+)?)?\s*(?:'|\s)?\s*(\d{1,2}(?:\.\d+)?)?\s*(?:"|\s)?\s*([NSEW])?/gi;
  const parts = [];
  let match;
  while ((match = dmsRegex.exec(normalized)) !== null) {
    if (!match[0].trim()) continue;
    const dir = (match[1] || match[5] || '').toUpperCase();
    if (!dir) continue;
    parts.push({
      val: dmsToDecimal(match[2], match[3], match[4], dir),
      dir,
    });
  }

  if (parts.length >= 2) {
    const latPart = parts.find((p) => p.dir === 'N' || p.dir === 'S') || parts[0];
    const lonPart = parts.find((p) => p.dir === 'E' || p.dir === 'W') || parts[1];
    const valid = validateLatLon(latPart.val, lonPart.val);
    if (valid) return valid;
  }

  return {
    error:
      'Could not parse coordinates. Examples: "8.18197, 77.42747", "8°10\'55.1\\"N 77°25\'38.9\\"E", "8°10.918\'N 77°25.648\'E", or a Google/OSM/Apple Maps URL.',
  };
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getConfidenceTag(item, usedFallbackIndex) {
  const type = (item.type || item.addresstype || '').toLowerCase();
  if (usedFallbackIndex === 0 && ['house', 'building', 'residential', 'premise'].includes(type)) {
    return 'Exact address';
  }
  if (['road', 'street', 'pedestrian', 'residential', 'tertiary', 'secondary', 'primary'].includes(type)) {
    return usedFallbackIndex === 0 ? 'Street' : 'Area / locality';
  }
  if (type === 'postcode' || /^\d{6}$/.test((item.name || '').trim())) {
    return 'PIN code area only';
  }
  return usedFallbackIndex === 0 ? 'Street' : 'Area / locality';
}

export function scoreAndRankResults(results, typedQuery, mapCenter, searchScope, usedFallbackIndex) {
  const tokens = typedQuery
    .toLowerCase()
    .split(/[\s,]+/)
    .filter((t) => t.length > 2);

  const scored = results.map((item) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    const displayLower = (item.display_name || '').toLowerCase();

    let score = 0;
    for (const t of tokens) {
      if (displayLower.includes(t)) score += 15;
    }

    if (mapCenter) {
      const dist = haversineKm(mapCenter.lat, mapCenter.lng, lat, lon);
      if (dist > 50) score -= 25;
      else score += Math.max(0, 10 - dist * 0.2);
    }

    const confidenceTag = getConfidenceTag(item, usedFallbackIndex);
    if (confidenceTag === 'Exact address') score += 20;
    if (confidenceTag === 'Street') score += 10;

    return {
      ...item,
      _score: score,
      confidenceTag,
      isApproximate: confidenceTag === 'Area / locality' || confidenceTag === 'PIN code area only',
    };
  });

  scored.sort((a, b) => b._score - a._score);

  // Filter out results in a clearly different state if India mode is active and we have better matches
  if (searchScope === 'in' && scored.length > 1) {
    const bestScore = scored[0]._score;
    const filtered = scored.filter((r) => r._score >= bestScore - 30);
    return filtered.length > 0 ? filtered : scored;
  }

  return scored;
}
