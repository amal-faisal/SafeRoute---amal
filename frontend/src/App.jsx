import { useState } from 'react';
import MapComponent from './components/MapComponent';
import Header from './components/Header';
import Route from './components/Route';
import SafetyInsights from './components/SafetyInsights';
import RouteSummary from './components/RouteSummary';
import ErrorMessage from './components/ErrorMessage';
import RouteAlternatives from './components/RouteAlternatives';
import SafetyLevel from './components/SafetyLevel';
import MobileBottomSheet from './components/MobileBottomSheet';
import './App.css';

function App() {
  const [primaryRoute, setPrimaryRoute] = useState(null);
  const [alternativeRoutes, setAlternativeRoutes] = useState([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState('Balanced');
  const [sheetOpen, setSheetOpen] = useState(true); // mobile sheet

  const handleRouteCalculated = (routeData) => {
    // Handle the new multi-route response structure
    if (routeData?.primaryRoute) {
      setPrimaryRoute(routeData.primaryRoute);
      setAlternativeRoutes(routeData.alternativeRoutes || []);
      setSelectedRouteIndex(0);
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

  // Build list of all routes and get the currently selected one
  const allRoutes = [primaryRoute, ...alternativeRoutes].filter(Boolean);
  const currentRoute = allRoutes[selectedRouteIndex] || primaryRoute;

  return (
    <>
      {/* global error bar from main */}
      <ErrorMessage error={error} onDismiss={() => setError(null)} />

      {/* MAP BEHIND EVERYTHING */}
      <div className="fixed inset-0 z-0">
        <MapComponent route={currentRoute} />
      </div>

      {/* DESKTOP / LARGE SCREENS */}
      <Header className="hidden lg:flex fixed top-0 left-0 right-0 z-40" />

      <div className="hidden lg:block pt-20 pb-6 px-4 lg:px-0">
        {/* LEFT STACK */}
        <div
          className="
            relative z-50
            flex flex-col gap-6
            lg:gap-10
            lg:fixed
            lg:top-20
            lg:left-10
            lg:w-auto
          "
        >
          <div className="w-full max-w-sm">
            <Route
              selectedLevel={selectedLevel}
              onRouteCalculated={handleRouteCalculated}
              setLoading={setLoading}
              setError={setError}
            />
          </div>

          {/* show alternatives on desktop too if back-end returned them */}
          {allRoutes.length > 1 && (
            <div className="w-full max-w-sm">
              <RouteAlternatives
                primaryRoute={primaryRoute}
                alternativeRoutes={alternativeRoutes}
                selectedRouteIndex={selectedRouteIndex}
                onRouteSelect={handleRouteSelect}
              />
            </div>
          )}

          {loading && (
            <div className="bg-slate-900/80 text-white px-3 py-2 rounded">
              Calculating safe route...
            </div>
          )}

          <div className="w-full max-w-sm">
            <SafetyLevel
              selectedLevel={selectedLevel}
              onLevelChange={setSelectedLevel}
            />
          </div>

          {/* optional summary from main */}
          <div className="w-full max-w-sm">
            <RouteSummary route={currentRoute} />
          </div>
        </div>

        {/* RIGHT PANEL */}
        <div
          className="
            relative z-50
            lg:fixed
            lg:top-20
            lg:right-10
          "
        >
          <div className="w-full max-w-xs lg:max-w-sm">
            <SafetyInsights route={currentRoute} />
          </div>
        </div>
      </div>

      {/* MOBILE / TABLET VIEW */}
      <MobileBottomSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onOpen={() => setSheetOpen(true)}
      >
        <div className="space-y-4 mb-4">
          <Route
            selectedLevel={selectedLevel}
            onRouteCalculated={handleRouteCalculated}
            setLoading={setLoading}
            setError={setError}
          />

          <SafetyLevel
            selectedLevel={selectedLevel}
            onLevelChange={setSelectedLevel}
          />

          {allRoutes.length > 1 && (
            <RouteAlternatives
              primaryRoute={primaryRoute}
              alternativeRoutes={alternativeRoutes}
              selectedRouteIndex={selectedRouteIndex}
              onRouteSelect={handleRouteSelect}
            />
          )}

          <SafetyInsights route={currentRoute} />
          <RouteSummary route={currentRoute} />
        </div>

        {loading && (
          <div className="bg-slate-900/80 text-white px-3 py-2 rounded mt-2">
            Calculating safe route...
          </div>
        )}
      </MobileBottomSheet>
    </>
  );
}

export default App;
