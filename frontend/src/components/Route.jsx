import { useState, useEffect, useRef } from 'react';

const Route = ({
    selectedLevel,
    onRouteCalculated,
    setLoading,
    setError
}) => {
    const [destination, setDestination] = useState('');
    const [origin, setOrigin] = useState(null);
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [sessionToken, setSessionToken] = useState('');
    const [selectedCoords, setSelectedCoords] = useState(null);
    const suggestionsRef = useRef(null);

    // Generate a session token when component mounts
    useEffect(() => {
        setSessionToken(generateUUID());
    }, []);

    // Generate UUID for session token
    const generateUUID = () => {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    };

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

    // Close suggestions when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (suggestionsRef.current && !suggestionsRef.current.contains(event.target)) {
                setShowSuggestions(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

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

    // Fetch suggestions from Search Box API
    const fetchSuggestions = async (query) => {
        if (!query || query.length < 1) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        try {
            const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
            const proximityParam = origin
                ? `&proximity=${origin.lng},${origin.lat}`
                : '';

            const suggestUrl = `https://api.mapbox.com/search/searchbox/v1/suggest?q=${encodeURIComponent(
                query
            )}&language=en&limit=5&session_token=${sessionToken}${proximityParam}&access_token=${MAPBOX_TOKEN}`;

            console.log('Fetching suggestions for:', query);
            const response = await fetch(suggestUrl);
            const data = await response.json();

            console.log('Suggestions response:', data);

            if (data.suggestions && data.suggestions.length > 0) {
                setSuggestions(data.suggestions);
                setShowSuggestions(true);
            } else {
                setSuggestions([]);
                setShowSuggestions(false);
            }
        } catch (error) {
            console.error('Error fetching suggestions:', error);
            setSuggestions([]);
        }
    };

    // Retrieve full details when a suggestion is selected
    const retrieveSuggestion = async (mapboxId) => {
        try {
            const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
            const retrieveUrl = `https://api.mapbox.com/search/searchbox/v1/retrieve/${mapboxId}?session_token=${sessionToken}&access_token=${MAPBOX_TOKEN}`;

            console.log('Retrieving suggestion:', mapboxId);
            const response = await fetch(retrieveUrl);
            const data = await response.json();

            console.log('Retrieve response:', data);

            if (data.features && data.features.length > 0) {
                const feature = data.features[0];
                const coords = {
                    lng: feature.geometry.coordinates[0],
                    lat: feature.geometry.coordinates[1]
                };

                // Set the destination text to the full address
                setDestination(feature.properties.full_address || feature.properties.name);
                setShowSuggestions(false);
                setSuggestions([]);

                // Generate new session token for next search
                setSessionToken(generateUUID());

                return coords;
            }
        } catch (error) {
            console.error('Error retrieving suggestion:', error);
            if (setError) setError('Failed to retrieve location details');
        }
        return null;
    };

    // Handle destination input change
    const handleDestinationChange = (e) => {
        const value = e.target.value;
        setDestination(value);
        setSelectedCoords(null); // Clear stored coords when user types
        fetchSuggestions(value);
    };

    // Handle suggestion selection
    const handleSuggestionClick = async (suggestion) => {
        const coords = await retrieveSuggestion(suggestion.mapbox_id);
        if (coords) {
            setSelectedCoords(coords); // Store coordinates for route calculation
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
            const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
            const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

            // Use stored coordinates if available (from suggestion selection)
            let destCoords = selectedCoords;

            // Fallback to forward geocoding if no stored coordinates
            if (!destCoords) {
                const forwardUrl = `https://api.mapbox.com/search/searchbox/v1/forward?q=${encodeURIComponent(
                    destination
                )}&access_token=${MAPBOX_TOKEN}`;

                const response = await fetch(forwardUrl);
                const data = await response.json();

                if (!data.features || data.features.length === 0) {
                    throw new Error('Destination not found. Please try a different address.');
                }

                destCoords = {
                    lng: data.features[0].geometry.coordinates[0],
                    lat: data.features[0].geometry.coordinates[1]
                };
            }

            // Log the data being sent to backend
            const requestPayload = {
                origin,
                destination: destCoords,
                safetyLevel: (selectedLevel || 'Balanced').toLowerCase(),
                timeOfDay: new Date().getHours(),
            };

            console.log('Sending to backend:', JSON.stringify(requestPayload, null, 2));
            console.log('Origin:', JSON.stringify(origin));
            console.log('Destination:', JSON.stringify(destCoords));

            // Call backend
            const response = await fetch(`${API_URL}/api/route`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestPayload),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                console.error('Backend error:', errorData);
                throw new Error(errorData.message || 'Failed to calculate route');
            }

            const routeData = await response.json();
            console.log('Route data received:', routeData);
            if (onRouteCalculated) onRouteCalculated(routeData);
        } catch (err) {
            console.error(err);
            if (setError) setError(err.message);
        } finally {
            if (setLoading) setLoading(false);
        }
    };

    return (
        <div className="w-full max-w-md px-4 py-5 flex flex-col gap-5 bg-white rounded-xl">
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

            <div className="relative" ref={suggestionsRef}>
                <label className="block text-sm font-medium mb-2 text-gray-700">
                    Destination
                </label>
                <input
                    placeholder="Enter Destination"
                    className="w-full px-3 py-2 border border-gray-400 rounded-lg text-gray-900"
                    value={destination}
                    onChange={handleDestinationChange}
                    onFocus={() => {
                        if (suggestions.length > 0) {
                            setShowSuggestions(true);
                        }
                    }}
                />

                {showSuggestions && suggestions.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {suggestions.map((suggestion) => (
                            <div
                                key={suggestion.mapbox_id}
                                className="px-4 py-3 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                                onClick={() => handleSuggestionClick(suggestion)}
                            >
                                <div className="font-medium text-gray-900">
                                    {suggestion.name}
                                </div>
                                {suggestion.place_formatted && (
                                    <div className="text-sm text-gray-600 mt-1">
                                        {suggestion.place_formatted}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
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


























// import { useState, useEffect, useRef } from 'react';

// const Route = ({
//     selectedLevel,
//     onRouteCalculated,
//     setLoading,
//     setError
// }) => {
//     const [destination, setDestination] = useState('');
//     const [origin, setOrigin] = useState(null);
//     const [suggestions, setSuggestions] = useState([]);
//     const [showSuggestions, setShowSuggestions] = useState(false);
//     const [sessionToken, setSessionToken] = useState('');
//     const [selectedCoords, setSelectedCoords] = useState(null);
//     const suggestionsRef = useRef(null);

//     // Generate a session token when component mounts
//     useEffect(() => {
//         setSessionToken(generateUUID());
//     }, []);

//     // Generate UUID for session token
//     const generateUUID = () => {
//         return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
//             const r = Math.random() * 16 | 0;
//             const v = c === 'x' ? r : (r & 0x3 | 0x8);
//             return v.toString(16);
//         });
//     };

//     useEffect(() => {
//         if (navigator.geolocation) {
//             navigator.geolocation.getCurrentPosition(
//                 (position) => {
//                     setOrigin({
//                         lat: position.coords.latitude,
//                         lng: position.coords.longitude
//                     });
//                 },
//                 (error) => {
//                     console.error('Error getting location:', error);
//                     if (setError) {
//                         setError(mapGeolocationError(error));
//                     }
//                 }
//             );
//         } else {
//             if (setError) {
//                 setError('Geolocation is not supported by your browser.');
//             }
//         }
//     }, [setError]);

//     // Close suggestions when clicking outside
//     useEffect(() => {
//         const handleClickOutside = (event) => {
//             if (suggestionsRef.current && !suggestionsRef.current.contains(event.target)) {
//                 setShowSuggestions(false);
//             }
//         };

//         document.addEventListener('mousedown', handleClickOutside);
//         return () => document.removeEventListener('mousedown', handleClickOutside);
//     }, []);

//     const mapGeolocationError = (error) => {
//         switch (error.code) {
//             case error.PERMISSION_DENIED:
//                 return 'Location access denied. Please enable location to find a safe route.';
//             case error.POSITION_UNAVAILABLE:
//                 return 'Location information is unavailable.';
//             case error.TIMEOUT:
//                 return 'Location request timed out.';
//             default:
//                 return 'An unknown error occurred while getting location.';
//         }
//     };

//     // Fetch suggestions from Search Box API
//     const fetchSuggestions = async (query) => {
//         if (!query || query.length < 1) {
//             setSuggestions([]);
//             setShowSuggestions(false);
//             return;
//         }

//         try {
//             const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
//             const proximityParam = origin
//                 ? `&proximity=${origin.lng},${origin.lat}`
//                 : '';

//             const suggestUrl = `https://api.mapbox.com/search/searchbox/v1/suggest?q=${encodeURIComponent(
//                 query
//             )}&language=en&limit=5&session_token=${sessionToken}${proximityParam}&access_token=${MAPBOX_TOKEN}`;

//             console.log('Fetching suggestions for:', query);
//             const response = await fetch(suggestUrl);
//             const data = await response.json();

//             console.log('Suggestions response:', data);

//             if (data.suggestions && data.suggestions.length > 0) {
//                 setSuggestions(data.suggestions);
//                 setShowSuggestions(true);
//             } else {
//                 setSuggestions([]);
//                 setShowSuggestions(false);
//             }
//         } catch (error) {
//             console.error('Error fetching suggestions:', error);
//             setSuggestions([]);
//         }
//     };

//     // Retrieve full details when a suggestion is selected
//     const retrieveSuggestion = async (mapboxId) => {
//         try {
//             const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
//             const retrieveUrl = `https://api.mapbox.com/search/searchbox/v1/retrieve/${mapboxId}?session_token=${sessionToken}&access_token=${MAPBOX_TOKEN}`;

//             console.log('Retrieving suggestion:', mapboxId);
//             const response = await fetch(retrieveUrl);
//             const data = await response.json();

//             console.log('Retrieve response:', data);

//             if (data.features && data.features.length > 0) {
//                 const feature = data.features[0];
//                 const coords = {
//                     lng: feature.geometry.coordinates[0],
//                     lat: feature.geometry.coordinates[1]
//                 };

//                 // Set the destination text to the full address
//                 setDestination(feature.properties.full_address || feature.properties.name);
//                 setShowSuggestions(false);
//                 setSuggestions([]);

//                 // Generate new session token for next search
//                 setSessionToken(generateUUID());

//                 return coords;
//             }
//         } catch (error) {
//             console.error('Error retrieving suggestion:', error);
//             if (setError) setError('Failed to retrieve location details');
//         }
//         return null;
//     };

//     // Handle destination input change
//     const handleDestinationChange = (e) => {
//         const value = e.target.value;
//         setDestination(value);
//         setSelectedCoords(null); // Clear stored coords when user types
//         fetchSuggestions(value);
//     };

//     // Handle suggestion selection
//     const handleSuggestionClick = async (suggestion) => {
//         const coords = await retrieveSuggestion(suggestion.mapbox_id);
//         if (coords) {
//             setSelectedCoords(coords); // Store coordinates for route calculation
//         }
//     };

//     const handleSubmit = async () => {
//         if (!destination) {
//             if (setError) setError('Please enter a destination.');
//             return;
//         }
//         if (!origin) {
//             if (setError) setError('Getting your location. Please try again in a moment.');
//             return;
//         }

//         if (setLoading) setLoading(true);
//         if (setError) setError(null);

//         try {
//             const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
//             const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

//             // Use stored coordinates if available (from suggestion selection)
//             let destCoords = selectedCoords;

//             // Fallback to forward geocoding if no stored coordinates
//             if (!destCoords) {
//                 const forwardUrl = `https://api.mapbox.com/search/searchbox/v1/forward?q=${encodeURIComponent(
//                     destination
//                 )}&access_token=${MAPBOX_TOKEN}`;

//                 const response = await fetch(forwardUrl);
//                 const data = await response.json();

//                 if (!data.features || data.features.length === 0) {
//                     throw new Error('Destination not found. Please try a different address.');
//                 }

//                 destCoords = {
//                     lng: data.features[0].geometry.coordinates[0],
//                     lat: data.features[0].geometry.coordinates[1]
//                 };
//             }

//             // Log the data being sent to backend
//             const requestPayload = {
//                 origin,
//                 destination: destCoords,
//                 safetyLevel: (selectedLevel || 'Balanced').toLowerCase(),
//                 timeOfDay: new Date().getHours(),
//             };

//             console.log('Sending to backend:', JSON.stringify(requestPayload, null, 2));
//             console.log('Origin:', JSON.stringify(origin));
//             console.log('Destination:', JSON.stringify(destCoords));

//             // Call backend
//             const response = await fetch(`${API_URL}/api/route`, {
//                 method: 'POST',
//                 headers: { 'Content-Type': 'application/json' },
//                 body: JSON.stringify(requestPayload),
//             });

//             if (!response.ok) {
//                 const errorData = await response.json().catch(() => ({}));
//                 console.error('Backend error:', errorData);
//                 throw new Error(errorData.message || 'Failed to calculate route');
//             }

//             const routeData = await response.json();
//             console.log('Route data received:', routeData);
//             if (onRouteCalculated) onRouteCalculated(routeData);
//         } catch (err) {
//             console.error(err);
//             if (setError) setError(err.message);
//         } finally {
//             if (setLoading) setLoading(false);
//         }
//     };

//     return (
//         <div className="w-100 px-4 py-5 flex flex-col gap-5 bg-white rounded-xl">
//             <div>
//                 <label className="block text-sm font-medium mb-2 text-gray-700">
//                     Your location
//                 </label>
//                 <input
//                     placeholder="Current location"
//                     className="w-full px-3 py-2 border border-gray-400 rounded-lg text-gray-900 bg-gray-50"
//                     value={origin ? 'Using current location' : ''}
//                     onChange={() => { }}
//                     readOnly
//                 />
//             </div>

//             <div className="relative" ref={suggestionsRef}>
//                 <label className="block text-sm font-medium mb-2 text-gray-700">
//                     Destination
//                 </label>
//                 <input
//                     placeholder="Enter Destination"
//                     className="w-full px-3 py-2 border border-gray-400 rounded-lg text-gray-900"
//                     value={destination}
//                     onChange={handleDestinationChange}
//                     onFocus={() => {
//                         if (suggestions.length > 0) {
//                             setShowSuggestions(true);
//                         }
//                     }}
//                 />

//                 {showSuggestions && suggestions.length > 0 && (
//                     <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
//                         {suggestions.map((suggestion) => (
//                             <div
//                                 key={suggestion.mapbox_id}
//                                 className="px-4 py-3 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
//                                 onClick={() => handleSuggestionClick(suggestion)}
//                             >
//                                 <div className="font-medium text-gray-900">
//                                     {suggestion.name}
//                                 </div>
//                                 {suggestion.place_formatted && (
//                                     <div className="text-sm text-gray-600 mt-1">
//                                         {suggestion.place_formatted}
//                                     </div>
//                                 )}
//                             </div>
//                         ))}
//                     </div>
//                 )}
//             </div>

//             <button
//                 className="w-full px-3 py-2 text-white font-medium rounded-lg bg-black hover:opacity-90"
//                 onClick={handleSubmit}
//             >
//                 Find safe route
//             </button>
//         </div>
//     );
// };

// export default Route;