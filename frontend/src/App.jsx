import React, { useState } from 'react';
import MapComponent from './MapComponent';
import RouteForm from './RouteForm';
import './App.css';

function App() {
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleRouteCalculated = (routeData) => {
    setRoute(routeData);
    setError(null);
  };

  return (
    <div className="App">
      <div className="header">
        <h1>SafeRoute</h1>
        <p>Navigate safely, not just quickly</p>
      </div>
      <div className="map-container">
        <RouteForm 
          onRouteCalculated={handleRouteCalculated}
          setLoading={setLoading}
          setError={setError}
        />
        {error && (
          <div className="error-message">
            {error}
          </div>
        )}
        {loading && (
          <div className="loading-message">
            Calculating safe route...
          </div>
        )}
        <MapComponent route={route} />
      </div>
    </div>
  );
}

export default App;