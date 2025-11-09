import { useState, useEffect, useRef } from 'react';
import Map, { Source, Layer, Marker, GeolocateControl } from 'react-map-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

function MapComponent({ route }) {
  const [viewState, setViewState] = useState({
    longitude: -73.9973,
    latitude: 40.7308,
    zoom: 14
  });

  const [userLocation, setUserLocation] = useState(null);
  const mapRef = useRef(null);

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

  // Fit map to route bounds when route is loaded
  useEffect(() => {
    if (route && route.features && route.features[0] && mapRef.current) {
      const coordinates = route.features[0].geometry.coordinates;
      
      // console.log('MapComponent received route with', coordinates.length, 'coordinate points');
      // console.log('First 3 coordinates:', coordinates.slice(0, 3));
      // console.log('Last 3 coordinates:', coordinates.slice(-3));
      // console.log('Full GeoJSON structure:', JSON.stringify(route, null, 2));
      
      // Calculate bounds
      const bounds = coordinates.reduce(
        (bounds, coord) => {
          return [
            [Math.min(bounds[0][0], coord[0]), Math.min(bounds[0][1], coord[1])],
            [Math.max(bounds[1][0], coord[0]), Math.max(bounds[1][1], coord[1])]
          ];
        },
        [[coordinates[0][0], coordinates[0][1]], [coordinates[0][0], coordinates[0][1]]]
      );

      mapRef.current.fitBounds(bounds, {
        padding: 80,
        duration: 1000
      });
    }
  }, [route]);

  // Route line layer style
  const routeLayerStyle = {
    id: 'route',
    type: 'line',
    paint: {
      'line-color': route?.safetyScore >= 80 ? '#10b981' : route?.safetyScore >= 60 ? '#f59e0b' : '#ef4444',
      'line-width': 5,
      'line-opacity': 0.8
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Map
        ref={mapRef}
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
        
        {route && route.features && route.features[0] && (
          <>
            <Source id="route-source" type="geojson" data={route}>
              <Layer {...routeLayerStyle} />
            </Source>
            
            {/* Destination marker */}
            {(() => {
              const coords = route.features[0].geometry.coordinates;
              const lastCoord = coords[coords.length - 1];
              return (
                <Marker 
                  longitude={lastCoord[0]} 
                  latitude={lastCoord[1]} 
                  color="#ef4444"
                />
              );
            })()}
          </>
        )}
        
        <GeolocateControl
          position="top-right"
          trackUserLocation={true}
          showUserHeading={true}
        />
      </Map>
      
      {route && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-50 bg-white/95 backdrop-blur-sm rounded-xl px-4 py-3 shadow-md w-[90%] max-w-md">
          <div className="flex justify-between items-center mb-1">
            <span
              className={`text-xs font-semibold uppercase px-2 py-1 rounded ${
                route.safetyLevel === 'High'
                  ? 'bg-green-100 text-green-700'
                  : route.safetyLevel === 'Medium'
                  ? 'bg-yellow-100 text-yellow-700'
                  : 'bg-red-100 text-red-700'
              }`}
            >
              {route.safetyLevel} Safety
            </span>
            <span className="text-sm text-gray-700">
              {Math.round(route.duration / 60)} min • {(route.distance / 1000).toFixed(2)} km
            </span>
          </div>
          <p className="text-xs text-gray-600">{route.explanation}</p>
        </div>
      )}
    </div>
  );
}

export default MapComponent;