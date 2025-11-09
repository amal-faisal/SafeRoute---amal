const MAPBOX_TOKEN = process.env.VITE_MAPBOX_TOKEN;
const OVERPASS_API_URL = process.env.OVERPASS_API_URL || 'https://overpass-api.de/api/interpreter';
const FOURSQUARE_API_KEY = process.env.FOURSQUARE_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const X_BEARER_TOKEN = process.env.X_BEARER_TOKEN;

const INCIDENT_KEYWORDS = [
  { word: 'shooting', weight: 6 },
  { word: 'shots fired', weight: 6 },
  { word: 'shot', weight: 4 },
  { word: 'gunfire', weight: 5 },
  { word: 'gun', weight: 3 },
  { word: '#shooting', weight: 6 },
  { word: 'stabbing', weight: 5 },
  { word: 'stabbed', weight: 5 },
  { word: '#stabbing', weight: 5 },
  { word: 'assault', weight: 4 },
  { word: 'fight', weight: 2 },
  { word: 'brawl', weight: 2 },
  { word: 'robbery', weight: 4 },
  { word: 'robbed', weight: 4 },
  { word: 'mugging', weight: 4 },
  { word: 'carjacking', weight: 4 },
  { word: 'kidnapping', weight: 5 },
  { word: 'police', weight: 2 },
  { word: 'sirens', weight: 2 },
  { word: 'crime', weight: 1 }
];

const SOCIAL_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const socialSignalCache = new Map();

function segmentMidpoint(segment) {
  const [lng1, lat1] = segment.start;
  const [lng2, lat2] = segment.end;
  return [(lng1 + lng2) / 2, (lat1 + lat2) / 2];
}

async function generateAISummary(route, timeOfDay, safetyLevel) {
  try {
    console.log('🤖 Generating AI summary...');
    console.log('Route data:', {
      duration: route.duration,
      distance: route.distance,
      safetyScore: route.safetyScore,
      safetyLevel: route.safetyLevel
    });

    const durationMinutes = Math.round(route.duration / 60);
    const distanceKm = (route.distance / 1000).toFixed(2);
    const isNight = isNightTime(timeOfDay);

  const incidentSummary = route.socialSignals?.incidentSummary || 'No recent safety-related posts detected on X across the expanded search tiers.';

    const prompt = `You are a friendly safety advisor for a walking route app. Based on these route details, give a brief, friendly 2-3 sentence safety summary:

Route: ${durationMinutes} min walk, ${distanceKm} km
Safety Score: ${route.safetyScore}/100
Safety Level: ${route.safetyLevel}
Time of Day: ${isNight ? 'Night (after 8pm or before 6am)' : 'Daytime'}
User Preference: ${safetyLevel}
Recent Social Reports: ${incidentSummary}

Focus on: Provide an overall safety assessment for this route. Highlight one key safety concern or hazard to be aware of. Include one quick tip for staying safe (if relevant).
Keep it conversational, reassuring, and friendly. Avoid bullet points or lists. Do not start your sentences with the word "Okay"`;


    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 150,
          }
        })
      }
    );

    const data = await response.json();

    if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
      const aiText = data.candidates[0].content.parts[0].text.trim();
      console.log('✨ AI Generated text:', aiText);
      return appendSocialSignalsToExplanation(aiText, route.socialSignals);
    }

    // Fallback if API fails
    return appendSocialSignalsToExplanation(
      generateExplanation(route, route.safetyScore, getSafetyWeight(safetyLevel)),
      route.socialSignals
    );

  } catch (error) {
    // Fallback to original explanation
    return appendSocialSignalsToExplanation(
      generateExplanation(route, route.safetyScore, getSafetyWeight(safetyLevel)),
      route.socialSignals
    );
  }
}

