import { useState } from 'react';
import MapComponent from './components/MapComponent';
import Header from './components/Header';
import Route from './components/Route';
import SafetyInsights from './components/SafetyInsights';
import RouteSummary from './components/RouteSummary';
import ErrorMessage from './components/ErrorMessage';
import RouteAlternatives from './components/RouteAlternatives';
import './App.css';
import SafetyLevel from './components/SafetyLevel';

function App() {
  const [primaryRoute, setPrimaryRoute] = useState(null);
  const [alternativeRoutes, setAlternativeRoutes] = useState([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState("Balanced");

  const handleRouteCalculated = (routeData) => {
    // Handle the new multi-route response structure
    if (routeData.primaryRoute) {
      setPrimaryRoute(routeData.primaryRoute);
      setAlternativeRoutes(routeData.alternativeRoutes || []);
      setSelectedRouteIndex(0); // Reset to primary route
    } else {
      // Fallback for old single-route format
      setPrimaryRoute(routeData);
      setAlternativeRoutes([]);
      setSelectedRouteIndex(0);
    }
    setError(null);
  };

  const handleRouteSelect = (index) => {
    setSelectedRouteIndex(index);
  };

  // Get the currently selected route for display
  const allRoutes = [primaryRoute, ...alternativeRoutes].filter(Boolean);
  const currentRoute = allRoutes[selectedRouteIndex] || primaryRoute;

  return (
    <>
      <ErrorMessage error={error} onDismiss={() => setError(null)} />
      
      <div className="fixed inset-0 z-0">
        <MapComponent route={currentRoute} />
      </div>

      <Header className="fixed top-0 left-0 right-0 z-40 justify-between" />

      <div className="fixed top-20 left-10 z-50">
        <div className="flex flex-col gap-4">
          <Route
            selectedLevel={selectedLevel}
            onRouteCalculated={handleRouteCalculated}
            setLoading={setLoading}
            setError={setError}
          />
          {loading && (
            <div className="bg-slate-900/80 text-white px-3 py-2 rounded">
              Calculating safe route...
            </div>
          )}
          
          <SafetyLevel
            selectedLevel={selectedLevel}
            onLevelChange={setSelectedLevel}
          />

          {/* Show route alternatives if available */}
          {allRoutes.length > 1 && (
            <RouteAlternatives
              primaryRoute={primaryRoute}
              alternativeRoutes={alternativeRoutes}
              selectedRouteIndex={selectedRouteIndex}
              onRouteSelect={handleRouteSelect}
            />
          )}

          <RouteSummary />
        </div>
      </div>

      <div className="fixed top-20 right-10 z-50">
        <SafetyInsights />
      </div>
    </>
  );
}

export default App;