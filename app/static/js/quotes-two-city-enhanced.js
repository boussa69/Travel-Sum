/**
 * Enhanced Two-City Quote Form Logic
 * Handles both within-city and inter-city quotes with improved UX
 */

// Distance lookup table for major Egyptian routes (km)
const CITY_DISTANCES = {
    'cairo-luxor': 650,
    'cairo-aswan': 850,
    'cairo-hurghada': 460,
    'cairo-sharm': 500,
    'luxor-aswan': 220,
    'luxor-hurghada': 280,
    'cairo-alexandria': 220,
    'alexandria-luxor': 870,
    'alexandria-aswan': 1070
};

// Base pricing per km for different vehicle types
const PRICING_PER_KM = {
    'sedan': 0.8,
    'hiace': 1.2,
    'coaster': 1.8,
    'bus': 2.5
};

// Within-city base rates (EUR)
const WITHIN_CITY_RATES = {
    'sedan': 25,
    'hiace': 35,
    'coaster': 55,
    'bus': 75
};

let selectedCities = {
    pickup: null,
    dropoff: null
};

let currentQuoteData = {
    distance: 0,
    duration: 0,
    baseFare: 0,
    extras: 0,
    total: 0
};

// Initialize the enhanced quote form
document.addEventListener('DOMContentLoaded', function() {
    console.log('Two-City Enhanced Quote System loaded');
    initializeEventListeners();
    updateLocationHints();
});

function initializeEventListeners() {
    // City selection listeners
    const pickupCitySelect = document.getElementById('pickupCity');
    const dropoffCitySelect = document.getElementById('dropoffCity');
    
    if (pickupCitySelect) {
        pickupCitySelect.addEventListener('change', updateRouteCalculation);
    }
    
    if (dropoffCitySelect) {
        dropoffCitySelect.addEventListener('change', updateRouteCalculation);
    }
    
    // Vehicle and passenger listeners
    const paxCountInput = document.getElementById('paxCount');
    const vehicleTypeSelect = document.getElementById('vehicleType');
    
    if (paxCountInput) {
        paxCountInput.addEventListener('change', updatePricing);
    }
    
    if (vehicleTypeSelect) {
        vehicleTypeSelect.addEventListener('change', updatePricing);
    }
    
    // Transfer type listener
    const transferTypeSelect = document.getElementById('transferType');
    if (transferTypeSelect) {
        transferTypeSelect.addEventListener('change', updateTransferTypeOptions);
    }
    
    // Special services listeners
    const specialServices = ['meetGreet', 'luggageHelp', 'childSeats'];
    specialServices.forEach(serviceId => {
        const checkbox = document.getElementById(serviceId);
        if (checkbox) {
            checkbox.addEventListener('change', updatePricing);
        }
    });
    
    // Child seats count listener
    const childSeatsCheckbox = document.getElementById('childSeats');
    const childSeatCountInput = document.getElementById('childSeatCount');
    if (childSeatsCheckbox && childSeatCountInput) {
        childSeatsCheckbox.addEventListener('change', function() {
            childSeatCountInput.disabled = !this.checked;
            if (!this.checked) {
                childSeatCountInput.value = 0;
            }
            updatePricing();
        });
        
        childSeatCountInput.addEventListener('change', updatePricing);
    }
}

function updateRouteCalculation() {
    const pickupCitySelect = document.getElementById('pickupCity');
    const dropoffCitySelect = document.getElementById('dropoffCity');
    
    if (!pickupCitySelect || !dropoffCitySelect) return;
    
    const pickupCityId = pickupCitySelect.value;
    const dropoffCityId = dropoffCitySelect.value;
    
    // Update selected cities
    selectedCities.pickup = pickupCityId ? {
        id: pickupCityId,
        name: pickupCitySelect.options[pickupCitySelect.selectedIndex]?.text?.split(' (')[0] || '',
        code: pickupCitySelect.options[pickupCitySelect.selectedIndex]?.text?.match(/\(([^)]+)\)/)?.[1] || ''
    } : null;
    
    selectedCities.dropoff = dropoffCityId ? {
        id: dropoffCityId,
        name: dropoffCitySelect.options[dropoffCitySelect.selectedIndex]?.text?.split(' (')[0] || '',
        code: dropoffCitySelect.options[dropoffCitySelect.selectedIndex]?.text?.match(/\(([^)]+)\)/)?.[1] || ''
    } : null;
    
    // Show/hide service type badge and update UI
    updateServiceTypeBadge();
    updateLocationHints();
    updateSpecialServicesVisibility();
    calculateRouteDetails();
    updatePricing();
}

