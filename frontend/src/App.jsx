import { useState } from 'react';
import MapComponent from './components/MapComponent';
import Header from './components/Header';
import Route from './components/Route';
import SafetyInsights from './components/SafetyInsights';
import RouteAlternatives from './components/RouteAlternatives';
import MobileBottomSheet from './components/MobileBottomSheet';
import './App.css';

function App() {
  const [primaryRoute, setPrimaryRoute] = useState(null);
  const [alternativeRoutes, setAlternativeRoutes] = useState([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(true); // mobile sheet

  // called by Route.jsx *after* backend returns
  const handleRouteCalculated = (routeData) => {
    if (routeData?.primaryRoute) {
      setPrimaryRoute(routeData.primaryRoute);
      setAlternativeRoutes(routeData.alternativeRoutes || []);
      setSelectedRouteIndex(0);
    } else {
      setPrimaryRoute(routeData);
      setAlternativeRoutes([]);
      setSelectedRouteIndex(0);
    }
    setError(null);
  };

  // called by Route.jsx *before* starting a new request
  const handleNewRequest = () => {
    setPrimaryRoute(null);
    setAlternativeRoutes([]);
    setSelectedRouteIndex(0);
  };

  const handleRouteSelect = (index) => {
    setSelectedRouteIndex(index);
  };

  // Build list of all routes and get the currently selected one
  const allRoutes = [primaryRoute, ...alternativeRoutes].filter(Boolean);
  const currentRoute = allRoutes[selectedRouteIndex] || primaryRoute;

  return (
    <>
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
          <div className="flex flex-col gap-6">
            {/* Route card – set the width here */}
            <Route
              onRouteCalculated={handleRouteCalculated}
              onNewRequest={handleNewRequest}
              setLoading={setLoading}
              setError={setError}
              error={error}
            />

            {/* Alternatives – only show when we have multiple and not loading */}
            {!loading && allRoutes.length > 1 && (
              <RouteAlternatives
                primaryRoute={primaryRoute}
                alternativeRoutes={alternativeRoutes}
                selectedRouteIndex={selectedRouteIndex}
                onRouteSelect={handleRouteSelect}
              />
            )}

            {loading && (
              <div className="w-full max-w-lg">
                <div className="bg-slate-900/80 text-white px-3 py-2 rounded">
                  Calculating safe route...
                </div>
              </div>
            )}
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
            onRouteCalculated={handleRouteCalculated}
            onNewRequest={handleNewRequest}
            setLoading={setLoading}
            setError={setError}
            error={error}
          />

          {!loading && allRoutes.length > 1 && (
            <RouteAlternatives
              primaryRoute={primaryRoute}
              alternativeRoutes={alternativeRoutes}
              selectedRouteIndex={selectedRouteIndex}
              onRouteSelect={handleRouteSelect}
            />
          )}

          <div className="flex justify-center">
            <SafetyInsights route={currentRoute} />
          </div>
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
