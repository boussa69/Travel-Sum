/**
 * Multi-City Transportation Route functionality
 * Handles complex city-to-city transportation planning
 */

let routeState = {
    segments: [],
    cities: [],
    currentSegment: 1
};

// Route type change handler
function handleRouteTypeChange() {
    const routeType = document.querySelector('input[name="routeType"]:checked')?.value;
    updateRouteLogic(routeType);
}

// Update route logic based on type
function updateRouteLogic(routeType) {
    const routeSegments = document.getElementById('routeSegments');
    
    switch (routeType) {
        case 'circular':
            showCircularRouteInfo();
            break;
        case 'linear':
            showLinearRouteInfo();
            break;
        case 'custom':
            showCustomRouteInfo();
            break;
    }
}

// Show circular route information
function showCircularRouteInfo() {
    updateRouteDescription('Your route will return to the starting city. Perfect for round trips that end where they began.');
}

// Show linear route information  
function showLinearRouteInfo() {
    updateRouteDescription('Your route will end in a different city. Great for one-way journeys or connecting to other transportation.');
}

// Show custom route information
function showCustomRouteInfo() {
    updateRouteDescription('Design your own route with complete flexibility. Add cities in any order with custom timing.');
}

// Update route description
function updateRouteDescription(description) {
    const descElement = document.querySelector('.text-muted.small');
    if (descElement) {
        descElement.innerHTML = `<i class="fas fa-info-circle me-1"></i>${description}`;
    }
}

// Add route segment (city)
function addRouteSegment() {
    const routeSegments = document.getElementById('routeSegments');
    routeState.currentSegment++;
    
    const segmentHtml = `
        <div class="route-segment" id="segment-${routeState.currentSegment}" data-segment="${routeState.currentSegment}">
            <!-- Travel arrow -->
            <div class="d-flex align-items-center mb-2">
                <div style="margin-left: 45px;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-muted"><path d="M7 17l9.2-9.2M17 17H7V7"></path></svg>
                    <small class="text-muted ms-2">Travel to next city</small>
                </div>
                <div class="ms-auto">
                    <span class="badge bg-secondary" id="distance-${routeState.currentSegment}">-- km</span>
                    <span class="badge bg-info" id="duration-${routeState.currentSegment}">-- hrs</span>
                </div>
            </div>
            
            <!-- City selection -->
            <div class="d-flex align-items-center mb-3">
                <div class="route-step-number bg-primary text-white rounded-circle d-flex align-items-center justify-content-center me-3" style="width: 30px; height: 30px; font-size: 0.8rem;">${routeState.currentSegment}</div>
                <div class="flex-grow-1">
                    <select class="form-select city-select" onchange="updateRouteCalculation()" required>
                        <option value="" disabled selected>Select destination city</option>
                        ${getCityOptions()}
                    </select>
                </div>
                <button type="button" class="btn btn-sm btn-outline-danger ms-2" onclick="removeRouteSegment(${routeState.currentSegment})">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
            </div>
            
            <!-- Segment details -->
            <div class="row mb-3" style="margin-left: 45px;">
                <div class="col-md-4">
                    <label class="form-label">Days in city</label>
                    <input type="number" class="form-control" min="1" value="2" onchange="updateStayDuration(${routeState.currentSegment}, this.value)">
                </div>
                <div class="col-md-4">
                    <label class="form-label">Departure time</label>
                    <input type="time" class="form-control" value="09:00">
                </div>
                <div class="col-md-4">
                    <label class="form-label">Vehicle for this leg</label>
                    <select class="form-select">
                        <option value="">Use main vehicle</option>
                        <option value="upgrade">Upgrade vehicle</option>
                        <option value="downgrade">Economy option</option>
                    </select>
                </div>
            </div>
        </div>
    `;
    
    routeSegments.insertAdjacentHTML('beforeend', segmentHtml);
    updateRouteCalculation();
}

// Remove route segment
function removeRouteSegment(segmentNumber) {
    const segment = document.getElementById(`segment-${segmentNumber}`);
    if (segment) {
        segment.remove();
        renumberRouteSegments();
        updateRouteCalculation();
    }
}

// Renumber route segments
function renumberRouteSegments() {
    const segments = document.querySelectorAll('.route-segment');
    segments.forEach((segment, index) => {
        const number = index + 2; // Start from 2 since 1 is the starting city
        segment.id = `segment-${number}`;
        segment.dataset.segment = number;
        
        // Update step number
        const stepNumber = segment.querySelector('.route-step-number');
        if (stepNumber) {
            stepNumber.textContent = number;
        }
        
        // Update onclick handlers
        const removeBtn = segment.querySelector('.btn-outline-danger');
        if (removeBtn) {
            removeBtn.setAttribute('onclick', `removeRouteSegment(${number})`);
        }
        
        // Update input onchange handlers
        const stayInput = segment.querySelector('input[type="number"]');
        if (stayInput) {
            stayInput.setAttribute('onchange', `updateStayDuration(${number}, this.value)`);
        }
    });
    
    routeState.currentSegment = segments.length + 1;
}

// Get city options HTML
function getCityOptions() {
    // This would normally fetch from the server, using mock data for demo
    const cities = [
        { id: 1, name: 'Cairo', code: 'CAI' },
        { id: 2, name: 'Alexandria', code: 'ALX' },
        { id: 3, name: 'Luxor', code: 'LXR' },
        { id: 4, name: 'Aswan', code: 'ASW' },
        { id: 5, name: 'Hurghada', code: 'HRG' },
        { id: 6, name: 'Sharm El Sheikh', code: 'SSH' }
    ];
    
    return cities.map(city => 
        `<option value="${city.id}">${city.name} (${city.code})</option>`
    ).join('');
}