function updateServiceTypeBadge() {
    const serviceTypeBadge = document.getElementById('serviceTypeBadge');
    const serviceTypeText = document.getElementById('serviceTypeText');
    
    if (!serviceTypeBadge || !serviceTypeText) return;
    
    if (selectedCities.pickup && selectedCities.dropoff) {
        const isWithinCity = selectedCities.pickup.id === selectedCities.dropoff.id;
        
        serviceTypeBadge.classList.remove('d-none');
        serviceTypeText.textContent = isWithinCity ? 'Within City Service' : 'Inter-City Service';
        
        const badge = serviceTypeBadge.querySelector('.badge');
        badge.className = isWithinCity ? 'badge bg-success fs-6 py-2 px-3' : 'badge bg-warning fs-6 py-2 px-3';
        
        // Auto-suggest transfer type
        const transferTypeSelect = document.getElementById('transferType');
        if (transferTypeSelect && !transferTypeSelect.value) {
            transferTypeSelect.value = isWithinCity ? 'round_trip' : 'one_way';
            updateTransferTypeHint();
        }
        
        // Show/hide inter-city details
        const interCityDetails = document.getElementById('interCityDetails');
        if (interCityDetails) {
            interCityDetails.style.display = isWithinCity ? 'none' : 'block';
        }
        
        // Show route summary sidebar
        const routeSummarySidebar = document.getElementById('routeSummarySidebar');
        if (routeSummarySidebar) {
            routeSummarySidebar.style.display = 'block';
            updateRouteSummaryDisplay();
        }
    } else {
        serviceTypeBadge.classList.add('d-none');
        
        // Hide inter-city details and route summary
        const interCityDetails = document.getElementById('interCityDetails');
        const routeSummarySidebar = document.getElementById('routeSummarySidebar');
        if (interCityDetails) interCityDetails.style.display = 'none';
        if (routeSummarySidebar) routeSummarySidebar.style.display = 'none';
    }
}

function updateLocationHints() {
    const pickupLocationHint = document.getElementById('pickupLocationHint');
    const dropoffLocationHint = document.getElementById('dropoffLocationHint');
    
    if (pickupLocationHint && selectedCities.pickup) {
        pickupLocationHint.textContent = `e.g., "${selectedCities.pickup.name} Airport Terminal 1" or "Four Seasons ${selectedCities.pickup.name}"`;
    }
    
    if (dropoffLocationHint && selectedCities.dropoff) {
        dropoffLocationHint.textContent = `e.g., "Steigenberger ${selectedCities.dropoff.name}" or "${selectedCities.dropoff.name} Attractions"`;
    }
}

function updateSpecialServicesVisibility() {
    // Hide child seats for larger vehicles
    const vehicleTypeSelect = document.getElementById('vehicleType');
    const childSeatsDiv = document.getElementById('childSeats')?.closest('.form-check');
    
    if (vehicleTypeSelect && childSeatsDiv) {
        const vehicleType = vehicleTypeSelect.value;
        const hideChildSeats = vehicleType === 'coaster' || vehicleType === 'bus';
        childSeatsDiv.style.display = hideChildSeats ? 'none' : 'block';
        
        if (hideChildSeats) {
            const childSeatsCheckbox = document.getElementById('childSeats');
            const childSeatCountInput = document.getElementById('childSeatCount');
            if (childSeatsCheckbox) childSeatsCheckbox.checked = false;
            if (childSeatCountInput) {
                childSeatCountInput.value = 0;
                childSeatCountInput.disabled = true;
            }
        }
    }
    
    // Show/hide meet & greet for airport pickups
    const pickupTypeSelect = document.getElementById('pickupType');
    const meetGreetDiv = document.getElementById('meetGreet')?.closest('.form-check');
    
    if (pickupTypeSelect && meetGreetDiv) {
        const isAirport = pickupTypeSelect.value === 'airport';
        meetGreetDiv.style.display = isAirport ? 'block' : 'none';
        
        if (!isAirport) {
            const meetGreetCheckbox = document.getElementById('meetGreet');
            if (meetGreetCheckbox) meetGreetCheckbox.checked = false;
        }
    }
}

