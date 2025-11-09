const MAPBOX_TOKEN = process.env.VITE_MAPBOX_TOKEN;
const OVERPASS_API_URL = process.env.OVERPASS_API_URL || 'https://overpass-api.de/api/interpreter';
const FOURSQUARE_API_KEY = process.env.FOURSQUARE_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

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

    const prompt = `You are a friendly safety advisor for a walking route app. Based on these route details, give a brief, friendly 2-3 sentence safety summary:

Route: ${durationMinutes} min walk, ${distanceKm} km
Safety Score: ${route.safetyScore}/100
Safety Level: ${route.safetyLevel}
Time of Day: ${isNight ? 'Night (after 8pm or before 6am)' : 'Daytime'}
User Preference: ${safetyLevel}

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
      return aiText;
    }

    // Fallback if API fails
    return generateExplanation(route, route.safetyScore, getSafetyWeight(safetyLevel));

  } catch (error) {
    // Fallback to original explanation
    return generateExplanation(route, route.safetyScore, getSafetyWeight(safetyLevel));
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
  const mapboxUrl = `https://api.mapbox.com/directions/v5/mapbox/walking/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?geometries=geojson&overview=full&alternatives=true&access_token=${MAPBOX_TOKEN}`;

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
        routeIndex: routeIndex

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
    routeIndex: routeIndex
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
        const altUrl = `https://api.mapbox.com/directions/v5/mapbox/walking/${origin.lng},${origin.lat};${detourPoint[0]},${detourPoint[1]};${destination.lng},${destination.lat}?geometries=geojson&overview=full&access_token=${MAPBOX_TOKEN}`;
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