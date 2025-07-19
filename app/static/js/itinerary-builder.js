/**
 * Multi-City Itinerary Builder for TravelSum
 * Handles sophisticated transportation planning between and within cities
 */

// Global state for itinerary management
let itineraryState = {
    days: [],
    totalCost: 0,
    cities: [],
    vehicles: [],
    segmentTemplates: []
};

// Transportation segment types
const SEGMENT_TYPES = {
    INTERCITY: 'intercity',
    AIRPORT_TRANSFER: 'airport_transfer',
    HOTEL_TRANSFER: 'hotel_transfer',
    SIGHTSEEING: 'sightseeing',
    CUSTOM: 'custom'
};

// Initialize the itinerary builder
function initializeItineraryBuilder() {
    // Load cities and vehicles data
    loadCitiesData();
    loadVehiclesData();
    
    // Set up event listeners
    setupItineraryEventListeners();
    
    // Initialize with first day
    addInitialDay();
}

// Load cities data for the builder
async function loadCitiesData() {
    try {
        const response = await fetch(getApiUrl('/api/cities/'));
        const cities = await response.json();
        itineraryState.cities = cities;
    } catch (error) {
        console.error('Error loading cities:', error);
        showToast('Error', 'Failed to load cities data', 'danger');
    }
}

// Load vehicles data for the builder
async function loadVehiclesData() {
    try {
        const response = await fetch(getApiUrl('/api/vehicles/'));
        const vehicles = await response.json();
        itineraryState.vehicles = vehicles;
    } catch (error) {
        console.error('Error loading vehicles:', error);
        showToast('Error', 'Failed to load vehicles data', 'danger');
    }
}

// Set up event listeners for the itinerary builder
function setupItineraryEventListeners() {
    // Quote type toggle
    document.querySelectorAll('input[name="quoteType"]').forEach(radio => {
        radio.addEventListener('change', handleQuoteTypeChange);
    });
    
    // Trip type change
    document.querySelectorAll('input[name="tripType"]').forEach(radio => {
        radio.addEventListener('change', handleTripTypeChange);
    });
    
    // Add day button
    document.getElementById('addItineraryDay').addEventListener('click', addItineraryDay);
    
    // Preview and submit buttons
    document.getElementById('previewItinerary').addEventListener('click', previewItinerary);
    document.getElementById('itineraryQuoteForm').addEventListener('submit', submitItineraryQuote);
    
    // Duration change
    document.getElementById('itineraryDuration').addEventListener('change', handleDurationChange);
}

// Handle quote type change (Simple vs Itinerary)
function handleQuoteTypeChange(event) {
    const simpleSection = document.getElementById('simpleQuoteSection');
    const itinerarySection = document.getElementById('itineraryQuoteSection');
    
    if (event.target.value === 'simple') {
        simpleSection.style.display = 'block';
        itinerarySection.style.display = 'none';
    } else {
        simpleSection.style.display = 'none';
        itinerarySection.style.display = 'block';
        if (itineraryState.days.length === 0) {
            addInitialDay();
        }
    }
}

// Handle trip type change
function handleTripTypeChange(event) {
    const tripType = event.target.value;
    const duration = parseInt(document.getElementById('itineraryDuration').value) || 3;
    
    // Adjust itinerary based on trip type
    clearItineraryDays();
    
    switch (tripType) {
        case 'round':
            addRoundTripDays(duration);
            break;
        case 'oneway':
            addOneWayDays(duration);
            break;
        case 'multicity':
            addMultiCityDays(duration);
            break;
    }
}

// Handle duration change
function handleDurationChange() {
    const tripType = document.querySelector('input[name="tripType"]:checked').value;
    handleTripTypeChange({ target: { value: tripType } });
}

// Add initial day to the itinerary
function addInitialDay() {
    addItineraryDay();
}

// Clear all itinerary days
function clearItineraryDays() {
    itineraryState.days = [];
    document.getElementById('itineraryDays').innerHTML = '';
}

