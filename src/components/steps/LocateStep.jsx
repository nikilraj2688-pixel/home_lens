import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  MapPin,
  Mountain,
  School,
  ShoppingBag,
  Hospital,
  TrainFront,
  ExternalLink,
  Check,
  RotateCcw,
  Plus,
  Minus,
  Loader2,
  AlertCircle,
  Info,
  Crosshair,
  Navigation,
  Link2,
  Copy,
  LocateFixed,
} from 'lucide-react';
import {
  buildFallbackQueries,
  parseCoordinatesOrLink,
  scoreAndRankResults,
} from '../../utils/geocodeUtils';

const CACHE_KEY = 'homelens_geocode_cache_v1';

function loadCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveCache(cache) {
  try {
    const keys = Object.keys(cache);
    if (keys.length > 25) {
      delete cache[keys[0]];
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage errors
  }
}

export default function LocateStep({
  locationData,
  onSelectLocation,
  onConfirmLocation,
  mapillaryToken,
}) {
  const [locatorMode, setLocatorMode] = useState('search'); // 'search' | 'pin' | 'gps' | 'coords'
  const [query, setQuery] = useState(locationData?.query || '');
  const [coordsInput, setCoordsInput] = useState('');
  const [searchScope, setSearchScope] = useState('in'); // 'in' | 'any'
  const [nearMapArea, setNearMapArea] = useState(false);

  const [matches, setMatches] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [fallbackNote, setFallbackNote] = useState('');
  const [copiedCoords, setCopiedCoords] = useState(false);

  const [viewMode, setViewMode] = useState('map'); // 'map' | 'satellite' | 'hybrid' | 'street'
  const [streetPhoto, setStreetPhoto] = useState(null);
  const [streetLoading, setStreetLoading] = useState(false);

  const lastNominatimRef = useRef(0);
  const debounceRef = useRef(null);
  const iframeRef = useRef(null);
  const mapReadyRef = useRef(false);

  const lat = locationData?.lat;
  const lon = locationData?.lon;

  const postToMap = (msg) => {
    iframeRef.current?.contentWindow?.postMessage(msg, '*');
  };

  const waitForNominatimRateLimit = async () => {
    const now = Date.now();
    const waitMs = Math.max(0, 1000 - (now - lastNominatimRef.current));
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    lastNominatimRef.current = Date.now();
  };

  const fetchContextAndSave = async (baseLocation) => {
    onSelectLocation(baseLocation);

    const [elevRes, amenRes] = await Promise.allSettled([
      fetch(
        `https://api.open-meteo.com/v1/elevation?latitude=${baseLocation.lat}&longitude=${baseLocation.lon}`
      ).then((r) => (r.ok ? r.json() : null)),
      fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        body: `[out:json][timeout:10];(
          node["amenity"~"school|hospital|clinic"](around:500,${baseLocation.lat},${baseLocation.lon});
          node["shop"](around:500,${baseLocation.lat},${baseLocation.lon});
          node["public_transport"](around:500,${baseLocation.lat},${baseLocation.lon});
          node["railway"="station"](around:500,${baseLocation.lat},${baseLocation.lon});
        );out count;`,
      }).then((r) => (r.ok ? r.json() : null)),
    ]);

    const elevation =
      elevRes.status === 'fulfilled' && elevRes.value?.elevation?.[0] != null
        ? Math.round(elevRes.value.elevation[0])
        : null;

    let amenities = { total: 0 };
    if (amenRes.status === 'fulfilled' && amenRes.value?.elements?.[0]?.tags) {
      const tags = amenRes.value.elements[0].tags;
      amenities = {
        total: parseInt(tags.total || '0', 10),
        nodes: parseInt(tags.nodes || '0', 10),
      };
    }

    onSelectLocation({
      ...baseLocation,
      elevation,
      amenities,
    });
  };

  const setPinAndReverseGeocode = async (newLat, newLon, zoomLevel = 15, skipMapUpdate = false) => {
    if (
      typeof newLat !== 'number' ||
      typeof newLon !== 'number' ||
      Number.isNaN(newLat) ||
      Number.isNaN(newLon) ||
      newLat < -85 ||
      newLat > 85 ||
      newLon < -180 ||
      newLon > 180
    ) {
      return;
    }

    if (
      searchScope === 'in' &&
      (newLat < 6 || newLat > 37.5 || newLon < 68 || newLon > 98)
    ) {
      setSearchError(
        "That spot is outside India. Switch to 'Anywhere' or choose a place on the map in India."
      );
      if (lat != null && lon != null) {
        postToMap({ type: 'setPin', lat, lng: lon });
      }
      return;
    }

    setSearchError('');
    setFallbackNote('');

    if (!skipMapUpdate) {
      postToMap({ type: 'setPin', lat: newLat, lng: newLon });
      postToMap({ type: 'setView', lat: newLat, lng: newLon, zoom: Math.min(17, zoomLevel) });
    }

    const tempLocation = {
      query: query || `${newLat.toFixed(5)}, ${newLon.toFixed(5)}`,
      displayName: `Pinned location (${newLat.toFixed(5)}, ${newLon.toFixed(5)})`,
      lat: newLat,
      lon: newLon,
      confirmed: false,
      elevation: null,
      amenities: null,
    };
    onSelectLocation(tempLocation);

    try {
      await waitForNominatimRateLimit();
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${newLat}&lon=${newLon}&addressdetails=1`,
        { headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.display_name) {
          tempLocation.displayName = data.display_name;
          tempLocation.query = data.display_name;
        }
      }
    } catch {
      // Keep coordinate label if reverse geocode fails
    }

    await fetchContextAndSave(tempLocation);
  };

  // Listen for messages from /map.html iframe
  useEffect(() => {
    const handleMessage = (event) => {
      const msg = event.data || {};
      if (msg.type === 'ready') {
        mapReadyRef.current = true;
        postToMap({ type: 'setLayer', name: viewMode === 'street' ? 'map' : viewMode });
        postToMap({ type: 'setMode', mode: locatorMode === 'pin' ? 'drop' : 'search' });
        if (lat != null && lon != null) {
          postToMap({ type: 'setPin', lat, lng: lon });
          postToMap({ type: 'setView', lat, lng: lon, zoom: 15 });
        }
      } else if (msg.type === 'pinMoved' && msg.lat != null && msg.lng != null) {
        setPinAndReverseGeocode(msg.lat, msg.lng, 15, true);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [lat, lon, viewMode, locatorMode]);

  // Sync layer changes to iframe
  useEffect(() => {
    if (viewMode !== 'street') {
      postToMap({ type: 'setLayer', name: viewMode });
      setTimeout(() => postToMap({ type: 'refresh' }), 50);
    }
  }, [viewMode]);

  // Sync mode changes to iframe
  useEffect(() => {
    postToMap({ type: 'setMode', mode: locatorMode === 'pin' ? 'drop' : 'search' });
  }, [locatorMode]);

  // Fetch Mapillary street photo if token is provided
  useEffect(() => {
    if (viewMode !== 'street' || lat == null || lon == null) return;
    if (!mapillaryToken) {
      setStreetPhoto(null);
      return;
    }

    let cancelled = false;
    setStreetLoading(true);
    const bbox = `${lon - 0.0015},${lat - 0.0015},${lon + 0.0015},${lat + 0.0015}`;
    fetch(
      `https://graph.mapillary.com/images?access_token=${encodeURIComponent(
        mapillaryToken
      )}&fields=id,thumb_1024_url,captured_at&bbox=${bbox}&limit=1`
    )
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Mapillary error'))))
      .then((data) => {
        if (!cancelled) setStreetPhoto(data?.data?.[0] || null);
      })
      .catch(() => {
        if (!cancelled) setStreetPhoto(null);
      })
      .finally(() => {
        if (!cancelled) setStreetLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [viewMode, lat, lon, mapillaryToken]);

  const selectMatch = async (match, rawQuery = query) => {
    const parsedLat = parseFloat(match.lat);
    const parsedLon = parseFloat(match.lon);
    const zoom = match.isApproximate ? 15 : 16;

    postToMap({ type: 'setPin', lat: parsedLat, lng: parsedLon });
    postToMap({ type: 'setView', lat: parsedLat, lng: parsedLon, zoom });

    await fetchContextAndSave({
      query: rawQuery,
      displayName: match.display_name,
      lat: parsedLat,
      lon: parsedLon,
      confirmed: false,
      elevation: null,
      amenities: null,
      confidenceTag: match.confidenceTag,
      isApproximate: match.isApproximate,
    });
  };

  const performGeocode = async (searchText) => {
    const trimmed = searchText.trim();
    if (!trimmed) return;

    setIsSearching(true);
    setSearchError('');
    setFallbackNote('');
    setMatches([]);

    const cacheKey = `${searchScope}|${nearMapArea ? 'near' : 'all'}|${trimmed.toLowerCase()}`;
    const cache = loadCache();
    if (cache[cacheKey] && !nearMapArea) {
      const cached = cache[cacheKey];
      setMatches(cached.results);
      if (cached.fallbackNote) setFallbackNote(cached.fallbackNote);
      await selectMatch(cached.results[0], trimmed);
      setIsSearching(false);
      return;
    }

    const candidates = buildFallbackQueries(trimmed);
    const countryParam = searchScope === 'in' ? '&countrycodes=in' : '';

    let viewboxParam = '';
    const mapCenter = lat != null && lon != null ? { lat, lng: lon } : null;
    if (nearMapArea && mapCenter) {
      const d = 0.08;
      viewboxParam = `&viewbox=${mapCenter.lng - d},${mapCenter.lat + d},${mapCenter.lng + d},${mapCenter.lat - d}&bounded=1`;
    }

    try {
      let foundResults = null;
      let usedFallbackIndex = 0;

      for (let i = 0; i < candidates.length; i++) {
        const q = candidates[i];
        await waitForNominatimRateLimit();
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1${countryParam}${viewboxParam}&q=${encodeURIComponent(
          q
        )}`;
        const res = await fetch(url, { headers: { Accept: 'application/json' } });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            foundResults = data;
            usedFallbackIndex = i;
            break;
          }
        }
      }

      // Backup geocoder: Photon
      if (!foundResults) {
        const photonQuery = candidates[candidates.length > 1 ? 1 : 0];
        const photonBias =
          nearMapArea && mapCenter ? `&lat=${mapCenter.lat}&lon=${mapCenter.lng}` : '';
        const photonRes = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(photonQuery)}&limit=5${photonBias}`
        );
        if (photonRes.ok) {
          const photonData = await photonRes.json();
          const features = photonData?.features || [];
          if (features.length > 0) {
            foundResults = features.map((f, idx) => {
              const p = f.properties || {};
              const parts = [
                p.name,
                p.street,
                p.city || p.town || p.village,
                p.state,
                p.postcode,
                p.country,
              ].filter(Boolean);
              return {
                place_id: `photon-${idx}`,
                lat: String(f.geometry.coordinates[1]),
                lon: String(f.geometry.coordinates[0]),
                display_name: parts.join(', ') || photonQuery,
                type: p.osm_value || 'locality',
              };
            });
            usedFallbackIndex = 1;
          }
        }
      }

      if (!foundResults || foundResults.length === 0) {
        setSearchError(
          "We couldn't find that exact address. Try a shorter version, or click on the map to drop a pin yourself."
        );
        return;
      }

      const ranked = scoreAndRankResults(
        foundResults,
        trimmed,
        mapCenter,
        searchScope,
        usedFallbackIndex
      );

      let note = '';
      if (usedFallbackIndex > 0) {
        note =
          "Exact address wasn't found—showing the closest matches below. Not the right place? Click the map to drop the pin yourself.";
        setFallbackNote(note);
      }

      cache[cacheKey] = { results: ranked, fallbackNote: note };
      saveCache(cache);

      setMatches(ranked);
      await selectMatch(ranked[0], trimmed);
    } catch {
      setSearchError(
        "We couldn't find that exact address. Try a shorter version, or click on the map to drop a pin yourself."
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleUseCurrentLocation = () => {
    setSearchError('');
    setFallbackNote('');
    if (!navigator.geolocation) {
      setSearchError('Your browser does not support location services.');
      return;
    }
    setIsSearching(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await setPinAndReverseGeocode(pos.coords.latitude, pos.coords.longitude, 18);
        setIsSearching(false);
      },
      (err) => {
        setIsSearching(false);
        if (err.code === err.PERMISSION_DENIED) {
          setSearchError(
            'Location permission was denied. Please allow location access in your browser, or drop a pin on the map.'
          );
        } else {
          setSearchError('Could not get your current location. Try dropping a pin on the map.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleParseCoordsOrLink = async (e) => {
    e.preventDefault();
    setSearchError('');
    setFallbackNote('');
    const parsed = parseCoordinatesOrLink(coordsInput);
    if (parsed.error) {
      setSearchError(parsed.error);
      return;
    }
    setIsSearching(true);
    await setPinAndReverseGeocode(parsed.lat, parsed.lon, 18);
    setIsSearching(false);
  };

  const handleCopyCoords = () => {
    if (lat == null || lon == null) return;
    navigator.clipboard?.writeText(`${lat.toFixed(6)}, ${lon.toFixed(6)}`);
    setCopiedCoords(true);
    setTimeout(() => setCopiedCoords(false), 1800);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-heading text-2xl font-bold text-[#14213D] mb-1">
            Where is the property?
          </h3>
          <p className="text-sm text-[#5C6B8A]">
            How do you want to set the location?
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#FAF6EE] border border-[#14213D]/12 text-xs font-medium">
          <span className="px-2 text-[#5C6B8A]">Search in:</span>
          <button
            type="button"
            onClick={() => setSearchScope('in')}
            className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
              searchScope === 'in' ? 'bg-[#14213D] text-[#FAF6EE]' : 'text-[#5C6B8A]'
            }`}
          >
            India
          </button>
          <button
            type="button"
            onClick={() => setSearchScope('any')}
            className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
              searchScope === 'any' ? 'bg-[#14213D] text-[#FAF6EE]' : 'text-[#5C6B8A]'
            }`}
          >
            Anywhere
          </button>
        </div>
      </div>

      {/* 4-option Manual Locator Tab Bar */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        role="tablist"
        aria-label="How do you want to set the location?"
      >
        {[
          { id: 'search', label: 'Search address', icon: Search },
          { id: 'pin', label: 'Drop a pin', icon: Crosshair },
          { id: 'gps', label: 'Use my location', icon: Navigation },
          { id: 'coords', label: 'Coords / map link', icon: Link2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = locatorMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setLocatorMode(tab.id);
                setSearchError('');
              }}
              className={`flex items-center justify-center gap-2 px-3 py-3 rounded-2xl text-xs sm:text-sm font-semibold border transition-all cursor-pointer ${
                active
                  ? 'bg-[#14213D] text-[#FAF6EE] border-[#14213D] shadow-sm'
                  : 'bg-[#FAF6EE]/80 text-[#14213D] border-[#14213D]/12 hover:bg-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#C8A24A]' : 'text-[#5C6B8A]'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mode 1: Search Address */}
      {locatorMode === 'search' && (
        <div className="space-y-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (debounceRef.current) clearTimeout(debounceRef.current);
              debounceRef.current = setTimeout(() => performGeocode(query), 200);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#5C6B8A] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                aria-label="Property address"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., Vadakankulam, Tirunelveli, Tamil Nadu 627116"
                className="w-full rounded-full bg-white border border-[#14213D]/15 pl-11 pr-4 py-3 text-sm sm:text-base text-[#14213D] shadow-xs"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching || !query.trim()}
              className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-[#14213D] text-[#FAF6EE] font-semibold text-sm sm:text-base shadow-sm hover:-translate-y-0.5 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#C8A24A]" />
                  <span>Locating…</span>
                </>
              ) : (
                <>
                  <MapPin className="w-4 h-4 text-[#C8A24A]" />
                  <span>Locate</span>
                </>
              )}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 px-2">
            <p className="text-xs text-[#5C6B8A]">
              Tip: use area, city, state and PIN code, for example &apos;Vadakankulam, Tirunelveli,
              Tamil Nadu 627116&apos;.
            </p>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#14213D] cursor-pointer">
              <input
                type="checkbox"
                checked={nearMapArea}
                onChange={(e) => setNearMapArea(e.target.checked)}
                className="rounded accent-[#14213D]"
              />
              Search near map area
            </label>
          </div>
        </div>
      )}

      {/* Mode 2: Drop a pin */}
      {locatorMode === 'pin' && (
        <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#C8A24A]/40 text-sm text-[#14213D] flex items-center gap-3">
          <Crosshair className="w-5 h-5 text-[#C8A24A] shrink-0" />
          <span>
            Click or tap anywhere on the map below to drop the pin, or drag the existing pin to
            fine-tune it.
          </span>
        </div>
      )}

      {/* Mode 3: Use my current location */}
      {locatorMode === 'gps' && (
        <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#14213D]/12 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-sm text-[#14213D]">
            Use your device&apos;s high-accuracy GPS to pin your current location.
          </p>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isSearching}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#14213D] text-[#FAF6EE] text-sm font-semibold cursor-pointer shrink-0"
          >
            {isSearching ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#C8A24A]" />
            ) : (
              <Navigation className="w-4 h-4 text-[#C8A24A]" />
            )}
            Detect my location
          </button>
        </div>
      )}

      {/* Mode 4: Coordinates or map link */}
      {locatorMode === 'coords' && (
        <form onSubmit={handleParseCoordsOrLink} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            aria-label="Coordinates or map link"
            value={coordsInput}
            onChange={(e) => setCoordsInput(e.target.value)}
            placeholder='Paste "8.3012, 77.6123" or a Google / OSM / Apple Maps URL'
            className="flex-1 rounded-full bg-white border border-[#14213D]/15 px-5 py-3 text-sm text-[#14213D]"
          />
          <button
            type="submit"
            disabled={isSearching || !coordsInput.trim()}
            className="px-6 py-3 rounded-full bg-[#14213D] text-[#FAF6EE] text-sm font-semibold cursor-pointer"
          >
            Pin location
          </button>
        </form>
      )}

      {fallbackNote && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-sm flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
          <span>{fallbackNote}</span>
        </div>
      )}

      {searchError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
          <span>{searchError}</span>
        </div>
      )}

      {/* Ranked Result List */}
      {matches.length > 0 && (
        <div className="p-4 rounded-2xl bg-white/85 border border-[#14213D]/10 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#5C6B8A]">
            Matching locations — select one or click the map:
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {matches.map((m) => {
              const selected = locationData?.displayName === m.display_name;
              return (
                <button
                  key={m.place_id}
                  type="button"
                  onClick={() => selectMatch(m)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#14213D] text-[#FAF6EE]'
                      : 'hover:bg-[#FAF6EE] text-[#14213D]'
                  }`}
                >
                  <span className="truncate">{m.display_name}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                      selected
                        ? 'bg-[#C8A24A] text-[#14213D]'
                        : 'bg-[#FAF6EE] border border-[#14213D]/15 text-[#5C6B8A]'
                    }`}
                  >
                    {m.confidenceTag}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Resolved Address & Confirmation */}
      {locationData?.displayName && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF6EE] border border-[#C8A24A]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#C8A24A]">
                Resolved Address
              </p>
              {locationData.isApproximate && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-semibold">
                  Approximate — drag pin to adjust
                </span>
              )}
            </div>
            <p className="text-sm sm:text-base font-medium text-[#14213D]">
              {locationData.displayName}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!locationData.confirmed ? (
              <>
                <button
                  type="button"
                  onClick={() => onConfirmLocation(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-emerald-700 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-800 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Confirm this location
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onConfirmLocation(false);
                    setQuery('');
                    postToMap({ type: 'resetMap' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#14213D]/15 text-[#14213D] text-xs sm:text-sm font-medium hover:bg-[#14213D]/5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset map
                </button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-100 text-emerald-900 text-xs sm:text-sm font-semibold">
                <Check className="w-4 h-4" />
                Location confirmed
              </span>
            )}
          </div>
        </div>
      )}

      {/* Map / Satellite / Hybrid / Street View Panel */}
      <div className="rounded-2xl overflow-hidden border border-[#14213D]/12 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#FAF6EE]/80 border-b border-[#14213D]/10">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Map layer">
            {[
              { id: 'map', label: 'Map' },
              { id: 'satellite', label: 'Satellite' },
              { id: 'hybrid', label: 'Hybrid' },
              { id: 'street', label: 'Street photo' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={viewMode === tab.id}
                onClick={() => setViewMode(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  viewMode === tab.id
                    ? 'bg-[#14213D] text-[#FAF6EE]'
                    : 'text-[#5C6B8A] hover:text-[#14213D] hover:bg-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {viewMode !== 'street' && (
            <div className="flex items-center gap-1.5">
              {lat != null && lon != null && (
                <button
                  type="button"
                  onClick={() => postToMap({ type: 'setView', lat, lng: lon, zoom: 15 })}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#14213D]/12 text-xs font-medium text-[#14213D] hover:bg-[#FAF6EE] cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5 text-[#C8A24A]" />
                  Recenter
                </button>
              )}
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => postToMap({ type: 'zoomIn' })}
                className="p-1.5 rounded-lg bg-white border border-[#14213D]/12 text-[#14213D] hover:bg-[#FAF6EE] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => postToMap({ type: 'zoomOut' })}
                className="p-1.5 rounded-lg bg-white border border-[#14213D]/12 text-[#14213D] hover:bg-[#FAF6EE] cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          {viewMode === 'street' && (
            <div className="h-[420px] flex flex-col items-center justify-center p-6 text-center bg-[#FAF6EE]/50">
              {streetLoading ? (
                <div className="flex items-center gap-2 text-sm text-[#5C6B8A]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Looking for nearby street-level imagery…</span>
                </div>
              ) : streetPhoto?.thumb_1024_url ? (
                <img
                  src={streetPhoto.thumb_1024_url}
                  alt="Nearest Mapillary street-level view"
                  className="w-full h-full object-cover rounded-xl"
                />
              ) : (
                <div className="max-w-sm space-y-3">
                  <p className="text-sm font-medium text-[#14213D]">
                    No street-level photo available here
                  </p>
                  <p className="text-xs text-[#5C6B8A]">
                    {mapillaryToken
                      ? 'Mapillary has no coverage near this pin.'
                      : 'Add an optional free Mapillary token in Settings to enable street-level photos.'}
                  </p>
                  {lat != null && lon != null && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#14213D]/15 text-xs font-semibold text-[#14213D] hover:bg-[#FAF6EE]"
                    >
                      Open in OpenStreetMap <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          <div className={viewMode === 'street' ? 'hidden' : 'relative'}>
            <iframe
              ref={iframeRef}
              src="/map.html"
              title="Property location map"
              style={{ width: '100%', height: '420px', border: 0 }}
            />
          </div>
        </div>

        <div className="px-4 py-2.5 bg-[#FAF6EE]/60 border-t border-[#14213D]/10 text-xs text-[#5C6B8A] flex flex-wrap items-center justify-between gap-2">
          <span>Switch to Satellite and click your building for the most accurate spot.</span>
          {lat != null && lon != null && (
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] text-[#14213D]">
                {lat.toFixed(6)}, {lon.toFixed(6)}
              </span>
              <button
                type="button"
                onClick={handleCopyCoords}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#14213D]/15 text-[11px] font-medium text-[#14213D] hover:bg-[#FAF6EE] cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                {copiedCoords ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Friendly Context Chips */}
      {locationData?.lat != null && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {locationData.elevation != null && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#14213D]/10 text-xs font-medium text-[#14213D]">
                <Mountain className="w-3.5 h-3.5 text-[#C8A24A]" />
                Elevation: {locationData.elevation} m
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#14213D]/10 text-xs font-medium text-[#14213D]">
              <School className="w-3.5 h-3.5 text-[#C8A24A]" />
              <ShoppingBag className="w-3.5 h-3.5 text-[#C8A24A]" />
              <Hospital className="w-3.5 h-3.5 text-[#C8A24A]" />
              <TrainFront className="w-3.5 h-3.5 text-[#C8A24A]" />
              {locationData.amenities
                ? `${locationData.amenities.total} nearby amenities (500m)`
                : 'Checking nearby amenities…'}
            </span>
          </div>
          <p className="text-xs text-[#5C6B8A]">
            Map, elevation, and amenity data are for context only and do not affect condition scores.
          </p>
        </div>
      )}
    </div>
  );
}
