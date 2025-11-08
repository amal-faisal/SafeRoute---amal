import { useState } from 'react';
import MapComponent from './components/MapComponent';
import Header from './components/Header';
import Route from './components/Route';
import SafetyInsights from './components/SafetyInsights';
import RouteSummary from './components/RouteSummary';
import './App.css';
import SafetyLevel from './components/SafetyLevel';

function App() {
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState("Balanced");

  const handleRouteCalculated = (routeData) => {
    setRoute(routeData);
    setError(null);
  };

  return (
    <>
      <div className="fixed inset-0 z-0">
        <MapComponent route={route} />
      </div>

      <Header className="fixed top-0 left-0 right-0 z-40 justify-between" />

      <div className="fixed top-20 left-10 z-50">
        <div className="flex flex-col gap-10">
          <Route
            selectedLevel={selectedLevel}
            onRouteCalculated={handleRouteCalculated}
            setLoading={setLoading}
            setError={setError}
          />
          {error && (
            <div className="mt-2 bg-red-100 text-red-700 px-3 py-2 rounded">
              {error}
            </div>
          )}
          {loading && (
            <div className="mt-2 bg-slate-900/80 text-white px-3 py-2 rounded">
              Calculating safe route...
            </div>
          )}
          
          <SafetyLevel
            selectedLevel={selectedLevel}
            onLevelChange={setSelectedLevel}
          />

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