async function calculateSafeRoute({ origin, destination, safetyLevel, timeOfDay }) {
  // Calculate straight-line distance to check if it's walkable
  const distance = calculateDistance(origin, destination);
  console.log(`Straight-line distance between points: ${(distance / 1000).toFixed(2)} km`);

  // Check if distance is too far for walking (more than 50km is unrealistic for walking)
  if (distance > 50000) { // More than 50km
    const distanceKm = (distance / 1000).toFixed(1);
    throw new Error(`DISTANCE_TOO_FAR:${distanceKm}`);
  }

  // Always request alternative routes from Mapbox
  const mapboxUrl = `https://api.mapbox.com/directions/v5/mapbox/walking/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?geometries=geojson&overview=full&alternatives=true&steps=true&access_token=${MAPBOX_TOKEN}`;

  console.log('Requesting alternative routes from Mapbox');

  const response = await fetch(mapboxUrl);
  const data = await response.json();

  if (!data.routes || data.routes.length === 0) {
    throw new Error('No route found');
  }

  console.log(`Found ${Math.max(0, data.routes.length - 1)} alternative routes from Mapbox`);

  // Apply safety scoring to all routes
  const safetyWeight = getSafetyWeight(safetyLevel);
  const scoredRoutes = await Promise.all(
    data.routes.map((route, index) => scoreRouteForSafety(route, timeOfDay, safetyWeight, index))
  );

  // If Mapbox returns fewer than 2 routes, synthesize a lightweight alternative
  if (scoredRoutes.length < 2) {
    console.log('Attempting to synthesize a lightweight alternate route');
    const syntheticRoute = await generateSyntheticAlternative({
      origin,
      destination,
      baseRoute: data.routes[0],
      timeOfDay,
      safetyWeight,
      nextIndex: scoredRoutes.length
    });

    if (syntheticRoute) {
      scoredRoutes.push(syntheticRoute);
      console.log('Synthetic alternate route generated successfully');
    } else {
      console.log('Unable to generate a synthetic alternate route');
    }
  }

  // Sort routes based on safety level preference
  let sortedRoutes;
  if (safetyLevel === 'safest') {
    // Prioritize safety score
    sortedRoutes = scoredRoutes.sort((a, b) => b.safetyScore - a.safetyScore);
  } else if (safetyLevel === 'fastest') {
    // Prioritize duration
    sortedRoutes = scoredRoutes.sort((a, b) => a.duration - b.duration);
  } else {
    // Balanced: combine safety and duration
    sortedRoutes = scoredRoutes.sort((a, b) => {
      const scoreA = (a.safetyScore / 100) * 0.5 + (1 - (a.duration / Math.max(...scoredRoutes.map(r => r.duration)))) * 0.5;
      const scoreB = (b.safetyScore / 100) * 0.5 + (1 - (b.duration / Math.max(...scoredRoutes.map(r => r.duration)))) * 0.5;
      return scoreB - scoreA;
    });
  }

  // Ensure synthetic fallback routes always come last
  const realRoutes = sortedRoutes.filter(route => !route.isSynthetic);
  const syntheticRoutes = sortedRoutes.filter(route => route.isSynthetic);
  const orderedRoutes = [...realRoutes, ...syntheticRoutes];

  // Generate AI explanations for ALL routes (not just primary)
  await Promise.all(
    orderedRoutes.map(async (route, index) => {
      const aiExplanation = await generateAISummary(route, timeOfDay, safetyLevel);
      route.explanation = aiExplanation;
      route.features[0].properties.explanation = aiExplanation;
    })
  );

  // Return all routes with the primary route first
  return {
    primaryRoute: orderedRoutes[0],
    alternativeRoutes: orderedRoutes.slice(1),
    totalRoutes: orderedRoutes.length
  };
}

function getSafetyWeight(level) {
  const weights = {
    fastest: 0.2,
    balanced: 0.5,
    safest: 0.9
  };
  return weights[level] || weights.balanced;
}

// Calculate distance between two points using Haversine formula
function calculateDistance(point1, point2) {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = point1.lat * Math.PI / 180;
  const φ2 = point2.lat * Math.PI / 180;
  const Δφ = (point2.lat - point1.lat) * Math.PI / 180;
  const Δλ = (point2.lng - point1.lng) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) *
    Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

async function scoreRouteForSafety(route, timeOfDay, safetyWeight, routeIndex = 0) {
  let totalSafetyScore = 100;
  const coordinates = route.geometry.coordinates;

  let litSegments = 0;
  let unlitSegments = 0;

  // Score based on route characteristics
  for (let i = 0; i < coordinates.length - 1; i += 100) {
    const segment = {
      start: coordinates[i],
      end: coordinates[i + 1]
    };

    // Check lighting (mock data - replace with real OSM data later)
    const hasLighting = await checkLighting(segment);
    console.log('Segment', i, 'hasLighting =', hasLighting);

    if (hasLighting) litSegments++;
    else unlitSegments++;

    // Check nearby POIs (mock data - replace with Places API later)
    const nearbyPOIs = await getNearbyPOIs(segment);
    console.log('Segment', i, 'nearbyPOIs =', nearbyPOIs);
    totalSafetyScore += nearbyPOIs * 2;

    // Check crime data (mock data - replace with real crime API later)
    const crimeScore = await getCrimeScore(segment);
    totalSafetyScore -= crimeScore;
  }

  let socialSignals;
  try {
    socialSignals = await fetchSocialSignals(route);
    const socialPenalty = socialSignals.scorePenalty || 0;
    totalSafetyScore -= socialPenalty;
  } catch (error) {
    console.warn('Social signal enrichment failed:', error.message);
    socialSignals = {
      incidents: [],
      totalWeight: 0,
      scorePenalty: 0,
      incidentSummary: 'Social signal enrichment is unavailable at the moment.'
    };
  }

  // Apply safety weight
  const totalSegments = litSegments + unlitSegments;

if (totalSegments > 0 && isNightTime(timeOfDay)) {
  const darknessRatio = unlitSegments / totalSegments; // 0 → 1

  // Non-linear: small penalty when only a bit dark,
  // big penalty when mostly dark
  const maxLightingPenalty = 30; // tune this number
  const lightingPenalty = Math.pow(darknessRatio, 2) * maxLightingPenalty;
  // e.g. 0.2^2 * 30 = 1.2, 0.8^2 * 30 = 19.2

  totalSafetyScore -= lightingPenalty;
}

  const adjustedScore = Math.max(0, Math.min(100, totalSafetyScore));

  return {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      geometry: route.geometry,
      properties: {
        duration: route.duration,
        distance: route.distance,
        safetyScore: adjustedScore,
        safetyLevel: getSafetyLevel(adjustedScore),

        explanation: generateExplanation(route, adjustedScore, safetyWeight),
        litSegments,
        unlitSegments,
        // explanation: generateExplanation(route, adjustedScore, safetyWeight),
        routeIndex: routeIndex,
        socialSignals
      }
    }],
    safetyScore: adjustedScore,
    duration: route.duration,
    distance: route.distance,
    safetyLevel: getSafetyLevel(adjustedScore),

    explanation: generateExplanation(route, adjustedScore, safetyWeight),
    litSegments,
    unlitSegments,
    // explanation: generateExplanation(route, adjustedScore, safetyWeight),
    routeIndex: routeIndex,
    socialSignals
  };
}

