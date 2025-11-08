import React from 'react';
import MapComponent from './MapComponent';
import './App.css';

function App() {
  return (
    <div className="App">
      <div className="header">
        <h1>SafeRoute</h1>
        <p>Navigate safely, not just quickly</p>
      </div>
      <div className="map-container">
        <MapComponent />
      </div>
    </div>
  );
}

export default App;