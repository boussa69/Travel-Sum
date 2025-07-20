// Enhanced location management for quotes form
// Implements the exact behavior specified:
// 1. Pickup/Drop-off City: Autocomplete search returns ID + name
// 2. Location Type: Static enum determines dropdown content
// 3. Specific Location: Dropdown with search OR free-text for Custom
// 4. Transfer Type: Auto-set based on city selection

let currentPickupCityId = null;
let currentDropoffCityId = null;
let availableLocations = {};

// Initialize location functionality
function initializeLocationHandlers() {
    // Add event listeners for city changes
    document.getElementById('pickupCity').addEventListener('change', handlePickupCityChange);
    document.getElementById('dropoffCity').addEventListener('change', handleDropoffCityChange);
    
    // Add event listeners for location type changes
    document.getElementById('pickupType').addEventListener('change', () => updateLocationDropdown('pickup'));
    document.getElementById('dropoffType').addEventListener('change', () => updateLocationDropdown('dropoff'));
    
    // Initialize with current values if any
    handlePickupCityChange();
    handleDropoffCityChange();
}

// Handle pickup city selection
async function handlePickupCityChange() {
    const citySelect = document.getElementById('pickupCity');
    const cityId = parseInt(citySelect.value);
    
    if (cityId && cityId !== currentPickupCityId) {
        currentPickupCityId = cityId;
        await loadLocationsForCity(cityId, 'pickup');
        updateLocationDropdown('pickup');
        updateTransferType();
    }
}

// Handle dropoff city selection  
async function handleDropoffCityChange() {
    const citySelect = document.getElementById('dropoffCity');
    const cityId = parseInt(citySelect.value);
    
    if (cityId && cityId !== currentDropoffCityId) {
        currentDropoffCityId = cityId;
        await loadLocationsForCity(cityId, 'dropoff');
        updateLocationDropdown('dropoff');
        updateTransferType();
    }
}

// Load locations for a specific city
async function loadLocationsForCity(cityId, direction) {
    try {
        const response = await fetch(`/api/v1/catalog/locations?city_id=${cityId}`);
        if (!response.ok) throw new Error('Failed to load locations');
        
        const locations = await response.json();
        availableLocations[`${direction}_${cityId}`] = locations;
        
    } catch (error) {
        console.error('Error loading locations:', error);
        availableLocations[`${direction}_${cityId}`] = [];
    }
}

// Update location dropdown based on type and city
function updateLocationDropdown(direction) {
    const typeSelect = document.getElementById(`${direction}Type`);
    const locationInput = document.getElementById(`${direction}Location`);
    const cityId = direction === 'pickup' ? currentPickupCityId : currentDropoffCityId;
    const selectedType = typeSelect.value;
    
    if (!cityId) return;
    
    // Get locations for this city
    const locations = availableLocations[`${direction}_${cityId}`] || [];
    
    // Handle Custom type - switch to free text input
    if (selectedType === 'custom') {
        // Convert to text input for custom addresses
        locationInput.setAttribute('list', '');
        locationInput.placeholder = 'Enter custom address or location';
        locationInput.value = '';
        return;
    }
    
    // Filter locations by type
    const filteredLocations = locations.filter(loc => loc.type === selectedType);
    
    // Create or update datalist for autocomplete
    let datalistId = `${direction}LocationList`;
    let datalist = document.getElementById(datalistId);
    
    if (!datalist) {
        datalist = document.createElement('datalist');
        datalist.id = datalistId;
        document.body.appendChild(datalist);
    }
    
    // Clear existing options
    datalist.innerHTML = '';
    
    // Add location options
    filteredLocations.forEach(location => {
        const option = document.createElement('option');
        option.value = location.name;
        option.setAttribute('data-location-id', location.id);
        datalist.appendChild(option);
    });
    
    // Set up the input with datalist
    locationInput.setAttribute('list', datalistId);
    locationInput.placeholder = `Select ${selectedType} from list or type to search`;
    
    // Auto-select first option if only one available
    if (filteredLocations.length === 1) {
        locationInput.value = filteredLocations[0].name;
    } else {
        locationInput.value = '';
    }
}

// Auto-set transfer type based on cities
function updateTransferType() {
    const transferTypeSelect = document.getElementById('transferType');
    
    if (!currentPickupCityId || !currentDropoffCityId) return;
    
    // Auto-determine transfer type based on cities
    if (currentPickupCityId !== currentDropoffCityId) {
        // Different cities = Inter-City One-Way
        transferTypeSelect.value = 'one_way';
        showInterCityDetails(true);
        updateServiceTypeBadge('Inter-City One-Way');
    } else {
        // Same city = default to Round Trip (can be changed by user)
        transferTypeSelect.value = 'round_trip';
        showInterCityDetails(false);
        updateServiceTypeBadge('Within City Service');
    }
    
    // Trigger pricing update
    if (typeof updatePricing === 'function') {
        updatePricing();
    }
}

// Show/hide inter-city details
function showInterCityDetails(show) {
    const interCityDetails = document.getElementById('interCityDetails');
    if (interCityDetails) {
        interCityDetails.style.display = show ? 'block' : 'none';
    }
}

// Update service type badge
function updateServiceTypeBadge(text) {
    const badge = document.getElementById('serviceTypeBadge');
    const badgeText = document.getElementById('serviceTypeText');
    
    if (badge && badgeText) {
        badgeText.textContent = text;
        badge.classList.remove('d-none');
    }
}

// Get location data for form submission
function getLocationData(direction) {
    const typeSelect = document.getElementById(`${direction}Type`);
    const locationInput = document.getElementById(`${direction}Location`);
    const cityId = direction === 'pickup' ? currentPickupCityId : currentDropoffCityId;
    
    const locationType = typeSelect.value;
    const locationText = locationInput.value;
    
    // Try to find matching location ID
    let locationId = null;
    if (locationType !== 'custom' && cityId) {
        const locations = availableLocations[`${direction}_${cityId}`] || [];
        const matchingLocation = locations.find(loc => 
            loc.type === locationType && loc.name === locationText
        );
        locationId = matchingLocation ? matchingLocation.id : null;
    }
    
    return {
        city_id: cityId,
        location_id: locationId,
        location_type: locationType,
        location_text: locationText
    };
}

// Export functions for global access
window.initializeLocationHandlers = initializeLocationHandlers;
window.getLocationData = getLocationData;
window.updateTransferType = updateTransferType;