function isNightTime(hour) {
  return hour >= 20 || hour <= 6;
}

async function checkLighting(segment) {
  const [lng1, lat1] = segment.start;
  const [lng2, lat2] = segment.end;

  // Overpass uses (south,west,north,east)
  const south = Math.min(lat1, lat2);
  const north = Math.max(lat1, lat2);
  const west = Math.min(lng1, lng2);
  const east = Math.max(lng1, lng2);

  const padding = 0.001;
  const bbox = [
    south - padding,
    west - padding,
    north + padding,
    east + padding
  ];

  const query = `
    [out:json][timeout:10];
    (
      way["highway"]["lit"](${bbox[0]},${bbox[1]},${bbox[2]},${bbox[3]});
      node["highway"="street_lamp"](${bbox[0]},${bbox[1]},${bbox[2]},${bbox[3]});
    );
    out 1;
  `;

  console.log('checkLighting -> bbox', bbox);

  const response = await fetch(OVERPASS_API_URL, {
    method: 'POST',
    body: query
  });

  if (!response.ok) {
    console.error('Overpass lighting ERROR, assuming lit:', await response.text());
    return true; // fallback
  }

  const data = await response.json();
  const lit = Array.isArray(data.elements) && data.elements.length > 0;

  console.log('checkLighting -> lit?', lit, 'for bbox', bbox);

  return lit;
  // const [lng1, lat1] = segment.start;
  // const [lng2, lat2] = segment.end;

  // // Overpass uses (south,west,north,east)
  // const south = Math.min(lat1, lat2);
  // const north = Math.max(lat1, lat2);
  // const west = Math.min(lng1, lng2);
  // const east = Math.max(lng1, lng2);

  // const padding = 0.0005;
  // const bbox = [
  //   south - padding,
  //   west - padding,
  //   north + padding,
  //   east + padding
  // ];

  // const query = `
  //   [out:json][timeout:10];
  //   (
  //     way["highway"]["lit"](${bbox[0]},${bbox[1]},${bbox[2]},${bbox[3]});
  //     node["highway"="street_lamp"](${bbox[0]},${bbox[1]},${bbox[2]},${bbox[3]});
  //   );
  //   out 1;
  // `;

  // console.log('checkLighting -> bbox', bbox);

  // const response = await fetch(OVERPASS_API_URL, {
  //   method: 'POST',
  //   body: query
  // });

  // if (!response.ok) {
  //   console.error('Overpass lighting ERROR, assuming lit:', await response.text());
  //   return true; // fallback
  // }

  // const data = await response.json();
  // const lit = Array.isArray(data.elements) && data.elements.length > 0;

  // console.log('checkLighting -> lit?', lit, 'for bbox', bbox);

  // return lit;
}

async function getNearbyPOIs(segment) {
  return Math.floor(Math.random() * 5);
  //  if (!FOURSQUARE_API_KEY) {
  //   console.warn('FOURSQUARE_API_KEY not set, using mock POIs');
  //   return Math.floor(Math.random() * 5);
  // }

  // const [lng, lat] = segmentMidpoint(segment);

  // const url = new URL('https://api.foursquare.com/v3/places/nearby');
  // url.searchParams.set('ll', `${lat},${lng}`);   // lat,lon
  // url.searchParams.set('radius', '500');         // bump to 500m to be less strict
  // // url.searchParams.set('open_now', 'true');   // TEMP: comment this out to see *any* places
  // url.searchParams.set('limit', '20');

  // try {
  //   const response = await fetch(url.toString(), {
  //     headers: {
  //       Authorization: FOURSQUARE_API_KEY,
  //       Accept: 'application/json',
  //     },
  //   });

  //   const text = await response.text();
  //   console.log('Foursquare status:', response.status);

  //   if (!response.ok) {
  //     console.error('Foursquare POI error body:', text.slice(0, 200));
  //     // fallback: random-ish so scoring still varies
  //     return Math.floor(Math.random() * 5);
  //   }

  //   let data;
  //   try {
  //     data = JSON.parse(text);
  //   } catch (e) {
  //     console.error('Foursquare JSON parse error:', e);
  //     return Math.floor(Math.random() * 5);
  //   }

  //   const count = Array.isArray(data.results) ? data.results.length : 0;
  //   console.log('Foursquare places count near segment:', count);

  //   // 0–5 scale for your scoring
  //   return Math.min(count, 5);
  // } catch (err) {
  //   console.error('Foursquare POI fetch failed:', err);
  //   // network-level failure → use random fallback so route still feels “alive”
  //   return Math.floor(Math.random() * 5);
  // }
}

