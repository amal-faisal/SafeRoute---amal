// Serverless function for user safety reports
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method === 'POST') {
    // TODO: Save to database (Supabase/Vercel Postgres)
    const { location, reportType, severity, description } = req.body;
    
    if (!location || !reportType) {
      return res.status(400).json({ error: 'Location and report type are required' });
    }
    
    // Mock response - replace with actual database insert
    return res.status(201).json({
      id: Date.now(),
      location,
      reportType,
      severity: severity || 3,
      description: description || '',
      createdAt: new Date().toISOString()
    });
  }

  if (req.method === 'GET') {
    // TODO: Fetch from database
    // For now, return empty array
    return res.status(200).json([]);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
