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

// Initialize the enhanced simple quote functionality
document.addEventListener('DOMContentLoaded', function() {
    // Initialize location type handlers
    updatePickupOptions();
    updateDropoffOptions();
    
    // Add event listeners
    document.getElementById('addStopButton')?.addEventListener('click', addStop);
    document.getElementById('transferType').addEventListener('change', updatePricing);
    document.getElementById('paxCount')?.addEventListener('input', calculateEstimatedPrice);
    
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
    
    try {
        // Show loading state
        submitButton.disabled = true;
        submitButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Creating...';
        
        // Build additional notes with service and location details
        const selectedServices = getSelectedServices();
        const serviceDetails = selectedServices.length > 0 
            ? `\n\nSelected Services:\n${selectedServices.map(s => `- ${s.name}: ${s.price}`).join('\n')}`
            : '';
        
        const locationDetails = `\nPickup: ${document.getElementById('pickupLocation').value} (${document.getElementById('pickupTime').value})
Drop-off: ${document.getElementById('dropoffLocation').value}
Transfer Type: ${document.getElementById('transferType').value}`;
        
        const specialRequests = document.getElementById('specialRequests').value;
        const specialRequestsText = specialRequests ? `\nSpecial Requests: ${specialRequests}` : '';
        
        const fullNotes = `${document.getElementById('notes').value || ''}${locationDetails}${serviceDetails}${specialRequestsText}`;
        
        // Collect form data matching the API structure
        const formData = {
            customer_name: document.getElementById('customerName').value,
            pax_count: parseInt(document.getElementById('paxCount').value),
            travel_date: document.getElementById('travelDate').value + 'T10:00:00',
            notes: fullNotes,
            segments: [
                {
                    origin_id: parseInt(document.getElementById('pickupCity').value),
                    dest_id: parseInt(document.getElementById('dropoffCity').value),
                    vehicle_id: parseInt(document.getElementById('vehicleType').value),
                    sequence: 1
                }
            ]
        };
        
        console.log('Submitting quote data:', formData);
        
        // Submit to API
        const response = await fetch('/api/quotes/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });
        
        if (response.ok) {
            const result = await response.json();
            console.log('Quote created successfully:', result);
            
            // Show success message
            showNotification('Quote created successfully!', 'success');
            
            // Reset form
            event.target.reset();
            document.querySelector('.quote-price-alert').style.display = 'none';
            
            // Optionally redirect to quotes list
            setTimeout(() => {
                window.location.href = '/quotes';
            }, 2000);
        } else {
            const errorData = await response.json();
            console.error('Error creating quote:', errorData);
            showNotification('Error creating quote: ' + (errorData.detail || 'Unknown error'), 'error');
        }
    } catch (error) {
        console.error('Network error:', error);
        showNotification('Network error. Please check your connection.', 'error');
    } finally {
        // Restore button state
        submitButton.disabled = false;
        submitButton.textContent = originalText;
    }
}

// Show notification
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `alert alert-${type === 'error' ? 'danger' : type} alert-dismissible fade show position-fixed`;
    notification.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
    
    notification.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 5000);
}