async function getCrimeScore(segment) {
  // TODO: Query crime database (NYC Open Data, SpotCrime, etc.)
  // For now, mock data: 0-10 crime incidents
  return Math.floor(Math.random() * 10);
}

function getSafetyLevel(score) {
  if (score >= 80) return 'High';
  if (score >= 60) return 'Medium';
  return 'Low';
}

function generateExplanation(route, safetyScore, safetyWeight) {
  const durationMinutes = Math.round(route.duration / 60);
  const distanceKm = (route.distance / 1000).toFixed(2);
  const safetyRating = getSafetyLevel(safetyScore);

  let explanation = `This route takes ${durationMinutes} minutes (${distanceKm} km) and has a ${safetyRating} safety rating`;

  if (safetyWeight >= 0.8) {
    explanation += '. It prioritizes well-lit main roads and areas with active businesses.';
  } else if (safetyWeight >= 0.4) {
    explanation += '. It balances speed and safety considerations.';
  } else {
    explanation += '. This is the fastest route available.';
  }

  return explanation;
}

function appendSocialSignalsToExplanation(explanation, socialSignals) {
  if (!socialSignals) {
    return explanation;
  }

  const incidents = Array.isArray(socialSignals.incidents) ? socialSignals.incidents : [];
  const summary = socialSignals.incidentSummary;

  if (incidents.length === 0) {
    const noIncidentMessage = summary || 'No recent safety-related posts detected on X across the expanded search tiers.';
    if (explanation.includes(noIncidentMessage)) {
      return explanation;
    }
    return `${explanation} ${noIncidentMessage}`.trim();
  }

  if (!summary) {
    return explanation;
  }

  if (explanation.includes(summary)) {
    return explanation;
  }

  return `${explanation} ${summary}`.trim();
}

