const express = require('express');
const router = express.Router();

// In-memory storage for now (replace with database later)
const reports = [];

router.post('/', async (req, res) => {
  try {
    const { location, reportType, severity, description } = req.body;
    
    if (!location || !reportType) {
      return res.status(400).json({ error: 'Location and report type are required' });
    }
    
    const newReport = {
      id: Date.now(),
      location,
      reportType,
      severity: severity || 3,
      description: description || '',
      createdAt: new Date().toISOString()
    };
    
    reports.push(newReport);
    
    return res.status(201).json(newReport);
  } catch (error) {
    console.error('Error creating report:', error);
    return res.status(500).json({ error: 'Failed to create report' });
  }
});

router.get('/', async (req, res) => {
  try {
    // TODO: Add filtering by location, date range, etc.
    return res.status(200).json(reports);
  } catch (error) {
    console.error('Error fetching reports:', error);
    return res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

module.exports = router;