// Add a new day to the itinerary
function addItineraryDay() {
    const dayNumber = itineraryState.days.length + 1;
    const dayData = {
        id: `day-${dayNumber}`,
        number: dayNumber,
        date: calculateDayDate(dayNumber),
        segments: []
    };
    
    itineraryState.days.push(dayData);
    renderItineraryDay(dayData);
    
    // Initialize Feather icons for new elements
    if (typeof feather !== 'undefined') {
        feather.replace();
    }
}

// Calculate date for a specific day
function calculateDayDate(dayNumber) {
    const startDate = new Date(document.getElementById('itineraryStartDate').value);
    const dayDate = new Date(startDate);
    dayDate.setDate(startDate.getDate() + (dayNumber - 1));
    return dayDate.toISOString().split('T')[0];
}

// Add round trip days
function addRoundTripDays(duration) {
    for (let i = 1; i <= duration; i++) {
        addItineraryDay();
        const currentDay = itineraryState.days[i - 1];
        
        if (i === 1) {
            // First day: Airport to hotel
            addSegmentToDay(currentDay.id, {
                type: SEGMENT_TYPES.AIRPORT_TRANSFER,
                description: 'Airport pickup',
                isRequired: true
            });
        } else if (i === duration) {
            // Last day: Hotel to airport
            addSegmentToDay(currentDay.id, {
                type: SEGMENT_TYPES.AIRPORT_TRANSFER,
                description: 'Airport drop-off',
                isRequired: true
            });
        } else {
            // Middle days: Sightseeing or transfers
            addSegmentToDay(currentDay.id, {
                type: SEGMENT_TYPES.SIGHTSEEING,
                description: 'Daily transportation',
                isRequired: false
            });
        }
    }
}

// Add one-way trip days
function addOneWayDays(duration) {
    for (let i = 1; i <= duration; i++) {
        addItineraryDay();
        const currentDay = itineraryState.days[i - 1];
        
        if (i === 1) {
            // First day: Arrival transfer
            addSegmentToDay(currentDay.id, {
                type: SEGMENT_TYPES.AIRPORT_TRANSFER,
                description: 'Arrival transfer',
                isRequired: true
            });
        }
        
        // Add sightseeing for all days
        if (i > 1 || duration === 1) {
            addSegmentToDay(currentDay.id, {
                type: SEGMENT_TYPES.SIGHTSEEING,
                description: `Day ${i} transportation`,
                isRequired: false
            });
        }
    }
}

// Add multi-city trip days
function addMultiCityDays(duration) {
    for (let i = 1; i <= duration; i++) {
        addItineraryDay();
        const currentDay = itineraryState.days[i - 1];
        
        if (i === 1) {
            // First day: Arrival
            addSegmentToDay(currentDay.id, {
                type: SEGMENT_TYPES.AIRPORT_TRANSFER,
                description: 'Arrival transfer',
                isRequired: true
            });
        }
        
        // Add intercity transfer every 2-3 days for multi-city
        if (i > 1 && i % 2 === 0) {
            addSegmentToDay(currentDay.id, {
                type: SEGMENT_TYPES.INTERCITY,
                description: `Transfer to next city`,
                isRequired: true
            });
        }
        
        // Add daily transportation
        addSegmentToDay(currentDay.id, {
            type: SEGMENT_TYPES.SIGHTSEEING,
            description: 'Local transportation',
            isRequired: false
        });
    }
}

