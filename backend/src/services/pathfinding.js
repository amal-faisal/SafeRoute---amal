const MAPBOX_TOKEN = process.env.VITE_MAPBOX_TOKEN;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

async function generateAISummary(route, timeOfDay, safetyLevel) {
  try {
    const durationMinutes = Math.round(route.duration / 60);
    const distanceKm = (route.distance / 1000).toFixed(2);
    const isNight = isNightTime(timeOfDay);

    const prompt = `You are a friendly safety advisor for a walking route app. Based on these route details, give a brief, friendly 2-3 sentence safety summary:

Route: ${durationMinutes} min walk, ${distanceKm} km
Safety Score: ${route.safetyScore}/100
Safety Level: ${route.safetyLevel}
Time of Day: ${isNight ? 'Night (after 8pm or before 6am)' : 'Daytime'}
User Preference: ${safetyLevel}

Focus on: Is this route generally safe? One key thing to be aware of. One quick tip if relevant.
Keep it conversational and reassuring. Don't use bullet points or lists.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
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
      return data.candidates[0].content.parts[0].text.trim();
    }

    // Fallback if API fails
    return generateExplanation(route, route.safetyScore, getSafetyWeight(safetyLevel));

  } catch (error) {
    console.error('Gemini API error:', error);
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

  // Get standard Mapbox route with full detail geometry
  // NOTE: Removed steps=true as it may interfere with geometry
  const mapboxUrl = `https://api.mapbox.com/directions/v5/mapbox/walking/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?geometries=geojson&overview=full&access_token=${MAPBOX_TOKEN}`;

  // console.log('Calling Mapbox Directions API');
  // console.log('Origin coordinates:', origin.lng, origin.lat);
  // console.log('Destination coordinates:', destination.lng, destination.lat);

  const response = await fetch(mapboxUrl);
  const data = await response.json();

  // console.log('Mapbox API response code:', data.code);
  // console.log('Number of routes returned:', data.routes?.length || 0);

  if (!data.routes || data.routes.length === 0) {
    throw new Error('No route found');
  }

  const standardRoute = data.routes[0];
  console.log('Route geometry type:', standardRoute.geometry.type);
  console.log('Route has', standardRoute.geometry.coordinates.length, 'coordinate points');

  // Apply safety scoring to route segments
  const safetyWeight = getSafetyWeight(safetyLevel);
  const scoredRoute = await scoreRouteForSafety(standardRoute, timeOfDay, safetyWeight);

  // If safest mode, try alternative routes
  if (safetyLevel === 'safest') {
    const alternativeUrl = `${mapboxUrl}&alternatives=true`;
    const altResponse = await fetch(alternativeUrl);
    const altData = await altResponse.json();

    if (altData.routes && altData.routes.length > 1) {
      const allScoredRoutes = await Promise.all(
        altData.routes.map(route => scoreRouteForSafety(route, timeOfDay, safetyWeight))
      );

      // Generate AI summary 
      const aiExplanation = await generateAISummary(scoredRoute, timeOfDay, safetyLevel);
      scoredRoute.explanation = aiExplanation;
      scoredRoute.features[0].properties.explanation = aiExplanation;

      // Return route with best safety score
      return allScoredRoutes.sort((a, b) => b.safetyScore - a.safetyScore)[0];
    }
  }
  // Generate AI summary
  const aiExplanation = await generateAISummary(scoredRoute, timeOfDay, safetyLevel);
  scoredRoute.explanation = aiExplanation;
  scoredRoute.features[0].properties.explanation = aiExplanation;

  return scoredRoute;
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

async function scoreRouteForSafety(route, timeOfDay, safetyWeight) {
  let totalSafetyScore = 100;
  const coordinates = route.geometry.coordinates;

  // Score based on route characteristics
  for (let i = 0; i < coordinates.length - 1; i++) {
    const segment = {
      start: coordinates[i],
      end: coordinates[i + 1]
    };

    // Check lighting (mock data - replace with real OSM data later)
    const hasLighting = await checkLighting(segment);
    if (!hasLighting && isNightTime(timeOfDay)) {
      totalSafetyScore -= 5;
    }

    // Check nearby POIs (mock data - replace with Places API later)
    const nearbyPOIs = await getNearbyPOIs(segment);
    totalSafetyScore += nearbyPOIs * 2;

    // Check crime data (mock data - replace with real crime API later)
    const crimeScore = await getCrimeScore(segment);
    totalSafetyScore -= crimeScore;
  }

  // Apply safety weight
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
        // explanation: generateExplanation(route, adjustedScore, safetyWeight)
      }
    }],
    safetyScore: adjustedScore,
    duration: route.duration,
    distance: route.distance,
    safetyLevel: getSafetyLevel(adjustedScore),
    // explanation: generateExplanation(route, adjustedScore, safetyWeight)
  };
}

function isNightTime(hour) {
  return hour >= 20 || hour <= 6;
}

async function checkLighting(segment) {
  // TODO: Query OpenStreetMap Overpass API for lighting=yes tags
  // For now, mock data: assume 70% of streets have lighting
  return Math.random() > 0.3;
}

async function getNearbyPOIs(segment) {
  // TODO: Query Foursquare/Google Places API for open businesses
  // For now, mock data: 0-5 POIs nearby
  return Math.floor(Math.random() * 5);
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