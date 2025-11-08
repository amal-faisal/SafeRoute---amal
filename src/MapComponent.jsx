import React, { useState } from 'react';
import Map, { Marker } from 'react-map-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

function MapComponent() {
  const [viewState, setViewState] = useState({
    longitude: -73.9973,
    latitude: 40.7308,
    zoom: 14
  });

  const MAPBOX_TOKEN = 'pk.eyJ1IjoiYW1hbGZhaXNhbCIsImEiOiJjbWhwbzVpaHowbjVsMm1wanFlYTQ5ZHMzIn0.8BozXHEDhmy46oqj_16TXg';

  return (
    <Map
      {...viewState}
      onMove={(evt) => setViewState(evt.viewState)}
      mapboxAccessToken={MAPBOX_TOKEN}
      mapStyle="mapbox://styles/mapbox/dark-v11"
      style={{ width: '100%', height: '100%' }}
    >
      <Marker 
        longitude={-73.9973} 
        latitude={40.7308} 
        color="#ff4444"
      />
    </Map>
  );
}

export default MapComponent;