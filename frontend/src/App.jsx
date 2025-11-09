import { useState } from 'react';
import MapComponent from './components/MapComponent';
import Header from './components/Header';
import Route from './components/Route';
import SafetyInsights from './components/SafetyInsights';
import SafetyLevel from './components/SafetyLevel';
import MobileBottomSheet from './components/MobileBottomSheet';
import './App.css';

function App() {
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState('Balanced');
  const [sheetOpen, setSheetOpen] = useState(true); // mobile sheet

  const handleRouteCalculated = (routeData) => {
    setRoute(routeData);
    setError(null);
  };

  return (
    <>
      {/* MAP BEHIND EVERYTHING */}
      <div className="fixed inset-0 z-0">
        <MapComponent route={route} />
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

          {error && (
            <div className="bg-red-100 text-red-700 px-3 py-2 rounded">
              {error}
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
            <SafetyInsights route={route} />
          </div>
        </div>
      </div>

      {/* MOBILE / TABLET VIEW */}
      {/* draggable bottom sheet (mobile only) */}
      <MobileBottomSheet isOpen={sheetOpen} onClose={() => setSheetOpen(false)} onOpen={() => setSheetOpen(true)}>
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

          {/* Center this box */}
          <div className="flex justify-center">
            <SafetyInsights route={route} />
          </div>
        </div>

        {error && (
          <div className="bg-red-100 text-red-700 px-3 py-2 rounded">
            {error}
          </div>
        )}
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
