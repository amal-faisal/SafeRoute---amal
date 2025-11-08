import React, { useState, useEffect } from 'react';
import './RouteForm.css';

function RouteForm({ onRouteCalculated, setLoading, setError }) {
  const [destination, setDestination] = useState('');
  const [safetyLevel, setSafetyLevel] = useState('balanced');
  const [origin, setOrigin] = useState(null);

  useEffect(() => {
    // Get user's current location
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setOrigin({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.error('Error getting location:', error);
          setError(mapGeolocationError(error));
        }
      );
    } else {
      setError('Geolocation is not supported by your browser.');
    }
  }, [setError]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Geocode destination using Mapbox
      const geocodeUrl = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(destination)}.json?access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`;
      const geocodeRes = await fetch(geocodeUrl);
      const geocodeData = await geocodeRes.json();
      
      if (!geocodeData.features || geocodeData.features.length === 0) {
        throw new Error('Destination not found. Please try a different address.');
      }

      const destCoords = {
        lng: geocodeData.features[0].center[0],
        lat: geocodeData.features[0].center[1]
      };

      // Call backend API to calculate safe route
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';
      const response = await fetch(`${API_URL}/api/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origin,
          destination: destCoords,
          safetyLevel,
          timeOfDay: new Date().getHours()
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to calculate route');
      }

      console.log('ROUTEFORM /api/route response', data);


      const routeData = await response.json();
      onRouteCalculated(routeData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="route-form-container">
      <form className="route-form" onSubmit={handleSubmit}>
        <div className="input-group">
          <input 
            type="text" 
            placeholder="Enter destination address"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="destination-input"
            required
          />
        </div>
        
        <div className="safety-selector">
          <label className="safety-label">Choose safety preference:</label>
          <div className="radio-group">
            <label className={`radio-option ${safetyLevel === 'fastest' ? 'selected' : ''}`}>
              <input 
                type="radio" 
                value="fastest" 
                checked={safetyLevel === 'fastest'} 
                onChange={(e) => setSafetyLevel(e.target.value)} 
              />
              <span className="radio-text">
                <strong>Fastest</strong>
                <small>Quickest route</small>
              </span>
            </label>
            <label className={`radio-option ${safetyLevel === 'balanced' ? 'selected' : ''}`}>
              <input 
                type="radio" 
                value="balanced" 
                checked={safetyLevel === 'balanced'} 
                onChange={(e) => setSafetyLevel(e.target.value)} 
              />
              <span className="radio-text">
                <strong>Balanced</strong>
                <small>Speed + safety</small>
              </span>
            </label>
            <label className={`radio-option ${safetyLevel === 'safest' ? 'selected' : ''}`}>
              <input 
                type="radio" 
                value="safest" 
                checked={safetyLevel === 'safest'} 
                onChange={(e) => setSafetyLevel(e.target.value)} 
              />
              <span className="radio-text">
                <strong>Safest</strong>
                <small>Maximum safety</small>
              </span>
            </label>
          </div>
        </div>
        
        <button type="submit" className="submit-button" disabled={!origin}>
          {origin ? 'Find Safe Route' : 'Getting your location...'}
        </button>
      </form>
    </div>
  );
}

export default RouteForm;