function calculateRouteDetails() {
    if (!selectedCities.pickup || !selectedCities.dropoff) {
        return;
    }
    
    const isWithinCity = selectedCities.pickup.id === selectedCities.dropoff.id;
    
    if (isWithinCity) {
        // Within city - estimated values
        currentQuoteData.distance = 15;  // Average within-city distance
        currentQuoteData.duration = 30;  // 30 minutes average
    } else {
        // Inter-city - lookup or estimate
        const routeKey = `${selectedCities.pickup.code.toLowerCase()}-${selectedCities.dropoff.code.toLowerCase()}`;
        const reverseRouteKey = `${selectedCities.dropoff.code.toLowerCase()}-${selectedCities.pickup.code.toLowerCase()}`;
        
        let distance = CITY_DISTANCES[routeKey] || CITY_DISTANCES[reverseRouteKey];
        
        if (!distance) {
            // Rough estimate based on coordinates (placeholder)
            distance = 400; // Default inter-city distance
        }
        
        currentQuoteData.distance = distance;
        currentQuoteData.duration = Math.round(distance / 80 * 60); // Assuming 80 km/h average speed
        
        // Update inter-city details form
        const estimatedDistanceInput = document.getElementById('estimatedDistance');
        const estimatedDurationInput = document.getElementById('estimatedDuration');
        
        if (estimatedDistanceInput) estimatedDistanceInput.value = distance;
        if (estimatedDurationInput) estimatedDurationInput.value = (distance / 80).toFixed(1);
        
        // Auto-select driver overnight option for long trips
        const driverOvernightSelect = document.getElementById('driverOvernight');
        if (driverOvernightSelect && distance > 400) {
            driverOvernightSelect.value = 'included';
        }
    }
}

function updateTransferTypeOptions() {
    updateTransferTypeHint();
    
    // Show/hide return details for round trips
    const transferTypeSelect = document.getElementById('transferType');
    const returnDetails = document.getElementById('returnDetails');
    
    if (transferTypeSelect && returnDetails) {
        const showReturnDetails = transferTypeSelect.value === 'round_trip';
        returnDetails.style.display = showReturnDetails ? 'block' : 'none';
    }
    
    updatePricing();
}

function updateTransferTypeHint() {
    const transferTypeHint = document.getElementById('transferTypeHint');
    const transferTypeSelect = document.getElementById('transferType');
    
    if (!transferTypeHint || !transferTypeSelect) return;
    
    const isWithinCity = selectedCities.pickup && selectedCities.dropoff && 
                        selectedCities.pickup.id === selectedCities.dropoff.id;
    
    if (isWithinCity) {
        transferTypeHint.textContent = 'Round-trip recommended for within-city';
    } else {
        transferTypeHint.textContent = 'One-way typical for inter-city routes';
    }
}

function updatePricing() {
    if (!selectedCities.pickup || !selectedCities.dropoff) {
        resetPricingDisplay();
        return;
    }
    
    const vehicleTypeSelect = document.getElementById('vehicleType');
    const paxCountInput = document.getElementById('paxCount');
    const transferTypeSelect = document.getElementById('transferType');
    
    if (!vehicleTypeSelect || !paxCountInput || !transferTypeSelect) return;
    
    const vehicleType = vehicleTypeSelect.value.toLowerCase();
    const paxCount = parseInt(paxCountInput.value) || 2;
    const transferType = transferTypeSelect.value;
    
    const isWithinCity = selectedCities.pickup.id === selectedCities.dropoff.id;
    
    // Calculate base fare
    let baseFare = 0;
    if (isWithinCity) {
        baseFare = WITHIN_CITY_RATES[vehicleType] || 35;
        if (transferType === 'round_trip') baseFare *= 1.8; // 80% more for round trip
        if (transferType === 'hourly') baseFare *= 2; // Hourly rate
        if (transferType === 'full_day') baseFare *= 4; // Full day rate
    } else {
        const perKmRate = PRICING_PER_KM[vehicleType] || 1.2;
        baseFare = currentQuoteData.distance * perKmRate;
        
        // Add driver overnight cost for long trips
        const driverOvernightSelect = document.getElementById('driverOvernight');
        if (driverOvernightSelect && driverOvernightSelect.value === 'included' && currentQuoteData.distance > 400) {
            baseFare += 50; // Driver accommodation cost
        }
    }
    
    // Calculate extras
    let extras = 0;
    
    // Meet & Greet
    const meetGreetCheckbox = document.getElementById('meetGreet');
    if (meetGreetCheckbox && meetGreetCheckbox.checked) {
        extras += 10;
    }
    
    // Luggage Assistance
    const luggageHelpCheckbox = document.getElementById('luggageHelp');
    if (luggageHelpCheckbox && luggageHelpCheckbox.checked) {
        extras += 5;
    }
    
    // Child Seats
    const childSeatsCheckbox = document.getElementById('childSeats');
    const childSeatCountInput = document.getElementById('childSeatCount');
    if (childSeatsCheckbox && childSeatsCheckbox.checked && childSeatCountInput) {
        const childSeatCount = parseInt(childSeatCountInput.value) || 0;
        extras += childSeatCount * 8;
    }
    
    // Update quote data
    currentQuoteData.baseFare = Math.round(baseFare);
    currentQuoteData.extras = extras;
    currentQuoteData.total = currentQuoteData.baseFare + currentQuoteData.extras;
    
    updatePricingDisplay();
}