// Render a day in the itinerary
function renderItineraryDay(dayData) {
    const dayHtml = `
        <div class="card mb-3" id="${dayData.id}">
            <div class="card-header d-flex justify-content-between align-items-center">
                <div>
                    <h6 class="mb-0">Day ${dayData.number}</h6>
                    <small class="text-muted">${formatDisplayDate(dayData.date)}</small>
                </div>
                <div class="btn-group btn-group-sm">
                    <button type="button" class="btn btn-outline-primary" onclick="addSegmentToDay('${dayData.id}')">
                        <i data-feather="plus"></i> Add Segment
                    </button>
                    <button type="button" class="btn btn-outline-danger" onclick="removeDay('${dayData.id}')">
                        <i data-feather="trash-2"></i>
                    </button>
                </div>
            </div>
            <div class="card-body">
                <div class="segments-container" id="${dayData.id}-segments">
                    <!-- Segments will be added here -->
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('itineraryDays').insertAdjacentHTML('beforeend', dayHtml);
}

// Add segment to a specific day
function addSegmentToDay(dayId, segmentOptions = {}) {
    if (segmentOptions && Object.keys(segmentOptions).length > 0) {
        // This is called programmatically with predefined segment options
        const day = itineraryState.days.find(d => d.id === dayId);
        if (!day) return;
        
        const segmentId = `${dayId}-segment-${day.segments.length + 1}`;
        const segment = {
            id: segmentId,
            type: segmentOptions.type || SEGMENT_TYPES.CUSTOM,
            description: segmentOptions.description || '',
            originCity: '',
            destinationCity: '',
            vehicleId: '',
            estimatedCost: 0,
            isRequired: segmentOptions.isRequired || false
        };
        
        day.segments.push(segment);
        renderSegment(dayId, segment);
        
        // Initialize Feather icons for new elements
        if (typeof feather !== 'undefined') {
            feather.replace();
        }
    } else {
        // This is called by user clicking "Add Segment" button - show modal
        showAddSegmentModal(dayId);
    }
}

// Show modal for adding a segment
function showAddSegmentModal(dayId) {
    // Store the day ID for later use
    window.currentDayForSegment = dayId;
    
    // Get the day info for display
    const day = itineraryState.days.find(d => d.id === dayId);
    if (!day) return;
    
    // Set modal title
    const modalTitle = document.getElementById('addSegmentModalTitle');
    if (modalTitle) {
        modalTitle.textContent = `Add Transportation Segment - Day ${day.number}`;
    }
    
    // Reset form
    resetAddSegmentForm();
    
    // Show the modal
    const modal = new bootstrap.Modal(document.getElementById('addSegmentModal'));
    modal.show();
}

// Reset the add segment form
function resetAddSegmentForm() {
    document.getElementById('addSegmentForm').reset();
    document.getElementById('addSegmentPricePreview').style.display = 'none';
}

// Handle form changes to show price preview
function setupAddSegmentFormHandlers() {
    const originSelect = document.getElementById('addSegmentOrigin');
    const destSelect = document.getElementById('addSegmentDestination');
    const vehicleSelect = document.getElementById('addSegmentVehicle');
    const saveBtn = document.getElementById('saveSegmentBtn');
    
    if (originSelect && destSelect && vehicleSelect) {
        [originSelect, destSelect, vehicleSelect].forEach(select => {
            select.addEventListener('change', updateAddSegmentPreview);
        });
    }
    
    if (saveBtn) {
        saveBtn.addEventListener('click', saveNewSegment);
    }
}

// Update price preview in add segment modal
async function updateAddSegmentPreview() {
    const originId = document.getElementById('addSegmentOrigin').value;
    const destId = document.getElementById('addSegmentDestination').value;
    const vehicleId = document.getElementById('addSegmentVehicle').value;
    
    if (!originId || !destId) {
        document.getElementById('addSegmentPricePreview').style.display = 'none';
        return;
    }
    
    try {
        // Get route info
        const routeResponse = await fetch(getApiUrl(`/api/segment-templates/?origin_id=${originId}&dest_id=${destId}`));
        const routes = await routeResponse.json();
        
        if (routes.length === 0) {
            document.getElementById('addSegmentPricePreview').style.display = 'none';
            return;
        }
        
        const route = routes[0];
        
        // Get city names
        const originName = getCityNameById(parseInt(originId));
        const destName = getCityNameById(parseInt(destId));
        
        // Get pricing if vehicle is selected
        let price = 0;
        if (vehicleId) {
            const priceResponse = await fetch(getApiUrl(`/api/segment-prices/?template_id=${route.id}&vehicle_id=${vehicleId}`));
            const prices = await priceResponse.json();
            if (prices.length > 0) {
                price = prices[0].net_cost;
            }
        }
        
        // Update preview
        document.getElementById('addSegmentSummaryOrigin').textContent = originName;
        document.getElementById('addSegmentSummaryDestination').textContent = destName;
        document.getElementById('addSegmentSummaryDistance').textContent = formatDistance(route.km_distance);
        document.getElementById('addSegmentSummaryDuration').textContent = formatDuration(route.default_duration);
        document.getElementById('addSegmentSummaryPrice').textContent = formatPrice(price);
        
        document.getElementById('addSegmentPricePreview').style.display = 'block';
        
    } catch (error) {
        console.error('Error updating preview:', error);
        document.getElementById('addSegmentPricePreview').style.display = 'none';
    }
}

// Save new segment from modal
function saveNewSegment() {
    const type = document.getElementById('addSegmentType').value;
    const description = document.getElementById('addSegmentDescription').value;
    const originId = document.getElementById('addSegmentOrigin').value;
    const destId = document.getElementById('addSegmentDestination').value;
    const vehicleId = document.getElementById('addSegmentVehicle').value;
    
    if (!originId || !destId) {
        showToast('Error', 'Please select both origin and destination cities', 'danger');
        return;
    }
    
    const dayId = window.currentDayForSegment;
    const day = itineraryState.days.find(d => d.id === dayId);
    if (!day) return;
    
    // Create new segment
    const segmentId = `${dayId}-segment-${day.segments.length + 1}`;
    const segment = {
        id: segmentId,
        type: type,
        description: description,
        originCity: originId,
        destinationCity: destId,
        vehicleId: vehicleId,
        estimatedCost: 0,
        isRequired: false
    };
    
    day.segments.push(segment);
    renderSegment(dayId, segment);
    
    // Calculate cost
    calculateSegmentCost(segmentId);
    
    // Close modal
    const modal = bootstrap.Modal.getInstance(document.getElementById('addSegmentModal'));
    if (modal) modal.hide();
    
    // Initialize Feather icons
    if (typeof feather !== 'undefined') {
        feather.replace();
    }
    
    showToast('Success', 'Transportation segment added successfully', 'success');
}

// Get city name by ID
function getCityNameById(cityId) {
    const city = itineraryState.cities.find(c => c.id === cityId);
    return city ? `${city.name_en} (${city.code})` : 'Unknown City';
}

// Render a transportation segment
function renderSegment(dayId, segment) {
    const segmentTypeOptions = Object.entries(SEGMENT_TYPES).map(([key, value]) => 
        `<option value="${value}" ${segment.type === value ? 'selected' : ''}>${formatSegmentTypeName(value)}</option>`
    ).join('');
    
    const cityOptions = itineraryState.cities.map(city => 
        `<option value="${city.id}">${city.name_en} (${city.code})</option>`
    ).join('');
    
    const vehicleOptions = itineraryState.vehicles.map(vehicle => 
        `<option value="${vehicle.id}" data-min="${vehicle.pax_min}" data-max="${vehicle.pax_max}">${vehicle.name} (${vehicle.pax_min}-${vehicle.pax_max} pax)</option>`
    ).join('');
    
    const segmentHtml = `
        <div class="card bg-light mb-2" id="${segment.id}">
            <div class="card-body">
                <div class="row">
                    <div class="col-md-3">
                        <label class="form-label">Segment Type</label>
                        <select class="form-select form-select-sm" onchange="updateSegmentType('${segment.id}', this.value)">
                            ${segmentTypeOptions}
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label">From</label>
                        <select class="form-select form-select-sm" onchange="updateSegmentOrigin('${segment.id}', this.value)">
                            <option value="">Select origin</option>
                            ${cityOptions}
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label">To</label>
                        <select class="form-select form-select-sm" onchange="updateSegmentDestination('${segment.id}', this.value)">
                            <option value="">Select destination</option>
                            ${cityOptions}
                        </select>
                    </div>
                    <div class="col-md-2">
                        <label class="form-label">Vehicle</label>
                        <select class="form-select form-select-sm" onchange="updateSegmentVehicle('${segment.id}', this.value)">
                            <option value="">Auto-select</option>
                            ${vehicleOptions}
                        </select>
                    </div>
                    <div class="col-md-1 d-flex align-items-end">
                        <button type="button" class="btn btn-outline-danger btn-sm" onclick="removeSegment('${segment.id}')">
                            <i data-feather="x"></i>
                        </button>
                    </div>
                </div>
                <div class="row mt-2">
                    <div class="col-md-8">
                        <input type="text" class="form-control form-control-sm" placeholder="Segment description or notes" 
                               value="${segment.description}" onchange="updateSegmentDescription('${segment.id}', this.value)">
                    </div>
                    <div class="col-md-4">
                        <div class="text-end">
                            <span class="badge bg-success" id="${segment.id}-cost">€${segment.estimatedCost}</span>
                            ${segment.isRequired ? '<span class="badge bg-warning ms-1">Required</span>' : ''}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById(`${dayId}-segments`).insertAdjacentHTML('beforeend', segmentHtml);
}

