/**
 * Enhanced Simple Quote functionality
 * Handles location-specific transportation quotes with pickup/dropoff details
 */

// Location type suggestions
const LOCATION_SUGGESTIONS = {
    airport: [
        'Cairo International Airport Terminal 1',
        'Cairo International Airport Terminal 2', 
        'Cairo International Airport Terminal 3',
        'Hurghada International Airport',
        'Luxor International Airport',
        'Aswan International Airport',
        'Alexandria Borg El Arab Airport'
    ],
    hotel: [
        'Four Seasons Hotel Cairo at Nile Plaza',
        'Steigenberger Hotel El Tahrir',
        'The Nile Ritz-Carlton',
        'Sofitel Winter Palace Luxor',
        'Old Winter Palace Hotel',
        'Maritim Jolie Ville Resort Sharm El Sheikh'
    ],
    attraction: [
        'Great Pyramid of Giza',
        'Sphinx',
        'Egyptian Museum',
        'Khan El Khalili Bazaar',
        'Valley of the Kings',
        'Karnak Temple',
        'Philae Temple',
        'Abu Simbel Temples'
    ],
    restaurant: [
        'Sequoia Restaurant Cairo',
        'Abou El Sid Restaurant',
        'Andrea Mariouteya',
        '1886 Restaurant',
        'The Blue Restaurant & Grill'
    ]
};

// Update pickup options based on type
function updatePickupOptions() {
    const pickupType = document.getElementById('pickupType').value;
    const pickupInput = document.getElementById('pickupLocation');
    
    // Clear current value
    pickupInput.value = '';
    
    // Update placeholder
    switch (pickupType) {
        case 'airport':
            pickupInput.placeholder = 'e.g., Cairo International Airport Terminal 1';
            break;
        case 'hotel':
            pickupInput.placeholder = 'e.g., Four Seasons Hotel Cairo at Nile Plaza';
            break;
        case 'attraction':
            pickupInput.placeholder = 'e.g., Great Pyramid of Giza entrance';
            break;
        case 'restaurant':
            pickupInput.placeholder = 'e.g., Sequoia Restaurant Cairo';
            break;
        case 'address':
            pickupInput.placeholder = 'Enter full street address';
            break;
        case 'city':
            pickupInput.placeholder = 'e.g., Downtown Cairo, Maadi, New Cairo';
            break;
    }
    
    // Add autocomplete suggestions
    addAutocompleteSuggestions(pickupInput, pickupType);
}

// Update dropoff options based on type  
function updateDropoffOptions() {
    const dropoffType = document.getElementById('dropoffType').value;
    const dropoffInput = document.getElementById('dropoffLocation');
    
    // Clear current value
    dropoffInput.value = '';
    
    // Update placeholder
    switch (dropoffType) {
        case 'airport':
            dropoffInput.placeholder = 'e.g., Cairo International Airport Terminal 2';
            break;
        case 'hotel':
            dropoffInput.placeholder = 'e.g., Steigenberger Hotel El Tahrir';
            break;
        case 'attraction':
            dropoffInput.placeholder = 'e.g., Khan El Khalili Bazaar main entrance';
            break;
        case 'restaurant':
            dropoffInput.placeholder = 'e.g., Abou El Sid Restaurant';
            break;
        case 'address':
            dropoffInput.placeholder = 'Enter full street address';
            break;
        case 'city':
            dropoffInput.placeholder = 'e.g., City Center, Old Cairo, Zamalek';
            break;
    }
    
    // Add autocomplete suggestions
    addAutocompleteSuggestions(dropoffInput, dropoffType);
}

// Add autocomplete suggestions to input
function addAutocompleteSuggestions(input, locationType) {
    const suggestions = LOCATION_SUGGESTIONS[locationType] || [];
    
    // Remove existing datalist
    const existingDatalist = document.getElementById(input.id + '_datalist');
    if (existingDatalist) {
        existingDatalist.remove();
    }
    
    // Create new datalist
    const datalist = document.createElement('datalist');
    datalist.id = input.id + '_datalist';
    
    suggestions.forEach(suggestion => {
        const option = document.createElement('option');
        option.value = suggestion;
        datalist.appendChild(option);
    });
    
    input.setAttribute('list', datalist.id);
    input.parentNode.appendChild(datalist);
}

