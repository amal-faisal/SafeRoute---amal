import { useState, useEffect } from 'react';

const Route = ({
    selectedLevel,
    onRouteCalculated,
    setLoading,
    setError
}) => {
    const [destination, setDestination] = useState('');
    const [origin, setOrigin] = useState(null);

    useEffect(() => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    setOrigin({
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    });
                },
                (error) => {
                    console.error('Error getting location:', error);
                    if (setError) {
                        setError(mapGeolocationError(error));
                    }
                }
            );
        } else {
            if (setError) {
                setError('Geolocation is not supported by your browser.');
            }
        }
    }, [setError]);

    const mapGeolocationError = (error) => {
        switch (error.code) {
            case error.PERMISSION_DENIED:
                return 'Location access denied. Please enable location to find a safe route.';
            case error.POSITION_UNAVAILABLE:
                return 'Location information is unavailable.';
            case error.TIMEOUT:
                return 'Location request timed out.';
            default:
                return 'An unknown error occurred while getting location.';
        }
    };

    const handleSubmit = async () => {
        if (!destination) {
            if (setError) setError('Please enter a destination.');
            return;
        }
        if (!origin) {
            if (setError) setError('Getting your location. Please try again in a moment.');
            return;
        }

        if (setLoading) setLoading(true);
        if (setError) setError(null);

        try {
            // geocode destination
            const geocodeUrl = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
                destination
            )}.json?access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`;
            const geocodeRes = await fetch(geocodeUrl);
            const geocodeData = await geocodeRes.json();

            if (!geocodeData.features || geocodeData.features.length === 0) {
                throw new Error('Destination not found. Please try a different address.');
            }

            const destCoords = {
                lng: geocodeData.features[0].center[0],
                lat: geocodeData.features[0].center[1],
            };

            // call backend
            const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';
            const response = await fetch(`${API_URL}/api/route`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    origin,
                    destination: destCoords,
                    safetyLevel: (selectedLevel || 'Balanced').toLowerCase(),
                    timeOfDay: new Date().getHours(),
                }),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.message || 'Failed to calculate route');
            }

            const routeData = await response.json();
            if (onRouteCalculated) onRouteCalculated(routeData);
        } catch (err) {
            console.error(err);
            if (setError) setError(err.message);
        } finally {
            if (setLoading) setLoading(false);
        }
    };

    return (
        <div className="w-100 px-4 py-5 flex flex-col gap-5 bg-white rounded-xl">
            <div>
                <label className="block text-sm font-medium mb-2 text-gray-700">
                    Your location
                </label>
                <input
                    placeholder="Current location"
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-gray-900 bg-gray-50"
                    value={origin ? 'Using current location' : ''}
                    onChange={() => { }}
                    readOnly
                />
            </div>
            <div>
                <label className="block text-sm font-medium mb-2 text-gray-700">
                    Destination
                </label>
                <input
                    placeholder="Enter Destination"
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-gray-900"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                />
            </div>

            <button
                className="w-full px-3 py-2 text-white font-medium rounded-lg bg-black hover:opacity-90"
                onClick={handleSubmit}
            >
                Find safe route
            </button>
        </div>
    );
};

export default Route;