function updatePricingDisplay() {
    // Update route summary sidebar
    updateRouteSummaryDisplay();
    
    // Update main quote summary (if exists)
    const summaryPrice = document.getElementById('summaryPrice');
    if (summaryPrice) {
        summaryPrice.textContent = `€${currentQuoteData.total}`;
    }
}

function updateRouteSummaryDisplay() {
    const routeOriginCity = document.getElementById('routeOriginCity');
    const routeDestCity = document.getElementById('routeDestCity');
    const routeTypeBadge = document.getElementById('routeTypeBadge');
    const routeDistance = document.getElementById('routeDistance');
    const routeDuration = document.getElementById('routeDuration');
    const routeBaseFare = document.getElementById('routeBaseFare');
    const routeExtras = document.getElementById('routeExtras');
    const routeTotal = document.getElementById('routeTotal');
    
    if (!selectedCities.pickup || !selectedCities.dropoff) return;
    
    const isWithinCity = selectedCities.pickup.id === selectedCities.dropoff.id;
    
    if (routeOriginCity) routeOriginCity.textContent = selectedCities.pickup.name;
    if (routeDestCity) routeDestCity.textContent = selectedCities.dropoff.name;
    
    if (routeTypeBadge) {
        routeTypeBadge.textContent = isWithinCity ? 'Within City' : 'Inter-City';
        routeTypeBadge.className = isWithinCity ? 'badge bg-success' : 'badge bg-warning';
    }
    
    if (routeDistance) routeDistance.textContent = `${currentQuoteData.distance} km`;
    if (routeDuration) {
        const hours = Math.floor(currentQuoteData.duration / 60);
        const minutes = currentQuoteData.duration % 60;
        routeDuration.textContent = hours > 0 ? `${hours}h ${minutes}m` : `${minutes} mins`;
    }
    if (routeBaseFare) routeBaseFare.textContent = `€${currentQuoteData.baseFare}`;
    if (routeExtras) routeExtras.textContent = `€${currentQuoteData.extras}`;
    if (routeTotal) routeTotal.textContent = `€${currentQuoteData.total}`;
}

function resetPricingDisplay() {
    currentQuoteData = { distance: 0, duration: 0, baseFare: 0, extras: 0, total: 0 };
    
    const routeDistance = document.getElementById('routeDistance');
    const routeDuration = document.getElementById('routeDuration');
    const routeBaseFare = document.getElementById('routeBaseFare');
    const routeExtras = document.getElementById('routeExtras');
    const routeTotal = document.getElementById('routeTotal');
    
    if (routeDistance) routeDistance.textContent = '-- km';
    if (routeDuration) routeDuration.textContent = '-- mins';
    if (routeBaseFare) routeBaseFare.textContent = '€--';
    if (routeExtras) routeExtras.textContent = '€--';
    if (routeTotal) routeTotal.textContent = '€--';
}

// Export for global access
window.updateRouteCalculation = updateRouteCalculation;
window.updatePricing = updatePricing;
window.updatePickupOptions = function() { updateSpecialServicesVisibility(); };
window.updateDropoffOptions = function() { updateSpecialServicesVisibility(); };