// Update pricing based on transfer type
function updatePricing() {
    const transferType = document.getElementById('transferType').value;
    const returnDetails = document.getElementById('returnDetails');
    const childSeats = document.getElementById('childSeats');
    const childSeatCount = document.getElementById('childSeatCount');
    
    // Show/hide return details
    if (transferType === 'round_trip') {
        returnDetails.style.display = 'block';
    } else {
        returnDetails.style.display = 'none';
    }
    
    // Enable/disable child seat count based on checkbox
    childSeats.addEventListener('change', function() {
        childSeatCount.disabled = !this.checked;
        if (!this.checked) {
            childSeatCount.value = 0;
        }
    });
    
    // Calculate estimated pricing
    calculateEstimatedPrice();
}

// Calculate estimated price
function calculateEstimatedPrice() {
    const paxCount = parseInt(document.getElementById('paxCount').value) || 2;
    const transferType = document.getElementById('transferType').value;
    const meetGreet = document.getElementById('meetGreet').checked;
    const luggageHelp = document.getElementById('luggageHelp').checked;
    const childSeatCount = parseInt(document.getElementById('childSeatCount').value) || 0;
    
    // Base pricing logic (simplified)
    let basePrice = 50; // Base price in EUR
    
    // Adjust for passenger count  
    if (paxCount > 4) basePrice += 20;
    if (paxCount > 8) basePrice += 30;
    
    // Adjust for transfer type
    switch (transferType) {
        case 'round_trip':
            basePrice *= 1.8; // 80% of double price
            break;
        case 'hourly':
            basePrice = 25; // Per hour
            break;
        case 'full_day':
            basePrice = 200; // Full day rate
            break;
    }
    
    // Add service fees
    if (meetGreet) basePrice += 10;
    if (luggageHelp) basePrice += 5;
    basePrice += childSeatCount * 8;
    
    // Update pricing display
    updatePriceDisplay(basePrice);
}

// Update price display
function updatePriceDisplay(price) {
    const priceAlert = document.querySelector('.quote-price-alert');
    const totalPriceSpan = document.getElementById('summaryTotalPrice');
    
    if (totalPriceSpan) {
        totalPriceSpan.textContent = formatPrice(price);
        priceAlert.style.display = 'block';
        
        // Update summary details
        updateQuoteSummary(price);
    }
}

// Update quote summary
function updateQuoteSummary(totalPrice) {
    const pickupLocation = document.getElementById('pickupLocation').value;
    const dropoffLocation = document.getElementById('dropoffLocation').value;
    const transferType = document.getElementById('transferType').value;
    
    // Update summary origin/destination
    document.getElementById('summaryOrigin').textContent = pickupLocation || 'Pickup Location';
    document.getElementById('summaryDestination').textContent = dropoffLocation || 'Drop-off Location';
    
    // Update summary price
    document.getElementById('summaryPrice').textContent = formatPrice(totalPrice);
    
    // Update distance/duration (mock data for now)
    document.getElementById('summaryDistance').textContent = '25 km';
    document.getElementById('summaryDuration').textContent = '45 min';
    
    // Update service breakdown in summary
    updateServiceBreakdown();
}

// Update service breakdown in quote summary
function updateServiceBreakdown() {
    const servicesSection = document.getElementById('selectedServicesSummary');
    if (!servicesSection) return;
    
    // Get selected services
    const selectedServices = getSelectedServices();
    
    if (selectedServices.length > 0) {
        let servicesHtml = '<hr class="my-2">';
        selectedServices.forEach(service => {
            servicesHtml += `
                <div class="d-flex justify-content-between align-items-center mb-1">
                    <div>
                        <span class="small">${service.name}</span>
                        <button type="button" class="btn btn-sm btn-outline-danger ms-2" onclick="removeService('${service.id}')" title="Remove service">
                            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                    </div>
                    <div>
                        <span class="fw-bold">${service.price}</span>
                    </div>
                </div>
            `;
        });
        servicesSection.innerHTML = servicesHtml;
    } else {
        servicesSection.innerHTML = '';
    }
}

// Get selected services
function getSelectedServices() {
    const services = [];
    
    if (document.getElementById('meetGreet')?.checked) {
        services.push({
            id: 'meetGreet',
            name: 'Meet & Greet Service',
            price: '+€10'
        });
    }
    
    if (document.getElementById('luggageHelp')?.checked) {
        services.push({
            id: 'luggageHelp',
            name: 'Luggage Assistance',
            price: '+€5'
        });
    }
    
    if (document.getElementById('childSeats')?.checked) {
        const count = parseInt(document.getElementById('childSeatCount').value) || 0;
        if (count > 0) {
            services.push({
                id: 'childSeats',
                name: `Child Safety Seats (${count})`,
                price: `+€${count * 8}`
            });
        }
    }
    
    return services;
}

