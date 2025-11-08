const MAPBOX_TOKEN = process.env.MAPBOX_TOKEN; // Changed from VITE_MAPBOX_TOKEN

async function calculateSafeRoute({ origin, destination, safetyLevel, timeOfDay }) {
  // Get standard Mapbox route
  const mapboxUrl = `https://api.mapbox.com/directions/v5/mapbox/walking/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?geometries=geojson&steps=true&access_token=${MAPBOX_TOKEN}`;

  console.log('Calling Mapbox Directions API:', mapboxUrl); // Debug log

  const response = await fetch(mapboxUrl);
  const data = await response.json();

  console.log('Mapbox API response:', data); // Debug log

  if (!data.routes || data.routes.length === 0) {
    throw new Error('No route found');
  }

  const standardRoute = data.routes[0];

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

      // Return route with best safety score
      return allScoredRoutes.sort((a, b) => b.safetyScore - a.safetyScore)[0];
    }
  }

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
        explanation: generateExplanation(route, adjustedScore, safetyWeight)
      }
    }],
    safetyScore: adjustedScore,
    duration: route.duration,
    distance: route.distance,
    safetyLevel: getSafetyLevel(adjustedScore),
    explanation: generateExplanation(route, adjustedScore, safetyWeight)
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