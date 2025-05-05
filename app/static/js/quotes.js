// Quotes management functionality

/**
 * Load cities from the API and populate select elements
 */
async function loadCities() {
    try {
        showLoading();
        const response = await fetch('/api/cities/');
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const cities = await response.json();
        
        // Cache the cities for later use
        window.appData = window.appData || {};
        window.appData.cities = cities;
        
        // Populate origin and destination selects in the form
        populateCitySelects(cities);
        
        hideLoading();
    } catch (error) {
        handleFetchError(error);
    }
}

/**
 * Load vehicle types from the API and populate select elements
 */
async function loadVehicleTypes() {
    try {
        showLoading();
        const response = await fetch('/api/vehicles/');
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const vehicles = await response.json();
        
        // Cache the vehicles for later use
        window.appData = window.appData || {};
        window.appData.vehicles = vehicles;
        
        // Populate vehicle selects
        populateVehicleSelects(vehicles);
        
        hideLoading();
    } catch (error) {
        handleFetchError(error);
    }
}

/**
 * Populate city select elements with options
 * @param {Array} cities - Array of city objects
 */
function populateCitySelects(cities) {
    try {
        const originSelects = document.querySelectorAll('.origin-select');
        const destSelects = document.querySelectorAll('.dest-select');
        
        if (!originSelects || !destSelects) {
            console.log('City select elements not found, skipping population');
            return;
        }
        
        const cityOptions = cities.map(city => 
            `<option value="${city.id}">${city.name_en} (${city.code})</option>`
        ).join('');
        
        originSelects.forEach(select => {
            select.innerHTML = '<option value="">Select origin city</option>' + cityOptions;
        });
        
        destSelects.forEach(select => {
            select.innerHTML = '<option value="">Select destination city</option>' + cityOptions;
        });
    } catch (error) {
        console.error('Error populating city selects:', error);
    }
}

/**
 * Populate vehicle select elements with options
 * @param {Array} vehicles - Array of vehicle objects
 */
function populateVehicleSelects(vehicles) {
    try {
        const vehicleSelects = document.querySelectorAll('.vehicle-select');
        
        if (!vehicleSelects) {
            console.log('Vehicle select elements not found, skipping population');
            return;
        }
        
        const vehicleOptions = vehicles.map(vehicle => 
            `<option value="${vehicle.id}">${vehicle.name} (${vehicle.pax_min}-${vehicle.pax_max} pax)</option>`
        ).join('');
        
        vehicleSelects.forEach(select => {
            select.innerHTML = '<option value="">Select vehicle type</option>' + vehicleOptions;
        });
    } catch (error) {
        console.error('Error populating vehicle selects:', error);
    }
}

/**
 * Add a new segment to the quote form
 */