// Format segment type name for display
function formatSegmentTypeName(type) {
    const names = {
        'intercity': 'Intercity Transfer',
        'airport_transfer': 'Airport Transfer',
        'hotel_transfer': 'Hotel Transfer', 
        'sightseeing': 'Sightseeing/Local',
        'custom': 'Custom Route'
    };
    return names[type] || type;
}

// Update segment properties
function updateSegmentType(segmentId, type) {
    const segment = findSegmentById(segmentId);
    if (segment) {
        segment.type = type;
        calculateSegmentCost(segmentId);
    }
}

function updateSegmentOrigin(segmentId, originId) {
    const segment = findSegmentById(segmentId);
    if (segment) {
        segment.originCity = originId;
        calculateSegmentCost(segmentId);
    }
}

function updateSegmentDestination(segmentId, destinationId) {
    const segment = findSegmentById(segmentId);
    if (segment) {
        segment.destinationCity = destinationId;
        calculateSegmentCost(segmentId);
    }
}

function updateSegmentVehicle(segmentId, vehicleId) {
    const segment = findSegmentById(segmentId);
    if (segment) {
        segment.vehicleId = vehicleId;
        calculateSegmentCost(segmentId);
    }
}

function updateSegmentDescription(segmentId, description) {
    const segment = findSegmentById(segmentId);
    if (segment) {
        segment.description = description;
    }
}