async function fetchSocialSignals(route) {
  const coordinates = route?.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    return {
      incidents: [],
      totalWeight: 0,
      scorePenalty: 0,
      incidentSummary: 'Route geometry unavailable for social signal lookup.'
    };
  }

  if (!X_BEARER_TOKEN) {
    return {
      incidents: [],
      totalWeight: 0,
      scorePenalty: 0,
      incidentSummary: 'X social signal lookup skipped (missing API token).'
    };
  }

  const streetNames = extractStreetNames(route);
  const incidentPart = buildIncidentQuery();
  const streetPart = buildStreetQuery(streetNames);

  const context = computeRouteGeoContext(coordinates);
  if (!context) {
    return {
      incidents: [],
      totalWeight: 0,
      scorePenalty: 0,
      incidentSummary: 'Unable to determine search area for social signals.'
    };
  }

  const streetKey = streetNames.slice(0, 12).join('|') || 'none';
  const cacheKey = `${context.cacheKey}|${streetKey}`;
  const cached = socialSignalCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < SOCIAL_CACHE_TTL) {
    return cached.data;
  }

  const commonFilters = '-is:retweet lang:en';
  const fallbackFilters = 'has:geo place_country:US';
  const queryModes = new Set();
  let usedFallback = false;
  let aggregatedData = null;
  let placeText = null;

  const mergeIntoAggregate = (payload) => {
    if (!payload) {
      return;
    }
    aggregatedData = aggregatedData ? mergeTweetResults(aggregatedData, payload) : payload;
  };

  const normaliseSpaces = (value) => value.replace(/\s+/g, ' ').trim();

  const runGeoQuery = async (baseQuery) => {
    if (!baseQuery) {
      return null;
    }

    if (context.geoQuery) {
      const geoQuery = normaliseSpaces(`${baseQuery} ${context.geoQuery} ${commonFilters}`);
      try {
        const response = await executeTweetSearch(geoQuery);
        queryModes.add('point-radius');
        mergeIntoAggregate(response);
        return response;
      } catch (error) {
        if (!shouldFallbackToBoundingBox(error)) {
          throw error;
        }

        const fallbackQuery = normaliseSpaces(`${baseQuery} ${fallbackFilters} ${commonFilters}`);
        const fallbackResponse = await executeTweetSearch(fallbackQuery);
        queryModes.add('bounding-box');
        usedFallback = true;
        mergeIntoAggregate(fallbackResponse);
        return fallbackResponse;
      }
    }

    const fallbackQuery = normaliseSpaces(`${baseQuery} ${fallbackFilters} ${commonFilters}`);
    const fallbackResponse = await executeTweetSearch(fallbackQuery);
    queryModes.add('bounding-box');
    usedFallback = true;
    mergeIntoAggregate(fallbackResponse);
    return fallbackResponse;
  };

  await runGeoQuery(incidentPart);

  if ((aggregatedData?.data?.length || 0) < 10 && streetPart) {
    await runGeoQuery(`${incidentPart} (${streetPart})`);
  }

  if ((aggregatedData?.data?.length || 0) < 10) {
    placeText = await reverseGeocodeToPlaceText(context.center);
    if (placeText) {
      const cityQuery = normaliseSpaces(`${incidentPart} (${placeText}) ${commonFilters}`);
      try {
        const cityResponse = await executeTweetSearch(cityQuery);
        queryModes.add('text-fallback');
        mergeIntoAggregate(cityResponse);
      } catch (error) {
        console.warn('City-level social signal lookup failed:', error.message);
      }
    }
  }

  const data = aggregatedData || { data: [], includes: {} };
  const placesById = buildPlaceLookup(data.includes);
  const shouldFilterByBounds = (usedFallback || queryModes.has('bounding-box')) && context.bounds;
  const incidents = [];

  if (Array.isArray(data.data)) {
    for (const tweet of data.data) {
      if (!tweet?.text) {
        continue;
      }

      const keywordMatches = matchIncidentKeywords(tweet.text);
      if (keywordMatches.length === 0) {
        continue;
      }

      const place = tweet.geo?.place_id ? placesById.get(tweet.geo.place_id) : null;
      if (shouldFilterByBounds && !isTweetWithinBounds(tweet, place, context.bounds)) {
        continue;
      }

      const createdAt = tweet.created_at ? new Date(tweet.created_at) : null;
      const hoursAgo = createdAt ? Math.abs(Date.now() - createdAt.getTime()) / (1000 * 60 * 60) : null;
      const freshnessMultiplier = hoursAgo === null ? 0.8 : Math.max(0.2, 1 - (hoursAgo / 24));
      const baseWeight = keywordMatches.reduce((acc, item) => acc + item.weight, 0);
      const severity = baseWeight * freshnessMultiplier;

      let placeName = null;
      if (place?.full_name) {
        placeName = place.full_name;
      } else if (place?.name) {
        placeName = place.name;
      }

      incidents.push({
        id: tweet.id,
        text: tweet.text,
        createdAt: tweet.created_at || null,
        keywords: keywordMatches.map(item => item.word),
        severity,
        placeName,
        hoursAgo,
        url: buildTweetUrl(tweet.id)
      });
    }
  }

  if (incidents.length === 0) {
    const result = {
      incidents: [],
      totalWeight: 0,
      scorePenalty: 0,
      incidentSummary: 'No recent safety-related posts detected on X within the expanded search tiers.'
    };

    socialSignalCache.set(cacheKey, { timestamp: Date.now(), data: result });
    return result;
  }

  incidents.sort((a, b) => b.severity - a.severity);

  const totalWeight = incidents.reduce((acc, incident) => acc + incident.severity, 0);
  const scorePenalty = Math.min(Math.round(totalWeight), 25);

  const summarySnippets = incidents.slice(0, 2).map(incident => {
    const when = incident.createdAt ? formatRelativeTime(incident.createdAt) : 'recently';
    const locationLabel = incident.placeName ? `${incident.placeName}: ` : '';
    return `${locationLabel}${incident.keywords.join(', ')} reported ${when}`;
  });

  const incidentSummary = summarySnippets.length > 0
    ? `Recent social reports: ${summarySnippets.join('; ')}.`
    : 'Recent social reports mention potential incidents nearby.';

  const queryModesList = Array.from(queryModes);
  const primaryMode = queryModesList.length === 1 ? queryModesList[0] : (queryModesList.length === 0 ? 'none' : 'mixed');

  const result = {
    incidents,
    totalWeight,
    scorePenalty,
    incidentSummary,
    searchArea: {
      center: context.center,
      radiusMiles: context.radiusMiles
    },
    streetNames,
    queryMode: primaryMode,
    queryModes: queryModesList,
    placeContext: placeText
  };

  socialSignalCache.set(cacheKey, { timestamp: Date.now(), data: result });
  return result;
}

function mergeTweetResults(primary, secondary) {
  if (!primary) {
    return secondary;
  }

  if (!secondary) {
    return primary;
  }

  const merged = {
    data: [],
    includes: mergeIncludes(primary.includes, secondary.includes),
    meta: { ...(primary.meta || {}) }
  };

  const seen = new Set();
  for (const source of [primary.data, secondary.data]) {
    for (const tweet of source || []) {
      if (!tweet?.id) {
        continue;
      }
      if (seen.has(tweet.id)) {
        continue;
      }
      seen.add(tweet.id);
      merged.data.push(tweet);
    }
  }

  const primaryCount = primary.meta?.result_count || merged.data.length;
  const secondaryCount = secondary.meta?.result_count || 0;
  merged.meta.result_count = primaryCount + secondaryCount;

  return { ...primary, ...merged };
}