function addSegment() {
    try {
        const segmentsContainer = document.getElementById('segmentsContainer');
        if (!segmentsContainer) {
            console.error('Segments container not found');
            return;
        }
        
        const segmentCount = segmentsContainer.querySelectorAll('.segment-card').length || 0;
    
    // Create a new segment card
    const segmentCard = document.createElement('div');
    segmentCard.className = 'segment-card mb-3';
    segmentCard.innerHTML = `
        <button type="button" class="btn-close" aria-label="Close" onclick="removeSegment(this)"></button>
        <h5 class="mb-3">Segment ${segmentCount + 1}</h5>
        <div class="row g-3">
            <div class="col-md-6">
                <label for="origin${segmentCount}" class="form-label">Origin</label>
                <select id="origin${segmentCount}" class="form-select origin-select" required>
                    <option value="">Select origin city</option>
                </select>
            </div>
            <div class="col-md-6">
                <label for="dest${segmentCount}" class="form-label">Destination</label>
                <select id="dest${segmentCount}" class="form-select dest-select" required>
                    <option value="">Select destination city</option>
                </select>
            </div>
            <div class="col-md-6">
                <label for="vehicle${segmentCount}" class="form-label">Vehicle Type</label>
                <select id="vehicle${segmentCount}" class="form-select vehicle-select" required>
                    <option value="">Select vehicle type</option>
                </select>
            </div>
            <div class="col-md-6">
                <label class="form-label">Price Preview</label>
                <div class="price-preview alert alert-info mb-0">Select origin, destination, and vehicle to see price</div>
            </div>
        </div>
        <input type="hidden" class="segment-sequence" value="${segmentCount}">
    `;
    
    segmentsContainer.appendChild(segmentCard);
    
    // Populate the new selects with cached data
    if (window.appData) {
        if (window.appData.cities) {
            populateCitySelects([...document.querySelectorAll('.origin-select')].slice(-1), window.appData.cities);
            populateCitySelects([...document.querySelectorAll('.dest-select')].slice(-1), window.appData.cities);
        }
        
        if (window.appData.vehicles) {
            populateVehicleSelects([...document.querySelectorAll('.vehicle-select')].slice(-1), window.appData.vehicles);
        }
    }
    
    // Add event listeners for price preview
    const originSelect = segmentCard.querySelector('.origin-select');
    const destSelect = segmentCard.querySelector('.dest-select');
    const vehicleSelect = segmentCard.querySelector('.vehicle-select');
    
    const updatePricePreview = async () => {
        const originId = originSelect.value;
        const destId = destSelect.value;
        const vehicleId = vehicleSelect.value;
        const pricePreview = segmentCard.querySelector('.price-preview');
        
        if (originId && destId && vehicleId) {
            try {
                // First, find the template
                const templateResponse = await fetch(`/api/segment-templates/?origin_id=${originId}&dest_id=${destId}`);
                
                if (!templateResponse.ok) {
                    throw new Error(`HTTP error! Status: ${templateResponse.status}`);
                }
                
                const templates = await templateResponse.json();
                
                if (templates.length === 0) {
                    pricePreview.textContent = 'No route available for this origin-destination pair';
                    pricePreview.className = 'price-preview alert alert-warning mb-0';
                    return;
                }
                
                // Get the price for the template and vehicle
                const templateId = templates[0].id;
                const priceResponse = await fetch(`/api/segment-prices/?template_id=${templateId}&vehicle_id=${vehicleId}`);
                
                if (!priceResponse.ok) {
                    throw new Error(`HTTP error! Status: ${priceResponse.status}`);
                }
                
                const prices = await priceResponse.json();
                
                if (prices.length === 0) {
                    pricePreview.textContent = 'No price available for this vehicle on this route';
                    pricePreview.className = 'price-preview alert alert-warning mb-0';
                    return;
                }
                
                const price = prices[0].net_cost;
                const distance = templates[0].km_distance;
                const duration = templates[0].default_duration;
                
                pricePreview.innerHTML = `
                    <strong>Price:</strong> ${formatPrice(price)}<br>
                    <strong>Distance:</strong> ${formatDistance(distance)}<br>
                    <strong>Duration:</strong> ${formatDuration(duration)}
                `;
                pricePreview.className = 'price-preview alert alert-success mb-0';
                
            } catch (error) {
                console.error('Error fetching price:', error);
                pricePreview.textContent = `Error: ${error.message}`;
                pricePreview.className = 'price-preview alert alert-danger mb-0';
            }
        } else {
            pricePreview.textContent = 'Select origin, destination, and vehicle to see price';
            pricePreview.className = 'price-preview alert alert-info mb-0';
        }
    };
    
    originSelect.addEventListener('change', updatePricePreview);
    destSelect.addEventListener('change', updatePricePreview);
    vehicleSelect.addEventListener('change', updatePricePreview);
    } catch (error) {
        console.error('Error adding segment:', error);
    }
}

/**
 * Remove a segment from the quote form
 * @param {HTMLElement} button - The close button element
 */