// Find segment by ID
function findSegmentById(segmentId) {
    for (const day of itineraryState.days) {
        const segment = day.segments.find(s => s.id === segmentId);
        if (segment) return segment;
    }
    return null;
}

// Calculate cost for a specific segment
async function calculateSegmentCost(segmentId) {
    const segment = findSegmentById(segmentId);
    if (!segment || !segment.originCity || !segment.destinationCity) {
        segment.estimatedCost = 0;
        updateSegmentCostDisplay(segmentId, 0);
        return;
    }
    
    try {
        // Get segment template
        const templateResponse = await fetch(getApiUrl(`/api/segment-templates/?origin_id=${segment.originCity}&dest_id=${segment.destinationCity}`));
        const templates = await templateResponse.json();
        
        if (templates.length === 0) {
            segment.estimatedCost = 0;
            updateSegmentCostDisplay(segmentId, 0);
            return;
        }
        
        const template = templates[0];
        
        // Get vehicle (auto-select if not specified)
        let vehicleId = segment.vehicleId;
        if (!vehicleId) {
            const paxCount = parseInt(document.getElementById('itineraryPaxCount').value) || 2;
            vehicleId = selectBestVehicle(paxCount);
        }
        
        if (!vehicleId) {
            segment.estimatedCost = 0;
            updateSegmentCostDisplay(segmentId, 0);
            return;
        }
        
        // Get pricing
        const priceResponse = await fetch(getApiUrl(`/api/segment-prices/?template_id=${template.id}&vehicle_id=${vehicleId}`));
        const prices = await priceResponse.json();
        
        if (prices.length > 0) {
            segment.estimatedCost = prices[0].net_cost;
            updateSegmentCostDisplay(segmentId, prices[0].net_cost);
        } else {
            segment.estimatedCost = 0;
            updateSegmentCostDisplay(segmentId, 0);
        }
        
        updateTotalCost();
        
    } catch (error) {
        console.error('Error calculating segment cost:', error);
        segment.estimatedCost = 0;
        updateSegmentCostDisplay(segmentId, 0);
    }
}

