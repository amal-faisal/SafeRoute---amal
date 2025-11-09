import { AlertCircle, Navigation, MapPin } from 'lucide-react';

function ErrorMessage({ error, onDismiss }) {
  if (!error) return null;

  const isDistanceError = error.includes('too far') || error.includes('km away') || error.includes('not walkable') || error.includes('reasonable walking distance');

  return (
    <div className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 max-w-lg w-full mx-4 ${
      isDistanceError ? 'bg-amber-50 border-amber-300' : 'bg-red-50 border-red-200'
    } border-2 rounded-xl shadow-2xl p-5 animate-slide-down`}>
      <div className="flex items-start gap-4">
        <div className={`flex-shrink-0 ${isDistanceError ? 'text-amber-600' : 'text-red-500'}`}>
          {isDistanceError ? (
            <MapPin className="w-7 h-7" />
          ) : (
            <AlertCircle className="w-7 h-7" />
          )}
        </div>
        
        <div className="flex-1">
          <h3 className={`font-bold text-lg mb-2 ${
            isDistanceError ? 'text-amber-900' : 'text-red-900'
          }`}>
            {isDistanceError ? '🚶 Not Walkable Distance' : 'Error'}
          </h3>
          <p className={`text-sm leading-relaxed ${isDistanceError ? 'text-amber-800' : 'text-red-800'}`}>
            {error}
          </p>
          {isDistanceError && (
            <div className="mt-3 p-3 bg-amber-100 rounded-lg border border-amber-200">
              <p className="text-xs text-amber-900 font-medium">
                💡 <strong>Tip:</strong> SafeRoute is designed for walking routes within 50 km. Try searching for a destination closer to your current location.
              </p>
            </div>
          )}
        </div>
        
        {onDismiss && (
          <button
            onClick={onDismiss}
            className={`flex-shrink-0 ${
              isDistanceError ? 'text-amber-500 hover:text-amber-700' : 'text-red-400 hover:text-red-600'
            } transition-colors p-1 rounded-full hover:bg-white/50`}
            aria-label="Dismiss"
          >
            <svg className="w-5 h-5" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" stroke="currentColor">
              <path d="M6 18L18 6M6 6l12 12"></path>
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

export default ErrorMessage;
