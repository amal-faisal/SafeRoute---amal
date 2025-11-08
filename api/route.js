import { calculateSafeRoute } from './utils/pathfinding.js';

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { origin, destination, safetyLevel, timeOfDay } = req.body;

    if (!origin || !destination) {
      return res.status(400).json({ error: 'Origin and destination are required' });
    }

    // Get user's current time if not provided
    const currentTime = timeOfDay || new Date().getHours();

    // Calculate safe route using Mapbox + safety scoring
    const route = await calculateSafeRoute({
      origin,
      destination,
      safetyLevel: safetyLevel || 'balanced',
      timeOfDay: currentTime
    });

    return res.status(200).json(route);
  } catch (error) {
    console.error('Route calculation error:', error);
    return res.status(500).json({ 
      error: 'Failed to calculate route',
      message: error.message 
    });
  }
}
