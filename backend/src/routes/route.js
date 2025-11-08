const express = require('express');
const router = express.Router();
const { calculateSafeRoute } = require('../services/pathfinding');

router.post('/', async (req, res) => {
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
});

module.exports = router;