// Update segment cost display
function updateSegmentCostDisplay(segmentId, cost) {
    const costElement = document.getElementById(`${segmentId}-cost`);
    if (costElement) {
        costElement.textContent = formatPrice(cost);
    }
}

// Select best vehicle for passenger count
function selectBestVehicle(paxCount) {
    const suitableVehicles = itineraryState.vehicles.filter(v => 
        v.pax_min <= paxCount && v.pax_max >= paxCount
    );
    
    if (suitableVehicles.length === 0) return null;
    
    // Select the vehicle with the smallest capacity that fits
    suitableVehicles.sort((a, b) => a.pax_max - b.pax_max);
    return suitableVehicles[0].id;
}

// Update total cost
function updateTotalCost() {
    let total = 0;
    for (const day of itineraryState.days) {
        for (const segment of day.segments) {
            total += segment.estimatedCost || 0;
        }
    }
    
    itineraryState.totalCost = total;
    document.getElementById('itineraryTotalCost').textContent = formatPrice(total);
}

// Remove segment
function removeSegment(segmentId) {
    // Remove from data
    for (const day of itineraryState.days) {
        const segmentIndex = day.segments.findIndex(s => s.id === segmentId);
        if (segmentIndex !== -1) {
            day.segments.splice(segmentIndex, 1);
            break;
        }
    }
    
    // Remove from DOM
    const segmentElement = document.getElementById(segmentId);
    if (segmentElement) {
        segmentElement.remove();
    }
    
    updateTotalCost();
}

// Remove day
function removeDay(dayId) {
    if (itineraryState.days.length <= 1) {
        showToast('Warning', 'Cannot remove the last day', 'warning');
        return;
    }
    
    // Remove from data
    const dayIndex = itineraryState.days.findIndex(d => d.id === dayId);
    if (dayIndex !== -1) {
        itineraryState.days.splice(dayIndex, 1);
    }
    
    // Remove from DOM
    const dayElement = document.getElementById(dayId);
    if (dayElement) {
        dayElement.remove();
    }
    
    // Renumber remaining days
    renumberDays();
    updateTotalCost();
}

// Renumber days after removal
function renumberDays() {
    itineraryState.days.forEach((day, index) => {
        day.number = index + 1;
        day.date = calculateDayDate(day.number);
        
        const dayElement = document.getElementById(day.id);
        if (dayElement) {
            const headerText = dayElement.querySelector('.card-header h6');
            if (headerText) headerText.textContent = `Day ${day.number}`;
            
            const dateText = dayElement.querySelector('.card-header small');
            if (dateText) dateText.textContent = formatDisplayDate(day.date);
        }
    });
}

// Preview itinerary
function previewItinerary() {
    if (itineraryState.days.length === 0) {
        showToast('Warning', 'Please add at least one day to the itinerary', 'warning');
        return;
    }
    
    generateItinerarySummary();
    document.getElementById('itinerarySummary').style.display = 'block';
    
    // Scroll to summary
    document.getElementById('itinerarySummary').scrollIntoView({ behavior: 'smooth' });
}