function mergeIncludes(base = {}, extra = {}) {
  const result = { ...base };

  for (const key of Object.keys(extra || {})) {
    const existing = Array.isArray(result[key]) ? [...result[key]] : [];
    const seen = new Set(existing.map(item => (item && typeof item === 'object' && item.id ? item.id : JSON.stringify(item))));

    for (const item of extra[key] || []) {
      const identifier = item && typeof item === 'object' && item.id ? item.id : JSON.stringify(item);
      if (seen.has(identifier)) {
        continue;
      }
      seen.add(identifier);
      existing.push(item);
    }

    result[key] = existing;
  }

  return result;
}

function buildTweetUrl(tweetId) {
  if (!tweetId) {
    return null;
  }

  return `https://x.com/i/web/status/${tweetId}`;
}

function buildPlaceLookup(includes = {}) {
  const map = new Map();
  if (!includes || typeof includes !== 'object') {
    return map;
  }

  const places = includes.places;
  if (Array.isArray(places)) {
    for (const place of places) {
      if (place?.id) {
        map.set(place.id, place);
      }
    }
  }

  return map;
}

async function reverseGeocodeToPlaceText(center) {
  if (!center || typeof center.lat !== 'number' || typeof center.lng !== 'number') {
    return null;
  }

  if (!MAPBOX_TOKEN) {
    return null;
  }

  try {
    const url = new URL(`https://api.mapbox.com/geocoding/v5/mapbox.places/${center.lng},${center.lat}.json`);
    url.searchParams.set('types', 'neighborhood,locality,place,region');
    url.searchParams.set('limit', '3');
    url.searchParams.set('language', 'en');
    url.searchParams.set('access_token', MAPBOX_TOKEN);

    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const names = (data?.features || [])
      .map(feature => feature?.text)
      .filter(Boolean);

    if (!names.length) {
      return null;
    }

    const unique = Array.from(new Set(names.map(name => name.replace(/"/g, ''))));
    const tokens = unique.slice(0, 3).map(name => `"${name}"`);
    return tokens.join(' OR ');
  } catch (error) {
    console.warn('Reverse geocode lookup failed:', error.message);
    return null;
  }
}

async function executeTweetSearch(queryString) {
  const url = new URL('https://api.twitter.com/2/tweets/search/recent');
  const trimmedQuery = queryString.trim();
  url.searchParams.set('query', trimmedQuery);
  url.searchParams.set('max_results', '100');
  url.searchParams.set('tweet.fields', 'created_at,geo,text');
  url.searchParams.set('expansions', 'geo.place_id');
  url.searchParams.set('place.fields', 'full_name,geo,name,place_type');

  const headers = {
    Authorization: `Bearer ${X_BEARER_TOKEN}`
  };

  const firstResponse = await fetch(url, { headers });
  if (!firstResponse.ok) {
    throw await buildXError(firstResponse, trimmedQuery);
  }

  const firstPage = await firstResponse.json();
  const nextToken = firstPage.meta?.next_token;
  if (!nextToken) {
    return firstPage;
  }

  url.searchParams.set('next_token', nextToken);
  const secondResponse = await fetch(url, { headers });
  url.searchParams.delete('next_token');

  if (!secondResponse.ok) {
    const warningBody = await secondResponse.text();
    console.warn('Pagination request to X failed:', warningBody);
    return firstPage;
  }

  const secondPage = await secondResponse.json();
  return mergeTweetResults(firstPage, secondPage);
}

async function buildXError(response, queryString) {
  const body = await response.text();
  const error = new Error(`X API ${response.status}: ${body}`);
  error.status = response.status;
  error.body = body;
  error.query = queryString;
  return error;
}

function shouldFallbackToBoundingBox(error) {
  if (!error || typeof error !== 'object') {
    return false;
  }

  if (error.status && ![400, 403].includes(error.status)) {
    return false;
  }

  const text = `${error.body || error.message || ''}`.toLowerCase();
  return text.includes('point_radius') || text.includes('client-not-enrolled');
}

function extractStreetNames(route) {
  const names = new Set();

  if (Array.isArray(route?.legs)) {
    for (const leg of route.legs) {
      for (const step of leg?.steps || []) {
        const candidate = (step?.name || '').trim();
        if (candidate && candidate !== 'Unnamed Road') {
          names.add(candidate);
        }
      }
    }
  }

  return Array.from(names).slice(0, 20);
}

function buildStreetQuery(names) {
  if (!Array.isArray(names) || names.length === 0) {
    return '';
  }

  const tokens = names
    .map(name => name.replace(/"/g, ''))
    .filter(name => name.length >= 3)
    .map(name => `"${name}"`);

  if (tokens.length === 0) {
    return '';
  }

  return tokens.slice(0, 12).join(' OR ');
}

function isTweetWithinBounds(tweet, place, bounds) {
  if (!bounds) {
    return true;
  }

  const paddedBounds = expandBounds(bounds, 0.03);
  const coordinates = tweet?.geo?.coordinates?.coordinates;
  if (Array.isArray(coordinates) && coordinates.length >= 2) {
    const [lng, lat] = coordinates;
    return lat >= paddedBounds.minLat && lat <= paddedBounds.maxLat && lng >= paddedBounds.minLng && lng <= paddedBounds.maxLng;
  }

  if (place?.geo?.bbox && place.geo.bbox.length === 4) {
    return placeIntersectsBounds(place.geo.bbox, paddedBounds);
  }

  // When we lack precise geo, err on the side of inclusion.
  return true;
}

function placeIntersectsBounds(placeBbox, bounds) {
  const [west, south, east, north] = placeBbox;
  const noOverlap = east < bounds.minLng || west > bounds.maxLng || north < bounds.minLat || south > bounds.maxLat;
  return !noOverlap;
}

function expandBounds(bounds, paddingDeg = 0) {
  if (!bounds || typeof bounds !== 'object') {
    return bounds;
  }

  return {
    minLat: bounds.minLat - paddingDeg,
    maxLat: bounds.maxLat + paddingDeg,
    minLng: bounds.minLng - paddingDeg,
    maxLng: bounds.maxLng + paddingDeg
  };
}

function buildIncidentQuery() {
  const keywords = INCIDENT_KEYWORDS.map(({ word }) => `"${word}"`);
  return `(${keywords.slice(0, 20).join(' OR ')})`;
}

function matchIncidentKeywords(text) {
  if (!text) {
    return [];
  }

  const lowerText = text.toLowerCase();
  const normalized = lowerText.replace(/[^\w#\s]+/g, ' ');
  const matches = [];

  for (const entry of INCIDENT_KEYWORDS) {
    const keyword = entry.word.toLowerCase();
    if (lowerText.includes(keyword) || normalized.includes(keyword)) {
      matches.push(entry);
    }
  }

  return matches;
}

function computeRouteGeoContext(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length === 0) {
    return null;
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let totalDistance = 0;

  for (let i = 0; i < coordinates.length; i++) {
    const [lng, lat] = coordinates[i];
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);

    if (i < coordinates.length - 1) {
      const next = coordinates[i + 1];
      totalDistance += calculateDistance({ lat, lng }, { lat: next[1], lng: next[0] });
    }
  }

  if (!Number.isFinite(minLat) || !Number.isFinite(minLng)) {
    return null;
  }

  const center = {
    lat: (minLat + maxLat) / 2,
    lng: (minLng + maxLng) / 2
  };

  let radiusMeters = 0;
  for (const [lng, lat] of coordinates) {
    const distance = calculateDistance(center, { lat, lng });
    radiusMeters = Math.max(radiusMeters, distance);
  }

  if (radiusMeters === 0 && totalDistance > 0) {
    radiusMeters = totalDistance / 4;
  }

  const radiusMiles = Math.min(Math.max(radiusMeters * 0.000621371, 5), 35);
  const geoQuery = `point_radius:[${center.lng.toFixed(4)} ${center.lat.toFixed(4)} ${radiusMiles.toFixed(1)}mi]`;
  const cacheKey = `${center.lat.toFixed(3)}|${center.lng.toFixed(3)}|${radiusMiles.toFixed(1)}`;

  return {
    center,
    radiusMiles,
    geoQuery,
    cacheKey,
    routeLengthMeters: totalDistance,
    bounds: {
      minLat,
      maxLat,
      minLng,
      maxLng
    }
  };
}

function formatRelativeTime(isoString) {
  const date = new Date(isoString);
  const diffMs = Date.now() - date.getTime();

  if (Number.isNaN(diffMs)) {
    return 'recently';
  }

  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  if (diffMinutes < 1) {
    return 'just now';
  }
  if (diffMinutes < 60) {
    return `${diffMinutes} min ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} hr${diffHours === 1 ? '' : 's'} ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) {
    return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  }

  const diffWeeks = Math.floor(diffDays / 7);
  return `${diffWeeks} week${diffWeeks === 1 ? '' : 's'} ago`;
}

module.exports = { calculateSafeRoute };

async function generateSyntheticAlternative({ origin, destination, baseRoute, timeOfDay, safetyWeight, nextIndex }) {
  if (!baseRoute?.geometry?.coordinates || baseRoute.geometry.coordinates.length < 6) {
    return null;
  }

  const midPoint = selectMidpoint(baseRoute.geometry.coordinates);
  if (!midPoint) {
    return null;
  }

  const offsets = [0.0009, -0.0009, 0.0012, -0.0012]; // ~75m-135m lateral shifts near NYC latitude
  const tangentialShifts = [0.0012, -0.0012, 0.0015, -0.0015]; // ~100m-125m forward/backward shift

  for (const offset of offsets) {
    for (const tangentialShift of tangentialShifts) {
      const detourPoint = createOffsetWaypoint(midPoint, offset, tangentialShift);
      if (!detourPoint) continue;

      try {
        const altUrl = `https://api.mapbox.com/directions/v5/mapbox/walking/${origin.lng},${origin.lat};${detourPoint[0]},${detourPoint[1]};${destination.lng},${destination.lat}?geometries=geojson&overview=full&steps=true&access_token=${MAPBOX_TOKEN}`;
        const altResponse = await fetch(altUrl);
        const altData = await altResponse.json();

        if (!altData?.routes?.length) {
          continue;
        }

        const altRoute = altData.routes[0];

        if (!isRouteReasonablyDifferent(baseRoute, altRoute)) {
          continue;
        }

        if (!isRouteReasonableComparedToBase(baseRoute, altRoute)) {
          continue;
        }

        const scoredAlt = await scoreRouteForSafety(altRoute, timeOfDay, safetyWeight, nextIndex);
        scoredAlt.isSynthetic = true;
        return scoredAlt;
      } catch (error) {
        console.warn('Synthetic alternative generation failed:', error.message);
      }
    }
  }

  return null;
}

function selectMidpoint(coordinates) {
  const midIndex = Math.floor(coordinates.length / 2);

  if (midIndex < 2 || midIndex >= coordinates.length - 2) {
    return null;
  }

  const prev = coordinates[midIndex - 1];
  const current = coordinates[midIndex];
  const next = coordinates[midIndex + 1];

  const vx = next[0] - prev[0];
  const vy = next[1] - prev[1];
  const length = Math.sqrt(vx * vx + vy * vy);

  if (length === 0) {
    return null;
  }

  return {
    base: current,
    normal: [-vy / length, vx / length],
    tangent: [vx / length, vy / length]
  };
}

function createOffsetWaypoint(midPoint, offset, tangentialShift = 0) {
  if (!midPoint?.base || !midPoint?.normal) {
    return null;
  }

  const [lng, lat] = midPoint.base;
  const [nx, ny] = midPoint.normal;
  const [tx = 0, ty = 0] = midPoint.tangent || [0, 0];

  return [lng + nx * offset + tx * tangentialShift, lat + ny * offset + ty * tangentialShift];
}

function isRouteReasonablyDifferent(baseRoute, alternativeRoute) {
  if (!baseRoute?.geometry?.coordinates || !alternativeRoute?.geometry?.coordinates) {
    return false;
  }

  const baseCoords = baseRoute.geometry.coordinates;
  const altCoords = alternativeRoute.geometry.coordinates;

  if (altCoords.length < 6 || baseCoords.length < 6) {
    return false;
  }

  const sampleSize = 8;
  let maxDeviation = 0;

  for (let i = 0; i < sampleSize; i++) {
    const baseIndex = Math.floor((i / (sampleSize - 1)) * (baseCoords.length - 1));
    const altIndex = Math.floor((i / (sampleSize - 1)) * (altCoords.length - 1));

    const basePoint = baseCoords[baseIndex];
    const altPoint = altCoords[altIndex];

    const deviation = Math.abs(basePoint[0] - altPoint[0]) + Math.abs(basePoint[1] - altPoint[1]);
    maxDeviation = Math.max(maxDeviation, deviation);
  }

  // Require at least ~30m deviation at some sampled point to treat as different
  return maxDeviation > 0.0003;
}

function isRouteReasonableComparedToBase(baseRoute, alternativeRoute) {
  if (!baseRoute?.distance || !alternativeRoute?.distance) {
    return false;
  }

  if (alternativeRoute.distance > baseRoute.distance * 1.35) {
    return false;
  }

  const coords = alternativeRoute?.geometry?.coordinates;
  if (!coords || coords.length < 5) {
    return false;
  }

  if (hasSharpBacktrack(coords)) {
    return false;
  }

  return true;
}

function hasSharpBacktrack(coords) {
  for (let i = 0; i < coords.length - 2; i++) {
    const v1 = [coords[i + 1][0] - coords[i][0], coords[i + 1][1] - coords[i][1]];
    const v2 = [coords[i + 2][0] - coords[i + 1][0], coords[i + 2][1] - coords[i + 1][1]];

    const len1 = Math.sqrt(v1[0] * v1[0] + v1[1] * v1[1]);
    const len2 = Math.sqrt(v2[0] * v2[0] + v2[1] * v2[1]);

    if (len1 === 0 || len2 === 0) {
      continue;
    }

    if (len1 < 0.0002 || len2 < 0.0002) {
      continue;
    }

    const dot = (v1[0] * v2[0] + v1[1] * v2[1]) / (len1 * len2);

    if (dot < -0.7) {
      return true;
    }
  }

  return false;
}