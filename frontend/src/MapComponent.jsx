import React, { useState, useEffect } from 'react';
import Map, { Marker, GeolocateControl } from 'react-map-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

function MapComponent() {
  const [viewState, setViewState] = useState({
    longitude: -73.9973,
    latitude: 40.7308,
    zoom: 14
  });

  const [userLocation, setUserLocation] = useState(null);

  const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation({ latitude, longitude });
          setViewState({
            longitude,
            latitude,
            zoom: 15
          });
        },
        (error) => {
          console.log("Location access denied, using NYU as default");
        }
      );
    }
  }, []);

  return (
    <Map
      {...viewState}
      onMove={(evt) => setViewState(evt.viewState)}
      mapboxAccessToken={MAPBOX_TOKEN}
      mapStyle="mapbox://styles/mapbox/dark-v11"
      style={{ width: '100%', height: '100%' }}
    >
      {userLocation && (
        <Marker 
          longitude={userLocation.longitude} 
          latitude={userLocation.latitude} 
          color="#4A90E2"
        />
      )}
      <GeolocateControl
        position="top-right"
        trackUserLocation={true}
        showUserHeading={true}
      />
    </Map>
  );
}

export default MapComponent;