// Generate itinerary summary
function generateItinerarySummary() {
    let summaryHtml = '';
    
    for (const day of itineraryState.days) {
        let dayTotal = 0;
        let segmentsHtml = '';
        
        for (const segment of day.segments) {
            const originName = getCityNameById(parseInt(segment.originCity));
            const destinationName = getCityNameById(parseInt(segment.destinationCity));
            const cost = segment.estimatedCost || 0;
            dayTotal += cost;
            
            segmentsHtml += `
                <div class="d-flex justify-content-between align-items-center mb-1">
                    <div>
                        <span class="badge bg-secondary me-2">${formatSegmentTypeName(segment.type)}</span>
                        <span>${originName} → ${destinationName}</span>
                        ${segment.description ? `<small class="text-muted d-block">${segment.description}</small>` : ''}
                    </div>
                    <span class="fw-bold">${formatPrice(cost)}</span>
                </div>
            `;
        }
        
        summaryHtml += `
            <div class="card mb-2">
                <div class="card-header d-flex justify-content-between align-items-center py-2">
                    <strong>Day ${day.number} - ${formatDisplayDate(day.date)}</strong>
                    <span class="badge bg-success">${formatPrice(dayTotal)}</span>
                </div>
                ${segmentsHtml ? `<div class="card-body py-2">${segmentsHtml}</div>` : ''}
            </div>
        `;
    }
    
    document.getElementById('itinerarySummaryContent').innerHTML = summaryHtml;
}

// Submit itinerary quote
async function submitItineraryQuote(event) {
    event.preventDefault();
    
    if (itineraryState.days.length === 0) {
        showToast('Error', 'Please add at least one day to the itinerary', 'danger');
        return;
    }
    
    const formData = {
        customer_name: document.getElementById('itineraryCustomerName').value,
        pax_count: parseInt(document.getElementById('itineraryPaxCount').value),
        travel_date: document.getElementById('itineraryStartDate').value,
        trip_type: document.querySelector('input[name="tripType"]:checked').value,
        duration: parseInt(document.getElementById('itineraryDuration').value),
        notes: document.getElementById('itineraryNotes').value,
        itinerary: itineraryState.days,
        total_cost: itineraryState.totalCost,
        special_requirements: {
            airport_transfers: document.getElementById('airportTransfers').checked,
            hotel_transfers: document.getElementById('hotelTransfers').checked,
            sightseeing_transfers: document.getElementById('sightseeingTransfers').checked
        }
    };
    
    try {
        showLoading();
        
        const response = await fetch(getApiUrl('/api/quotes/itinerary/'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });
        
        if (!response.ok) {
            throw new Error(`Server responded with status: ${response.status}`);
        }
        
        const result = await response.json();
        hideLoading();
        
        showToast('Success', 'Itinerary quote created successfully!', 'success');
        
        // Reset form and reload quotes
        resetItineraryForm();
        if (typeof loadRecentQuotes === 'function') {
            loadRecentQuotes();
        }
        
    } catch (error) {
        console.error('Error creating itinerary quote:', error);
        hideLoading();
        showToast('Error', `Failed to create itinerary quote: ${error.message}`, 'danger');
    }
}

// Reset itinerary form
function resetItineraryForm() {
    document.getElementById('itineraryQuoteForm').reset();
    clearItineraryDays();
    document.getElementById('itinerarySummary').style.display = 'none';
    itineraryState.totalCost = 0;
    document.getElementById('itineraryTotalCost').textContent = '€0';
}

// Get API URL helper function  
function getApiUrl(path) {
    return path.startsWith('/api') ? path : `/api${path}`;
}

// Show loading state
function showLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.classList.remove('d-none');
    }
}

// Hide loading state
function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.classList.add('d-none');
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function() {
    // Only initialize if we're on the quotes page
    if (document.getElementById('itineraryQuoteSection')) {
        initializeItineraryBuilder();
        setupAddSegmentFormHandlers();
    }
});