// Remove service
function removeService(serviceId) {
    const checkbox = document.getElementById(serviceId);
    if (checkbox) {
        checkbox.checked = false;
        
        // If it's child seats, also reset the count
        if (serviceId === 'childSeats') {
            const childSeatCount = document.getElementById('childSeatCount');
            childSeatCount.value = 0;
            childSeatCount.disabled = true;
        }
        
        // Recalculate pricing
        calculateEstimatedPrice();
    }
}

// Toggle additional stops section
function toggleAdditionalStops() {
    const additionalStops = document.getElementById('additionalStops');
    const isVisible = additionalStops.style.display !== 'none';
    
    additionalStops.style.display = isVisible ? 'none' : 'block';
}

// Add a new stop
function addStop() {
    const stopsList = document.getElementById('stopsList');
    const stopCount = stopsList.children.length + 1;
    
    const stopHtml = `
        <div class="card mb-2" id="stop-${stopCount}">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-start mb-2">
                    <h6 class="mb-0">Stop ${stopCount}</h6>
                    <button type="button" class="btn btn-sm btn-outline-danger" onclick="removeStop('stop-${stopCount}')">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="row">
                    <div class="col-md-6">
                        <label class="form-label">Location</label>
                        <input type="text" class="form-control" placeholder="Enter stop location">
                    </div>
                    <div class="col-md-3">
                        <label class="form-label">Duration</label>
                        <select class="form-select">
                            <option value="15">15 minutes</option>
                            <option value="30" selected>30 minutes</option>
                            <option value="45">45 minutes</option>
                            <option value="60">1 hour</option>
                            <option value="120">2 hours</option>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label">Type</label>
                        <select class="form-select">
                            <option value="pickup">Pick up</option>
                            <option value="dropoff">Drop off</option>
                            <option value="wait" selected>Wait & continue</option>
                        </select>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    stopsList.insertAdjacentHTML('beforeend', stopHtml);
}

// Remove a stop
function removeStop(stopId) {
    const stop = document.getElementById(stopId);
    if (stop) {
        stop.remove();
        // Renumber remaining stops
        renumberStops();
    }
}

// Renumber stops after removal
function renumberStops() {
    const stops = document.querySelectorAll('#stopsList .card');
    stops.forEach((stop, index) => {
        const title = stop.querySelector('h6');
        if (title) {
            title.textContent = `Stop ${index + 1}`;
        }
        stop.id = `stop-${index + 1}`;
    });
}

// Format price for display
function formatPrice(price) {
    return new Intl.NumberFormat('en-US', { 
        style: 'currency', 
        currency: 'EUR' 
    }).format(price);
}

// Update service options based on service type
function updateServiceOptions() {
    const serviceType = document.getElementById('serviceType').value;
    const interCityFields = document.getElementById('interCityFields');
    const pickupCityField = document.getElementById('pickupCity');
    const dropoffCityField = document.getElementById('dropoffCity');
    
    if (serviceType === 'inter-city') {
        // Show inter-city fields
        interCityFields.style.display = 'block';
        pickupCityField.required = true;
        dropoffCityField.required = true;
    } else {
        // Hide inter-city fields and use service city for both
        interCityFields.style.display = 'none';
        pickupCityField.required = false;
        dropoffCityField.required = false;
        
        // Set both pickup and dropoff city to the selected service city
        const serviceCity = document.getElementById('serviceCity').value;
        if (serviceCity) {
            pickupCityField.value = serviceCity;
            dropoffCityField.value = serviceCity;
        }
    }
    
    // Recalculate pricing when service type changes
    calculateEstimatedPrice();
}

// Update location options based on selected city
function updateLocationOptions() {
    const serviceCity = document.getElementById('serviceCity').value;
    const serviceCityText = document.getElementById('serviceCity').selectedOptions[0]?.text || '';
    
    if (serviceCity) {
        // Update location placeholders to include city context
        const cityName = serviceCityText.split(' (')[0]; // Extract city name without code
        document.getElementById('pickupLocation').placeholder = `Enter location in ${cityName}`;
        document.getElementById('dropoffLocation').placeholder = `Enter location in ${cityName}`;
        
        // For within-city service, automatically set the city fields
        const serviceType = document.getElementById('serviceType').value;
        if (serviceType === 'within-city') {
            document.getElementById('pickupCity').value = serviceCity;
            document.getElementById('dropoffCity').value = serviceCity;
        }
        
        // Update pricing when city is selected
        calculateEstimatedPrice();
    }
}

// Initialize the enhanced simple quote functionality
document.addEventListener('DOMContentLoaded', function() {
    // Initialize location type handlers
    updatePickupOptions();
    updateDropoffOptions();
    updateServiceOptions();
    
    // Add event listeners
    document.getElementById('addStopButton')?.addEventListener('click', addStop);
    document.getElementById('transferType').addEventListener('change', updatePricing);
    document.getElementById('paxCount')?.addEventListener('input', calculateEstimatedPrice);
    document.getElementById('serviceCity')?.addEventListener('change', updateLocationOptions);
    document.getElementById('serviceType')?.addEventListener('change', updateServiceOptions);
    
    // Add service change listeners
    ['meetGreet', 'luggageHelp', 'childSeats'].forEach(serviceId => {
        const checkbox = document.getElementById(serviceId);
        if (checkbox) {
            checkbox.addEventListener('change', calculateEstimatedPrice);
        }
    });
    
    // Add child seat count listener
    const childSeatCount = document.getElementById('childSeatCount');
    if (childSeatCount) {
        childSeatCount.addEventListener('input', calculateEstimatedPrice);
    }
    
    // Add form submission handler
    const createQuoteForm = document.getElementById('createQuoteForm');
    if (createQuoteForm) {
        createQuoteForm.addEventListener('submit', handleCreateQuote);
    }
    
    // Initialize pricing
    updatePricing();
});

// Handle form submission
async function handleCreateQuote(event) {
    event.preventDefault();
    
    const submitButton = event.target.querySelector('button[type="submit"]');
    const originalText = submitButton.textContent;
    
    // Validate required fields before submission
    const serviceType = document.getElementById('serviceType').value;
    const requiredFields = [
        { id: 'customerName', name: 'Customer Name' },
        { id: 'paxCount', name: 'Number of Passengers' },
        { id: 'travelDate', name: 'Travel Date' },
        { id: 'vehicleType', name: 'Vehicle Type' },
        { id: 'serviceCity', name: 'Service City' },
        { id: 'pickupLocation', name: 'Pickup Location' },
        { id: 'dropoffLocation', name: 'Drop-off Location' }
    ];
    
    // Add inter-city validation if needed
    if (serviceType === 'inter-city') {
        requiredFields.push(
            { id: 'pickupCity', name: 'Pickup City' },
            { id: 'dropoffCity', name: 'Drop-off City' }
        );
    }
    
    for (const field of requiredFields) {
        const element = document.getElementById(field.id);
        const value = element?.value?.trim();
        if (!value || (field.id.includes('City') && value === '')) {
            showNotification(`Please fill in the ${field.name} field.`, 'error');
            element?.focus();
            return;
        }
    }
    
    // Validate passenger count
    const paxCount = parseInt(document.getElementById('paxCount').value);
    if (isNaN(paxCount) || paxCount < 1 || paxCount > 50) {
        showNotification('Please enter a valid number of passengers (1-50).', 'error');
        return;
    }
    
    // Validate travel date is not in the past
    const travelDate = new Date(document.getElementById('travelDate').value);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (travelDate < today) {
        showNotification('Travel date cannot be in the past.', 'error');
        return;
    }
    
    try {
        // Show loading state
        submitButton.disabled = true;
        submitButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Creating...';
        
        // Build additional notes with service and location details
        const selectedServices = getSelectedServices();
        const serviceDetails = selectedServices.length > 0 
            ? `\n\nSelected Services:\n${selectedServices.map(s => `- ${s.name}: ${s.price}`).join('\n')}`
            : '';
        
        const serviceType = document.getElementById('serviceType').value;
        const serviceCityText = document.getElementById('serviceCity').selectedOptions[0]?.text || '';
        
        const locationDetails = serviceType === 'inter-city' 
            ? `\nService Type: Inter-City Transportation
Pickup: ${document.getElementById('pickupLocation').value} (${document.getElementById('pickupTime').value})
Drop-off: ${document.getElementById('dropoffLocation').value}
Transfer Type: ${document.getElementById('transferType').value}`
            : `\nService Type: Within ${serviceCityText}
Pickup: ${document.getElementById('pickupLocation').value} (${document.getElementById('pickupTime').value})
Drop-off: ${document.getElementById('dropoffLocation').value}
Transfer Type: ${document.getElementById('transferType').value}`;
        
        const specialRequests = document.getElementById('specialRequests').value;
        const specialRequestsText = specialRequests ? `\nSpecial Requests: ${specialRequests}` : '';
        
        const fullNotes = `${document.getElementById('notes').value || ''}${locationDetails}${serviceDetails}${specialRequestsText}`;
        
        // Determine origin and destination cities based on service type
        let originId, destId;
        const serviceType = document.getElementById('serviceType').value;
        
        if (serviceType === 'inter-city') {
            originId = parseInt(document.getElementById('pickupCity').value);
            destId = parseInt(document.getElementById('dropoffCity').value);
        } else {
            // Within city service - both origin and dest are the service city
            const serviceCityId = parseInt(document.getElementById('serviceCity').value);
            originId = serviceCityId;
            destId = serviceCityId;
        }
        
        const vehicleId = parseInt(document.getElementById('vehicleType').value);
        
        // Additional validation for numeric fields
        if (isNaN(originId) || isNaN(destId) || isNaN(vehicleId)) {
            showNotification('Invalid selection in city or vehicle fields. Please refresh and try again.', 'error');
            return;
        }
        
        const formData = {
            customer_name: document.getElementById('customerName').value.trim(),
            pax_count: paxCount,
            travel_date: document.getElementById('travelDate').value + 'T10:00:00',
            notes: fullNotes,
            segments: [
                {
                    origin_id: originId,
                    dest_id: destId,
                    vehicle_id: vehicleId,
                    sequence: 1
                }
            ]
        };
        
        console.log('Submitting quote data:', formData);
        
        // Submit to API
        const response = await fetch('/api/v1/quotes/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });
        
        console.log('Response status:', response.status);
        console.log('Response ok:', response.ok);
        
        if (response.ok) {
            try {
                const result = await response.json();
                console.log('Quote created successfully:', result);
                
                // Check if the result actually contains success data
                if (result && result.id) {
                    // Show success message
                    showNotification('Quote created successfully! ID: ' + result.id, 'success');
                    
                    // Reset form
                    event.target.reset();
                    document.querySelector('.quote-price-alert').style.display = 'none';
                    
                    // Redirect to quotes list after longer delay to see success
                    setTimeout(() => {
                        window.location.href = '/quotes/manage';
                    }, 3000);
                } else {
                    console.error('Unexpected response structure:', result);
                    showNotification('Quote may have been created, but received unexpected response. Please check the quotes list.', 'warning');
                }
            } catch (jsonError) {
                console.error('Failed to parse success response:', jsonError);
                showNotification('Quote may have been created, but failed to parse response. Please check the quotes list.', 'warning');
            }
        } else {
            try {
                const errorData = await response.json();
                console.error('API Error Response:', errorData);
                const errorMessage = errorData.detail || errorData.message || `HTTP ${response.status}: ${response.statusText}`;
                showNotification('Error creating quote: ' + errorMessage, 'error');
            } catch (jsonError) {
                console.error('Failed to parse error response:', jsonError);
                showNotification(`Failed to create quote. HTTP ${response.status}: ${response.statusText}`, 'error');
            }
        }
    } catch (error) {
        console.error('Network error:', error);
        showNotification('Network error. Please check your connection and try again.', 'error');
    } finally {
        // Restore button state
        submitButton.disabled = false;
        submitButton.textContent = originalText;
    }
}

// Show notification with better error handling
function showNotification(message, type = 'info') {
    // Remove any existing notifications first to prevent spam
    const existingNotifications = document.querySelectorAll('.quote-notification');
    existingNotifications.forEach(n => n.remove());
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `alert alert-${type === 'error' ? 'danger' : (type === 'warning' ? 'warning' : type)} alert-dismissible fade show position-fixed quote-notification`;
    notification.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 350px; max-width: 500px;';
    
    notification.innerHTML = `
        <div class="d-flex align-items-start">
            <div class="flex-grow-1">
                ${message}
            </div>
            <button type="button" class="btn-close ms-2" onclick="this.parentElement.parentElement.remove()"></button>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-remove after longer time for success messages, shorter for errors
    const timeout = type === 'success' ? 8000 : (type === 'error' ? 10000 : 6000);
    setTimeout(() => {
        if (notification.parentNode) {
            notification.classList.add('fade-out');
            setTimeout(() => notification.remove(), 500);
        }
    }, timeout);
    
    // Add fade-out animation
    if (!document.querySelector('#notification-styles')) {
        const style = document.createElement('style');
        style.id = 'notification-styles';
        style.textContent = `
            .quote-notification.fade-out {
                opacity: 0;
                transform: translateX(100%);
                transition: all 0.5s ease;
            }
        `;
        document.head.appendChild(style);
    }
}