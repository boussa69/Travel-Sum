// Tour Map Functionality

/**
 * Initialize the Leaflet map and plot the tour route
 */
function initTourMap() {
    // Check if the map container exists
    const mapContainer = document.getElementById('tourMap');
    if (!mapContainer) {
        console.log('Map container not found - skipping map initialization');
        return;
    }
    
    // Check if Leaflet is loaded
    if (typeof L === 'undefined') {
        console.error('Leaflet library not loaded');
        return;
    }
    
    try {
        // Initialize map with default view (centered on Egypt)
        const map = L.map('tourMap').setView([26.8206, 30.8025], 6);
        
        // Add the tile layer (OpenStreetMap)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap contributors</a>'
        }).addTo(map);
        
        // Add map to global scope for later access
        window.tourMap = map;
        
        console.log('Map initialized successfully');
        
        // Load and plot the tour points
        plotTourRoute();
        
        // Setup event listeners
        setupMapControls();
    } catch (error) {
        console.error('Error initializing map:', error);
    }
}

/**
 * Plot the tour route on the map
 */
function plotTourRoute() {
    try {
        const map = window.tourMap;
        if (!map) {
            console.log('Map not initialized, cannot plot route');
            return;
        }
        
        // Clear existing layers except the tile layer
        map.eachLayer(layer => {
            if (layer instanceof L.Marker || layer instanceof L.Polyline) {
                map.removeLayer(layer);
            }
        });
        
        // Get city stay information
        const cityStays = getCityStayData();
        
        console.log('Found cities for map:', cityStays.length);
        
        // Create markers for each city
        const markers = [];
        const points = [];
        
        cityStays.forEach((city, index) => {
            if (!city.coordinates) {
                console.log('Missing coordinates for:', city.name);
                return;
            }
            
            // Create marker
            const marker = L.marker(city.coordinates)
                .addTo(map)
                .bindPopup(`<strong>${city.name}</strong><br>Tour Stop #${index + 1}`);
            
            markers.push(marker);
            points.push(city.coordinates);
        });
        
        // Add line connecting all points in sequence
        if (points.length > 1) {
            const polyline = L.polyline(points, {
                color: '#0d6efd',
                weight: 3,
                opacity: 0.7,
                lineJoin: 'round'
            }).addTo(map);
            
            // Fit map to show all points
            map.fitBounds(polyline.getBounds(), { padding: [30, 30] });
        } else if (points.length === 1) {
            // If only one point, center on it
            map.setView(points[0], 10);
        } else {
            console.log('No points to plot on map');
        }
    } catch (error) {
        console.error('Error plotting tour route:', error);
    }
}

/**
 * Get city stay data from various sources
 */
function getCityStayData() {
    const cityStays = [];
    
    try {
        // First, try to find city-stay-item elements
        const stayElements = document.querySelectorAll('.city-stay-item');
        if (stayElements && stayElements.length > 0) {
            stayElements.forEach(el => {
                try {
                    const cityId = el.dataset.cityId;
                    const cityName = el.dataset.cityName;
                    if (cityName) {
                        cityStays.push({
                            id: cityId,
                            name: cityName,
                            coordinates: getCityCoordinates(cityName)
                        });
                    }
                } catch (err) {
                    console.error('Error processing city stay element:', err);
                }
            });
        } else {
            console.log('No city-stay-item elements found');
        }
        
        // If no city stays found, try to extract from the transport segment cards
        if (cityStays.length === 0) {
            const segmentCards = document.querySelectorAll('.segment-card.transport-card');
            if (segmentCards && segmentCards.length > 0) {
                const uniqueCities = new Map();
                
                segmentCards.forEach(card => {
                    try {
                        const segmentText = card.innerText;
                        // Try to extract city names
                        const fromCity = extractFromCity(segmentText);
                        const toCity = extractToCity(segmentText);
                        
                        if (fromCity && !uniqueCities.has(fromCity)) {
                            uniqueCities.set(fromCity, getCityCoordinates(fromCity));
                        }
                        
                        if (toCity && !uniqueCities.has(toCity)) {
                            uniqueCities.set(toCity, getCityCoordinates(toCity));
                        }
                    } catch (err) {
                        console.error('Error processing segment card:', err);
                    }
                });
                
                uniqueCities.forEach((coordinates, name) => {
                    cityStays.push({
                        name: name,
                        coordinates: coordinates
                    });
                });
            } else {
                console.log('No transport-card elements found');
            }
        }
        
        // If extraction still failed, use data from select elements
        if (cityStays.length === 0) {
            // Try to find city names in the city select dropdown
            const citySelect = document.getElementById('cityCodeSelect');
            if (citySelect) {
                const options = citySelect.options;
                for (let i = 0; i < options.length; i++) {
                    if (options[i].value) {
                        const optionText = options[i].text;
                        const cityName = optionText.split(',')[0]; // Extract city name before comma
                        if (cityName) {
                            cityStays.push({
                                name: cityName,
                                coordinates: getCityCoordinates(cityName)
                            });
                        }
                    }
                }
            }
        }
        
        // If we still have no cities, use a default set for demonstration
        if (cityStays.length === 0) {
            // Default demo data for Egypt tour
            cityStays.push(
                { name: 'Cairo', coordinates: [30.0444, 31.2357] },
                { name: 'Luxor', coordinates: [25.6872, 32.6396] },
                { name: 'Aswan', coordinates: [24.0889, 32.8998] },
                { name: 'Hurghada', coordinates: [27.2578, 33.8116] }
            );
            console.log('Using default city data for map');
        }
    } catch (error) {
        console.error('Error getting city stay data:', error);
        // Return default cities if an error occurs
        return [
            { name: 'Cairo', coordinates: [30.0444, 31.2357] },
            { name: 'Luxor', coordinates: [25.6872, 32.6396] }
        ];
    }
    
    return cityStays;
}