// Update route calculation
function updateRouteCalculation() {
    const selectedCities = [];
    const startCity = document.getElementById('startCity')?.value;
    
    if (startCity) {
        selectedCities.push(startCity);
    }
    
    // Get all selected cities from route segments
    const citySelects = document.querySelectorAll('.city-select');
    citySelects.forEach(select => {
        if (select.value) {
            selectedCities.push(select.value);
        }
    });
    
    if (selectedCities.length >= 2) {
        calculateRouteMetrics(selectedCities);
        updateRouteSummary(selectedCities);
    }
}

// Calculate route metrics (mock implementation)
function calculateRouteMetrics(cities) {
    // This would normally call the backend API
    const mockDistances = {
        '1-2': { distance: 220, duration: 3.5, cost: 180 }, // Cairo to Alexandria
        '1-3': { distance: 670, duration: 8.5, cost: 420 }, // Cairo to Luxor
        '3-4': { distance: 200, duration: 3.0, cost: 150 }, // Luxor to Aswan
        '1-5': { distance: 460, duration: 5.5, cost: 320 }, // Cairo to Hurghada
        '2-6': { distance: 540, duration: 6.5, cost: 380 }  // Alexandria to Sharm
    };
    
    // Update segment displays
    for (let i = 0; i < cities.length - 1; i++) {
        const key = `${cities[i]}-${cities[i + 1]}`;
        const metrics = mockDistances[key] || { distance: 250, duration: 4.0, cost: 200 };
        
        const distanceElement = document.getElementById(`distance-${i + 2}`);
        const durationElement = document.getElementById(`duration-${i + 2}`);
        
        if (distanceElement) {
            distanceElement.textContent = `${metrics.distance} km`;
        }
        if (durationElement) {
            distanceElement.textContent = `${metrics.duration} hrs`;
        }
    }
}

// Update route summary
function updateRouteSummary(cities) {
    const summary = document.getElementById('itinerarySummary');
    const summaryContent = document.getElementById('itinerarySummaryContent');
    
    if (!summary || !summaryContent) return;
    
    // Calculate total cost (mock)
    const totalCost = cities.length * 200; // Base calculation
    
    document.getElementById('itineraryTotalCost').textContent = formatPrice(totalCost);
    
    // Generate summary content
    const routeType = document.querySelector('input[name="routeType"]:checked')?.value;
    const startDate = document.getElementById('itineraryStartDate')?.value;
    const endDate = document.getElementById('itineraryEndDate')?.value;
    const passengers = document.getElementById('itineraryPaxCount')?.value || 2;
    
    const summaryHtml = `
        <div class="mb-3">
            <strong>Route Overview:</strong>
            <div class="text-muted small">
                ${cities.length} cities • ${routeType} route • ${passengers} passengers
                ${startDate && endDate ? `• ${startDate} to ${endDate}` : ''}
            </div>
        </div>
        
        <div class="mb-3">
            <strong>Transportation Segments:</strong>
            <div class="mt-2">
                ${generateSegmentSummary(cities)}
            </div>
        </div>
        
        <div class="row text-center">
            <div class="col-md-3">
                <div class="small text-muted">Total Distance</div>
                <div class="fw-bold">${calculateTotalDistance(cities)} km</div>
            </div>
            <div class="col-md-3">
                <div class="small text-muted">Travel Time</div>
                <div class="fw-bold">${calculateTotalDuration(cities)} hours</div>
            </div>
            <div class="col-md-3">
                <div class="small text-muted">Cities</div>
                <div class="fw-bold">${cities.length}</div>
            </div>
            <div class="col-md-3">
                <div class="small text-muted">Vehicle Days</div>
                <div class="fw-bold">${calculateVehicleDays()} days</div>
            </div>
        </div>
    `;
    
    summaryContent.innerHTML = summaryHtml;
    summary.style.display = 'block';
}

// Generate segment summary
function generateSegmentSummary(cities) {
    const cityNames = ['Cairo', 'Alexandria', 'Luxor', 'Aswan', 'Hurghada', 'Sharm El Sheikh'];
    
    let segments = [];
    for (let i = 0; i < cities.length - 1; i++) {
        const from = cityNames[parseInt(cities[i]) - 1] || `City ${cities[i]}`;
        const to = cityNames[parseInt(cities[i + 1]) - 1] || `City ${cities[i + 1]}`;
        segments.push(`<div class="small">${from} → ${to}</div>`);
    }
    
    return segments.join('');
}

// Calculate totals (mock implementations)
function calculateTotalDistance(cities) {
    return cities.length * 250; // Mock calculation
}

function calculateTotalDuration(cities) {
    return cities.length * 4.5; // Mock calculation
}

function calculateVehicleDays() {
    const startDate = document.getElementById('itineraryStartDate')?.value;
    const endDate = document.getElementById('itineraryEndDate')?.value;
    
    if (startDate && endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const diffTime = Math.abs(end - start);
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }
    
    return 7; // Default
}

// Update stay duration
function updateStayDuration(segmentNumber, days) {
    // This would update the calculation based on days in each city
    console.log(`Updated segment ${segmentNumber} to ${days} days`);
    updateRouteCalculation();
}

// Format price for display
function formatPrice(price) {
    return new Intl.NumberFormat('en-US', { 
        style: 'currency', 
        currency: 'EUR' 
    }).format(price);
}

// Initialize multi-city functionality
document.addEventListener('DOMContentLoaded', function() {
    // Add event listeners for route type changes
    document.querySelectorAll('input[name="routeType"]').forEach(radio => {
        radio.addEventListener('change', handleRouteTypeChange);
    });
    
    // Add route segment button listener
    document.getElementById('addRouteSegment')?.addEventListener('click', addRouteSegment);
    
    // Initialize with first route type
    handleRouteTypeChange();
});