function removeSegment(button) {
    try {
        const segmentCard = button.closest('.segment-card');
        const segmentsContainer = document.getElementById('segmentsContainer');
        
        if (!segmentCard || !segmentsContainer) {
            console.error('Cannot remove segment: missing elements');
            return;
        }
        
        segmentsContainer.removeChild(segmentCard);
        
        // Update sequence numbers
        const segments = segmentsContainer.querySelectorAll('.segment-card');
        if (segments) {
            segments.forEach((segment, index) => {
                segment.querySelector('h5').textContent = `Segment ${index + 1}`;
                segment.querySelector('.segment-sequence').value = index;
            });
        }
    } catch (error) {
        console.error('Error removing segment:', error);
    }
}

/**
 * Submit the quote form to create a new quote
 */
async function submitQuoteForm() {
    try {
        const form = document.getElementById('quoteForm');
        
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }
        
        showLoading();
        
        // Get the form data
        const customerName = document.getElementById('customerName').value;
        const paxCount = parseInt(document.getElementById('paxCount').value);
        const travelDate = document.getElementById('travelDate').value;
        const notes = document.getElementById('notes').value;
        
        // Get segment data
        const segmentCards = document.querySelectorAll('.segment-card');
        const segments = Array.from(segmentCards).map(card => {
            return {
                origin_id: parseInt(card.querySelector('.origin-select').value),
                dest_id: parseInt(card.querySelector('.dest-select').value),
                vehicle_id: parseInt(card.querySelector('.vehicle-select').value),
                sequence: parseInt(card.querySelector('.segment-sequence').value)
            };
        });
        
        // Create the quote data
        const quoteData = {
            customer_name: customerName,
            pax_count: paxCount,
            travel_date: new Date(travelDate).toISOString(),
            notes: notes,
            segments: segments
        };
        
        // Submit the data
        const response = await fetch('/api/quotes/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(quoteData)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || `HTTP error! Status: ${response.status}`);
        }
        
        const newQuote = await response.json();
        
        // Clear the form
        form.reset();
        document.getElementById('segmentsContainer').innerHTML = '';
        
        // Add the first segment again
        addSegment();
        
        // Show success message
        showToast('Quote created successfully!', 'success');
        
        // Refresh the quotes list
        loadQuotes();
        hideLoading();
        
    } catch (error) {
        handleFetchError(error);
    }
}

/**
 * Load all quotes from the API
 */
async function loadQuotes() {
    try {
        showLoading();
        const response = await fetch('/api/quotes/');
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const quotes = await response.json();
        
        // Cache the quotes
        window.appData = window.appData || {};
        window.appData.quotes = quotes;
        
        // Render the quotes list
        renderQuotesList(quotes);
        
        hideLoading();
    } catch (error) {
        handleFetchError(error);
    }
}

/**
 * Render the list of quotes
 * @param {Array} quotes - Array of quote objects
 */