/**
 * Set up map control event listeners
 */
function setupMapControls() {
    try {
        const toggleBtn = document.getElementById('toggleMapBtn');
        if (!toggleBtn) {
            console.log('Toggle button not found, skipping map controls setup');
            return;
        }
        
        // Add an event listener to the toggle button
        toggleBtn.addEventListener('click', function() {
            try {
                const mapContainer = document.getElementById('tourMap');
                if (!mapContainer) {
                    console.error('Map container not found when trying to toggle size');
                    return;
                }
                
                const isExpanded = mapContainer.style.height === '600px';
                
                if (isExpanded) {
                    // Collapse
                    mapContainer.style.height = '300px';
                    this.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-maximize-2 me-1"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg> Expand';
                } else {
                    // Expand
                    mapContainer.style.height = '600px';
                    this.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-minimize-2 me-1"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg> Collapse';
                }
                
                // Update the map size after container resize
                setTimeout(() => {
                    if (window.tourMap) {
                        window.tourMap.invalidateSize();
                        console.log('Map size updated after toggle');
                    } else {
                        console.error('Cannot resize map - tourMap not available');
                    }
                }, 300);
            } catch (error) {
                console.error('Error toggling map size:', error);
            }
        });
        
        console.log('Map controls setup completed');
        
        // Set up integration with other UI elements
        // Update map on city changes
        const addCityButton = document.getElementById('addCityButton');
        if (addCityButton) {
            addCityButton.addEventListener('click', function() {
                // Wait for the DOM to update after city is added
                setTimeout(() => {
                    console.log('City added, updating map');
                    plotTourRoute();
                }, 500);
            });
        }
        
    } catch (error) {
        console.error('Error setting up map controls:', error);
    }
}

/**
 * Helper to extract origin city from segment text
 */
function extractFromCity(text) {
    // Simplified extraction - would need a more robust approach in production
    const fromPattern = /From:\s*([\w\s]+)\s*To:/i;
    const match = text.match(fromPattern);
    return match ? match[1].trim() : null;
}

/**
 * Helper to extract destination city from segment text
 */
function extractToCity(text) {
    // Simplified extraction - would need a more robust approach in production
    const toPattern = /To:\s*([\w\s]+)/i;
    const match = text.match(toPattern);
    return match ? match[1].trim() : null;
}

/**
 * Get coordinates for a city by name
 * This is a fallback with hardcoded values for demo purposes
 */
function getCityCoordinates(cityName) {
    // Map of city names to coordinates (latitude, longitude)
    const cityCoordinates = {
        'Cairo': [30.0444, 31.2357],
        'Luxor': [25.6872, 32.6396],
        'Aswan': [24.0889, 32.8998],
        'Hurghada': [27.2578, 33.8116],
        'Sharm El Sheikh': [27.9158, 34.3300],
        'Alexandria': [31.2001, 29.9187],
        'Giza': [30.0131, 31.2089],
        'Edfu': [24.9781, 32.8731]
    };
    
    // Check for exact match
    if (cityCoordinates[cityName]) {
        return cityCoordinates[cityName];
    }
    
    // Check for partial match
    for (const city in cityCoordinates) {
        if (cityName.includes(city) || city.includes(cityName)) {
            return cityCoordinates[city];
        }
    }
    
    // Default to Cairo if no match
    return cityCoordinates['Cairo'];
}

// Initialize map when DOM is fully loaded
document.addEventListener('DOMContentLoaded', function() {
    // Allow time for other scripts to initialize
    setTimeout(initTourMap, 500);
    
    // Listen for new city stays being added
    document.addEventListener('citiesUpdated', function() {
        // Replot the route when cities are added/changed
        plotTourRoute();
    });
});
