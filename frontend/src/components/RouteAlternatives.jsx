import { Clock, Shield, TrendingUp, Route as RouteIcon } from 'lucide-react';

function RouteAlternatives({ primaryRoute, alternativeRoutes, selectedRouteIndex, onRouteSelect }) {
  if (!primaryRoute && (!alternativeRoutes || alternativeRoutes.length === 0)) {
    return null;
  }

  const allRoutes = [primaryRoute, ...(alternativeRoutes || [])].filter(Boolean);

  if (allRoutes.length <= 1) {
    return null;
  }

  const getSafetyColor = (level) => {
    switch (level?.toLowerCase()) {
      case 'high':
        return 'text-green-600 bg-green-100';
      case 'medium':
        return 'text-amber-600 bg-amber-100';
      case 'low':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const formatDuration = (seconds) => {
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const formatDistance = (meters) => {
    const km = (meters / 1000).toFixed(1);
    return `${km} km`;
  };

  return (
    <div className="route-card bg-white rounded-xl shadow-lg p-4">
      <div className="flex items-center gap-2 mb-4">
        <RouteIcon className="w-5 h-5 text-indigo-600" />
        <h3 className="font-bold text-gray-900">
          {allRoutes.length} Route Options
        </h3>
      </div>

      <div className="space-y-3">
        {allRoutes.map((route, index) => {
          const isSelected = index === selectedRouteIndex;
          const isPrimary = index === 0;

          return (
            <button
              key={index}
              onClick={() => onRouteSelect(index)}
              className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-50 shadow-md'
                  : 'border-gray-200 bg-white hover:border-indigo-300 hover:shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  {isPrimary && (
                    <span className="text-xs font-bold px-2 py-1 bg-indigo-600 text-white rounded">
                      RECOMMENDED
                    </span>
                  )}
                  <span className="text-sm font-semibold text-gray-700">
                    Route {index + 1}
                  </span>
                </div>
                <span
                  className={`text-xs font-semibold px-2 py-1 rounded ${getSafetyColor(
                    route.safetyLevel
                  )}`}
                >
                  {route.safetyLevel} Safety
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gray-500" />
                  <span className="text-sm text-gray-700">
                    {formatDuration(route.duration)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-gray-500" />
                  <span className="text-sm text-gray-700">
                    {formatDistance(route.distance)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-gray-500" />
                <div className="flex-1 bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      route.safetyScore >= 80
                        ? 'bg-green-500'
                        : route.safetyScore >= 60
                        ? 'bg-amber-500'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${route.safetyScore}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-gray-600">
                  {route.safetyScore}%
                </span>
              </div>

              {isSelected && route.explanation && (
                <p className="text-xs text-gray-600 mt-3 pt-3 border-t border-gray-200">
                  {route.explanation}
                </p>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 pt-4 border-t border-gray-200">
        <p className="text-xs text-gray-500 text-center">
          💡 Tap a route to view it on the map
        </p>
      </div>
    </div>
  );
}

export default RouteAlternatives;