function renderQuotesList(quotes) {
    const quotesContainer = document.getElementById('quotesList');
    
    if (quotes.length === 0) {
        quotesContainer.innerHTML = `
            <div class="alert alert-info">
                No quotes found. Create your first quote using the form above.
            </div>
        `;
        return;
    }
    
    // Sort quotes by created_at (newest first)
    quotes.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    const quotesHtml = quotes.map(quote => {
        // Get city names for first segment
        let routeText = 'No segments';
        let vehicleText = '';
        
        if (quote.segments && quote.segments.length > 0) {
            const firstSegment = quote.segments[0];
            const origin = getCityName(firstSegment.origin_id);
            const dest = getCityName(firstSegment.dest_id);
            const vehicle = getVehicleName(firstSegment.vehicle_id);
            
            routeText = `${origin} → ${dest}`;
            vehicleText = vehicle;
            
            if (quote.segments.length > 1) {
                routeText += ` (+${quote.segments.length - 1} more)`;
            }
        }
        
        return `
            <div class="quote-card" data-id="${quote.id}">
                <div class="row">
                    <div class="col-md-8">
                        <h5 class="mb-1">${quote.customer_name} <small class="text-muted">(${quote.pax_count} pax)</small></h5>
                        <div class="quote-summary mb-2">
                            <div>${routeText}</div>
                            <div>${vehicleText} - ${formatDisplayDate(quote.travel_date)}</div>
                        </div>
                    </div>
                    <div class="col-md-4 text-md-end">
                        <div class="mb-2">${formatStatus(quote.status)}</div>
                        <h5>${formatPrice(quote.total_price)}</h5>
                    </div>
                </div>
                <div class="row mt-2">
                    <div class="col-12">
                        <div class="btn-group w-100">
                            <button class="btn btn-sm btn-outline-primary view-details-btn" onclick="viewQuoteDetails(${quote.id})">
                                View Details
                            </button>
                            <button class="btn btn-sm btn-outline-success" onclick="updateQuoteStatus(${quote.id}, 'confirmed')">
                                Confirm
                            </button>
                            <button class="btn btn-sm btn-outline-danger" onclick="updateQuoteStatus(${quote.id}, 'cancelled')">
                                Cancel
                            </button>
                            <button class="btn btn-sm btn-outline-secondary" onclick="deleteQuote(${quote.id})">
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    quotesContainer.innerHTML = quotesHtml;
}

/**
 * Get a city name by ID from the cached cities
 * @param {number} cityId - City ID
 * @returns {string} City name
 */
function getCityName(cityId) {
    if (!window.appData || !window.appData.cities) return 'Unknown City';
    
    const city = window.appData.cities.find(c => c.id === cityId);
    return city ? city.name_en : 'Unknown City';
}

/**
 * Get a vehicle name by ID from the cached vehicles
 * @param {number} vehicleId - Vehicle ID
 * @returns {string} Vehicle name
 */
function getVehicleName(vehicleId) {
    if (!window.appData || !window.appData.vehicles) return 'Unknown Vehicle';
    
    const vehicle = window.appData.vehicles.find(v => v.id === vehicleId);
    return vehicle ? vehicle.name : 'Unknown Vehicle';
}

/**
 * View the details of a specific quote
 * @param {number} quoteId - Quote ID
 */
function viewQuoteDetails(quoteId) {
    // Find the quote in cached data
    if (!window.appData || !window.appData.quotes) {
        showToast('Quote data not available', 'warning');
        return;
    }
    
    const quote = window.appData.quotes.find(q => q.id === quoteId);
    
    if (!quote) {
        showToast('Quote not found', 'warning');
        return;
    }
    
    // Get the quote details container
    const detailsContainer = document.getElementById('quoteDetails');
    detailsContainer.style.display = 'block';
    
    // Scroll to the details
    detailsContainer.scrollIntoView({ behavior: 'smooth' });
    
    // Build the segments HTML
    let segmentsHtml = '';
    
    if (quote.segments && quote.segments.length > 0) {
        // Sort segments by sequence
        quote.segments.sort((a, b) => a.sequence - b.sequence);
        
        segmentsHtml = quote.segments.map(segment => {
            const origin = getCityName(segment.origin_id);
            const dest = getCityName(segment.dest_id);
            const vehicle = getVehicleName(segment.vehicle_id);
            
            return `
                <div class="segment-item">
                    <div class="row">
                        <div class="col-md-8">
                            <h6 class="mb-1">Segment ${segment.sequence + 1}: ${origin} → ${dest}</h6>
                            <div>Vehicle: ${vehicle}</div>
                            <div>
                                Distance: ${formatDistance(segment.km_distance)} | 
                                Duration: ${formatDuration(segment.duration)}
                            </div>
                        </div>
                        <div class="col-md-4 text-md-end">
                            <h6>${formatPrice(segment.price)}</h6>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    } else {
        segmentsHtml = '<div class="alert alert-warning">No segments found for this quote</div>';
    }
    
    // Render the details
    detailsContainer.innerHTML = `
        <div class="row mb-3">
            <div class="col-md-8">
                <h4>Quote Details</h4>
            </div>
            <div class="col-md-4 text-md-end">
                <button class="btn btn-sm btn-outline-secondary" onclick="hideQuoteDetails()">
                    Close
                </button>
            </div>
        </div>
        
        <div class="row mb-4">
            <div class="col-md-6">
                <h5>${quote.customer_name}</h5>
                <div>Passengers: ${quote.pax_count}</div>
                <div>Travel Date: ${formatDisplayDate(quote.travel_date)}</div>
                <div>Status: ${formatStatus(quote.status)}</div>
            </div>
            <div class="col-md-6 text-md-end">
                <h5>Total: ${formatPrice(quote.total_price)}</h5>
                <div>Created: ${formatDisplayDate(quote.created_at)}</div>
                <div>Updated: ${formatDisplayDate(quote.updated_at)}</div>
            </div>
        </div>
        
        <div class="row mb-3">
            <div class="col-12">
                <h5>Notes</h5>
                <p>${quote.notes || 'No notes'}</p>
            </div>
        </div>
        
        <div class="row">
            <div class="col-12">
                <h5>Segments</h5>
                ${segmentsHtml}
            </div>
        </div>
    `;
}

/**
 * Hide the quote details section
 */
function hideQuoteDetails() {
    const detailsContainer = document.getElementById('quoteDetails');
    detailsContainer.style.display = 'none';
    
    // Scroll back to the quotes list
    document.getElementById('quotesListSection').scrollIntoView({ behavior: 'smooth' });
}

/**
 * Update the status of a quote
 * @param {number} quoteId - Quote ID
 * @param {string} status - New status (confirmed, cancelled, pending)
 */
async function updateQuoteStatus(quoteId, status) {
    try {
        showLoading();
        
        const response = await fetch(`/api/quotes/${quoteId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || `HTTP error! Status: ${response.status}`);
        }
        
        // Refresh the quotes list
        loadQuotes();
        
        // Show success message
        showToast(`Quote status updated to ${status}`, 'success');
        
        hideLoading();
    } catch (error) {
        handleFetchError(error);
    }
}

/**
 * Delete a quote
 * @param {number} quoteId - Quote ID
 */
async function deleteQuote(quoteId) {
    if (!confirm('Are you sure you want to delete this quote? This action cannot be undone.')) {
        return;
    }
    
    try {
        showLoading();
        
        const response = await fetch(`/api/quotes/${quoteId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || `HTTP error! Status: ${response.status}`);
        }
        
        // Refresh the quotes list
        loadQuotes();
        
        // Hide details if open
        hideQuoteDetails();
        
        // Show success message
        showToast('Quote deleted successfully', 'success');
        
        hideLoading();
    } catch (error) {
        handleFetchError(error);
    }
}

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    // Check if we're on the quotes page by looking for key elements
    const quoteForm = document.getElementById('quoteForm');
    const addSegmentBtn = document.getElementById('addSegmentBtn');
    
    // Only run the quotes.js initialization if we're on the quotes page
    if (quoteForm && addSegmentBtn) {
        console.log('Quotes page detected, initializing quotes.js');
        
        // Load data from API
        loadCities();
        loadVehicleTypes();
        loadQuotes();
        
        // Add the first segment to the form
        addSegment();
        
        // Set up the add segment button
        addSegmentBtn.addEventListener('click', addSegment);
        
        // Set up form submission
        quoteForm.addEventListener('submit', (e) => {
            e.preventDefault();
            submitQuoteForm();
        });
    } else {
        console.log('Not on quotes page, skipping quotes.js initialization');
    }
    
    // Set today as the default travel date if the element exists
    const travelDateEl = document.getElementById('travelDate');
    if (travelDateEl) {
        travelDateEl.value = formatDate(new Date());
    }
});
