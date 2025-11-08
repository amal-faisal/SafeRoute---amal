# SafeRoute Backend

Express.js backend API for SafeRoute - a walking navigation app optimized for perceived safety.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create `.env` file (copy from `.env.example`):
```bash
cp .env.example .env
```

3. Add your environment variables to `.env`:
- `VITE_MAPBOX_TOKEN` - Your Mapbox API token
- `PORT` - Server port (default: 5001)

## Development

Run the development server with hot reload:
```bash
npm run dev
```

## Production

Start the production server:
```bash
npm start
```

## API Endpoints

### `POST /api/route`
Calculate a safe walking route.

**Request body:**
```json
{
  "origin": { "lat": 40.7128, "lng": -74.0060 },
  "destination": { "lat": 40.7580, "lng": -73.9855 },
  "safetyLevel": "balanced",
  "timeOfDay": 14
}
```

**Response:**
```json
{
  "type": "FeatureCollection",
  "features": [...],
  "safetyScore": 85,
  "duration": 900,
  "distance": 1200,
  "safetyLevel": "High",
  "explanation": "This route takes 15 minutes (1.20 km) and has a High safety rating..."
}
```

### `POST /api/user-reports`
Submit a safety report.

**Request body:**
```json
{
  "location": { "lat": 40.7128, "lng": -74.0060 },
  "reportType": "poor-lighting",
  "severity": 3,
  "description": "Dark alley with no streetlights"
}
```

### `GET /api/user-reports`
Get all safety reports.

### `GET /health`
Health check endpoint.

## Project Structure

```
backend/
├── src/
│   ├── routes/         # API route handlers
│   │   ├── route.js
│   │   └── userReports.js
│   ├── services/       # Business logic
│   │   └── pathfinding.js
│   ├── utils/          # Utility functions
│   ├── config/         # Configuration files
│   └── server.js       # Express app entry point
├── package.json
└── .env
```

## Future Enhancements

- [ ] Database integration (PostgreSQL/MongoDB)
- [ ] Web scraping for police records
- [ ] X (Twitter) API integration
- [ ] OpenStreetMap lighting data
- [ ] Google Places API for POIs
- [ ] Scheduled jobs for data updates
- [ ] Authentication & user management
