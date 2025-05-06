/**
 * Simple quotes.js for direct inclusion in quotes.html
 * Handles loading recent quotes and creating simple transportation quotes
 */

// Format a date for display
function formatDisplayDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

// Format a price for display
function formatPrice(price) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' }).format(price);
}

// Format a distance for display
function formatDistance(km) {
    return `${km} km`;
}

// Format a duration for display
function formatDuration(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
}

// Get status color for badges
function getStatusColor(status) {
    switch (status) {
        case 'pending':
            return 'warning';
        case 'confirmed':
            return 'success';
        case 'cancelled':
            return 'danger';
        default:
            return 'secondary';
    }
}

// Show a toast message
function showToast(title, message, type = 'primary') {
    const toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) {
        console.warn('Toast container not found, cannot show toast');
        return;
    }
    
    const toastId = 'toast-' + Date.now();
    const toastHTML = `
        <div id="${toastId}" class="toast" role="alert" aria-live="assertive" aria-atomic="true">
            <div class="toast-header bg-${type} text-white">
                <strong class="me-auto">${title}</strong>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
            <div class="toast-body">
                ${message}
            </div>
        </div>
    `;
    
    toastContainer.insertAdjacentHTML('beforeend', toastHTML);
    const toastElement = document.getElementById(toastId);
    if (toastElement) {
        const toast = new bootstrap.Toast(toastElement, { autohide: true, delay: 5000 });
        toast.show();
        
        // Remove toast from DOM after it's hidden
        toastElement.addEventListener('hidden.bs.toast', function() {
            toastElement.remove();
        });
    }
}

// Show loading overlay
function showLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.style.display = 'flex';
    }
}

// Hide loading overlay
function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
}

// Load recent quotes
async function loadRecentQuotes() {
    const recentQuotesDiv = document.getElementById('recentQuotes');
    if (!recentQuotesDiv) {
        console.warn('Recent quotes div not found');
        return;
    }
    
    try {
        console.log('Starting to load recent quotes');
        showLoading();
        
        // Create a timeout promise to abort the fetch after 5 seconds
        const timeoutPromise = new Promise((_, reject) => {
            setTimeout(() => reject(new Error('Request timed out')), 5000);
        });
        
        // Race the fetch against the timeout
        const response = await Promise.race([
            fetch('/api/quotes'),
            timeoutPromise
        ]);
        
        console.log('Fetched quotes with status:', response.status);
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const quotes = await response.json();
        console.log('Quotes received:', quotes);
        hideLoading();
        
        if (!quotes || quotes.length === 0) {
            console.log('No quotes found');
            recentQuotesDiv.innerHTML = 
                '<div class="alert alert-info">' +
                'No quotes found. Create your first quote using the form on the left.' +
                '</div>';
            return;
        }
        
        // Sort by creation date (newest first)
        quotes.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        
        // Show only the 5 most recent quotes
        const recentQuotes = quotes.slice(0, 5);
        
        let html = '';
        recentQuotes.forEach(quote => {
            console.log('Processing quote:', quote.id);
            let origin = '';
            let destination = '';
            
            if (quote.segments && quote.segments.length > 0) {
                const segment = quote.segments[0];
                // Get city names by their IDs
                origin = getCityNameById(segment.origin_id);
                destination = getCityNameById(segment.dest_id);
            }
            
            html += `
                <div class="quote-item mb-3">
                    <div class="d-flex justify-content-between">
                        <div>
                            <h6>${quote.customer_name}</h6>
                            <small>${origin} to ${destination}</small><br>
                            <small>Date: ${formatDisplayDate(quote.travel_date)}</small>
                        </div>
                        <div class="text-end">
                            <span class="badge bg-${getStatusColor(quote.status)}">${quote.status}</span>
                            <div class="mt-1">
                                <a href="#" class="btn btn-sm btn-outline-primary" onclick="viewQuoteDetails(${quote.id}); return false;">View</a>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>
            `;
        });
        
        recentQuotesDiv.innerHTML = html;
    } catch (error) {
        console.error('Error loading quotes:', error);
        hideLoading();
        
        // Check for network issues
        if (error.name === 'TypeError' && error.message.includes('Failed to fetch')) {
            recentQuotesDiv.innerHTML = '<div class="alert alert-warning">Unable to connect to the server. Please check your internet connection.</div>';
        } else if (error.message === 'Request timed out') {
            recentQuotesDiv.innerHTML = '<div class="alert alert-warning">Request timed out. The server might be busy. Try again later.</div>';
        } else {
            // Create a simple message for the user
            recentQuotesDiv.innerHTML = '<div class="alert alert-info">No recent quotes available. Create your first quote using the form on the left.</div>';
            // Log the detailed error but don't show it to the user
            console.error('Detailed error:', error);
        }
    }
}

// Cache for city and vehicle names
let cityCache = {};
let vehicleCache = {};

// Get city name by ID
function getCityNameById(cityId) {
    // Check cache first
    if (cityCache[cityId]) {
        return cityCache[cityId];
    }
    
    // Use the select options to get city names
    const citySelect = document.getElementById('originCity');
    if (!citySelect) {
        // Fetch city info from API if select doesn't exist
        fetchCityName(cityId);
        return 'Loading...';
    }
    
    const option = Array.from(citySelect.options).find(opt => parseInt(opt.value) === cityId);
    if (option) {
        // Cache the result
        cityCache[cityId] = option.text;
        return option.text;
    }
    
    // Fallback to API fetch if not found in select
    fetchCityName(cityId);
    return 'Loading...';
}

// Fetch city name from API
async function fetchCityName(cityId) {
    // Only fetch if we don't already have it in cache
    if (cityCache[cityId]) {
        return;
    }
    
    try {
        const response = await fetch(`/api/cities/${cityId}`);
        if (response.ok) {
            const cityData = await response.json();
            // Cache the city name
            cityCache[cityId] = cityData.name_en;
            
            // Update any elements that were waiting for this city name
            const pendingElements = document.querySelectorAll(`[data-city-id="${cityId}"]`);
            pendingElements.forEach(el => {
                el.textContent = cityData.name_en;
                el.classList.remove('text-muted');
            });
        }
    } catch (error) {
        console.error(`Error fetching city ${cityId}:`, error);
        cityCache[cityId] = 'Unknown City';
    }
}

// Get vehicle name by ID
function getVehicleNameById(vehicleId) {
    // Check cache first
    if (vehicleCache[vehicleId]) {
        return vehicleCache[vehicleId];
    }
    
    // Use the select options to get vehicle names
    const vehicleSelect = document.getElementById('vehicleType');
    if (!vehicleSelect) {
        // Fetch vehicle info from API if select doesn't exist
        fetchVehicleName(vehicleId);
        return 'Loading...';
    }
    
    const option = Array.from(vehicleSelect.options).find(opt => parseInt(opt.value) === vehicleId);
    if (option) {
        // Cache the result
        const vehicleName = option.text.split(' (')[0];
        vehicleCache[vehicleId] = vehicleName;
        return vehicleName;
    }
    
    // Fallback to API fetch if not found in select
    fetchVehicleName(vehicleId);
    return 'Loading...';
}

// Fetch vehicle name from API
async function fetchVehicleName(vehicleId) {
    // Only fetch if we don't already have it in cache
    if (vehicleCache[vehicleId]) {
        return;
    }
    
    try {
        const response = await fetch(`/api/vehicles/${vehicleId}`);
        if (response.ok) {
            const vehicleData = await response.json();
            // Cache the vehicle name
            vehicleCache[vehicleId] = vehicleData.name;
            
            // Update any elements that were waiting for this vehicle name
            const pendingElements = document.querySelectorAll(`[data-vehicle-id="${vehicleId}"]`);
            pendingElements.forEach(el => {
                el.textContent = vehicleData.name;
                el.classList.remove('text-muted');
            });
        }
    } catch (error) {
        console.error(`Error fetching vehicle ${vehicleId}:`, error);
        vehicleCache[vehicleId] = 'Unknown Vehicle';
    }
}

// Update the price preview
async function updateQuotePrice() {
    const originCity = document.getElementById('originCity');
    const destCity = document.getElementById('destinationCity');
    const vehicleType = document.getElementById('vehicleType');
    const paxCount = document.getElementById('paxCount');
    const priceAlert = document.querySelector('.quote-price-alert');
    
    // Check if all elements exist
    if (!originCity || !destCity || !vehicleType || !paxCount || !priceAlert) {
        console.warn('One or more required form elements not found');
        return;
    }
    
    const originId = originCity.value;
    const destId = destCity.value;
    const vehicleId = vehicleType.value;
    
    if (!originId || !destId || !vehicleId) {
        priceAlert.style.display = 'none';
        return;
    }
    
    try {
        showLoading();
        // First get the segment template
        const templateResponse = await fetch(`/api/segment-templates/?origin_id=${originId}&dest_id=${destId}`);
        
        if (!templateResponse.ok) {
            throw new Error(`HTTP error! Status: ${templateResponse.status}`);
        }
        
        const templates = await templateResponse.json();
        
        if (templates.length === 0) {
            hideLoading();
            showToast('Warning', 'No route available for the selected cities.', 'warning');
            document.querySelector('.quote-price-alert').style.display = 'none';
            return;
        }
        
        const template = templates[0]; // Take the first matching template
        
        // Now get the price for this template and vehicle
        const priceResponse = await fetch(`/api/segment-prices/?template_id=${template.id}&vehicle_id=${vehicleId}`);
        
        if (!priceResponse.ok) {
            throw new Error(`HTTP error! Status: ${priceResponse.status}`);
        }
        
        const prices = await priceResponse.json();
        hideLoading();
        
        if (prices.length === 0) {
            showToast('Warning', 'No price found for the selected route and vehicle.', 'warning');
            document.querySelector('.quote-price-alert').style.display = 'none';
            return;
        }
        
        const price = prices[0];
        document.getElementById('summaryOrigin').textContent = getCityNameById(parseInt(originId));
        document.getElementById('summaryDestination').textContent = getCityNameById(parseInt(destId));
        document.getElementById('summaryDistance').textContent = formatDistance(template.km_distance);
        document.getElementById('summaryDuration').textContent = formatDuration(template.default_duration);
        document.getElementById('summaryPrice').textContent = formatPrice(price.net_cost);
        document.querySelector('.quote-price-alert').style.display = 'block';
        
    } catch (error) {
        console.error('Error updating price:', error);
        hideLoading();
        showToast('Error', 'Could not retrieve pricing information.', 'danger');
    }
}

// Create a new quote
async function createQuote() {
    try {
        // Get form elements
        const customerNameEl = document.getElementById('customerName');
        const paxCountEl = document.getElementById('paxCount');
        const travelDateEl = document.getElementById('travelDate');
        const notesEl = document.getElementById('notes');
        const originCityEl = document.getElementById('originCity');
        const destCityEl = document.getElementById('destinationCity');
        const vehicleTypeEl = document.getElementById('vehicleType');
        const priceAlertEl = document.querySelector('.quote-price-alert');
        
        // Check if required elements exist
        if (!customerNameEl || !paxCountEl || !travelDateEl || !originCityEl || !destCityEl || !vehicleTypeEl) {
            console.error('Required form elements missing');
            showToast('Error', 'Form elements not found', 'danger');
            return;
        }
        
        // Get values from form elements
        const customerName = customerNameEl.value;
        const paxCount = parseInt(paxCountEl.value);
        const travelDate = travelDateEl.value;
        const notes = notesEl ? notesEl.value : '';
        const originId = parseInt(originCityEl.value);
        const destId = parseInt(destCityEl.value);
        const vehicleId = parseInt(vehicleTypeEl.value);
        
        // Validation
        if (!customerName || !paxCount || !travelDate || !originId || !destId || !vehicleId) {
            showToast('Error', 'Please fill in all required fields.', 'danger');
            return;
        }
        
        // Show loading overlay
        showLoading();
        
        // Create quote data
        const quoteData = {
            customer_name: customerName,
            pax_count: paxCount,
            travel_date: travelDate,
            notes: notes,
            segments: [
                {
                    origin_id: originId,
                    dest_id: destId,
                    vehicle_id: vehicleId,
                    sequence: 1
                }
            ]
        };
        
        // Send request to create quote
        const response = await fetch('/api/quotes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(quoteData)
        });
        
        if (!response.ok) {
            throw new Error(`Server responded with an error: ${response.status}`);
        }
        
        const quote = await response.json();
        
        // Hide loading overlay
        hideLoading();
        
        // Show success message
        showToast('Success', 'Quote created successfully!', 'success');
        
        // Clear form
        document.getElementById('customerName').value = '';
        document.getElementById('notes').value = '';
        document.querySelector('.quote-price-alert').style.display = 'none';
        
        // Reload recent quotes
        loadRecentQuotes();
        
        // Show quote details
        viewQuoteDetails(quote.id);
        
    } catch (error) {
        console.error('Error creating quote:', error);
        
        // Hide loading overlay
        hideLoading();
        
        // Show error message
        showToast('Error', `Failed to create quote: ${error.message}`, 'danger');
    }
}

// View quote details
async function viewQuoteDetails(quoteId) {
    try {
        // Show loading overlay
        showLoading();
        
        // Store current quote ID globally for use in other functions
        window.currentQuoteId = quoteId;
        
        // Fetch quote details
        const response = await fetch(`/api/quotes/${quoteId}`);
        
        if (!response.ok) {
            throw new Error(`Server responded with an error: ${response.status}`);
        }
        
        const quote = await response.json();
        
        // Store current quote data globally for edit form
        window.currentQuote = quote;
        
        // Hide loading overlay
        hideLoading();
        
        // Check if modal and content elements exist
        const quoteDetailsContent = document.getElementById('quoteDetailsContent');
        const quoteDetailsModal = document.getElementById('quoteDetailsModal');
        const exportPdfBtn = document.getElementById('quoteExportPdfBtn');
        
        if (!quoteDetailsContent || !quoteDetailsModal) {
            console.error('Quote details modal elements not found');
            showToast('Error', 'Could not display quote details modal', 'danger');
            return;
        }
        
        // Build segments HTML
        let segmentsHtml = '';
        if (quote.segments && quote.segments.length > 0) {
            segmentsHtml = quote.segments.map(segment => {
                const origin = getCityNameById(segment.origin_id);
                const destination = getCityNameById(segment.dest_id);
                const vehicle = getVehicleNameById(segment.vehicle_id);
                
                return `
                    <div class="segment-item mb-3 p-3 border rounded">
                        <div class="row">
                            <div class="col-md-8">
                                <h6>${origin} to ${destination}</h6>
                                <div class="text-muted">
                                    Vehicle: ${vehicle} |
                                    Distance: ${segment.km_distance} km |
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
        
        // Update modal content
        quoteDetailsContent.innerHTML = `
            <div class="row mb-4">
                <div class="col-md-6">
                    <h5>${quote.customer_name}</h5>
                    <div>Passengers: ${quote.pax_count}</div>
                    <div>Travel Date: ${formatDisplayDate(quote.travel_date)}</div>
                    <div>Status: <span class="badge bg-${getStatusColor(quote.status)}">${quote.status}</span></div>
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
        
        // Update PDF export button URL if it exists
        if (exportPdfBtn) {
            exportPdfBtn.href = `/api/quotes/${quoteId}/pdf`;
        }
        
        // Add event listeners for action buttons
        document.getElementById('quoteDeleteBtn').onclick = () => showDeleteConfirmation(quoteId);
        document.getElementById('quoteEditBtn').onclick = () => showEditQuoteModal(quoteId);
        document.getElementById('addSegmentBtn').onclick = () => showAddSegmentModal(quoteId);
        
        // Show modal
        const modal = new bootstrap.Modal(quoteDetailsModal);
        modal.show();
        
    } catch (error) {
        console.error('Error fetching quote details:', error);
        
        // Hide loading overlay
        hideLoading();
        
        // Show error message
        showToast('Error', `Failed to load quote details: ${error.message}`, 'danger');
    }
}

// Show delete confirmation modal
function showDeleteConfirmation(quoteId) {
    const modal = new bootstrap.Modal(document.getElementById('deleteConfirmModal'));
    document.getElementById('deleteQuoteId').value = quoteId;
    document.getElementById('confirmDeleteBtn').onclick = deleteQuote;
    modal.show();
}

// Delete a quote
async function deleteQuote() {
    try {
        const quoteId = document.getElementById('deleteQuoteId').value;
        showLoading();
        
        const response = await fetch(`/api/quotes/${quoteId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error(`Server responded with an error: ${response.status}`);
        }
        
        await response.json(); // Read the response body
        hideLoading();
        
        // Close all modals
        const deleteConfirmModal = bootstrap.Modal.getInstance(document.getElementById('deleteConfirmModal'));
        if (deleteConfirmModal) deleteConfirmModal.hide();
        
        const quoteDetailsModal = bootstrap.Modal.getInstance(document.getElementById('quoteDetailsModal'));
        if (quoteDetailsModal) quoteDetailsModal.hide();
        
        // Show success message
        showToast('Success', 'Quote deleted successfully', 'success');
        
        // Reload the quotes list
        loadRecentQuotes();
        
    } catch (error) {
        console.error('Error deleting quote:', error);
        hideLoading();
        showToast('Error', `Failed to delete quote: ${error.message}`, 'danger');
    }
}

// Show edit quote modal
function showEditQuoteModal(quoteId) {
    const quote = window.currentQuote;
    if (!quote) {
        showToast('Error', 'Quote data not found', 'danger');
        return;
    }
    
    // Fill in the form with quote data
    document.getElementById('editQuoteId').value = quoteId;
    document.getElementById('editCustomerName').value = quote.customer_name;
    document.getElementById('editPaxCount').value = quote.pax_count;
    
    // Format date as YYYY-MM-DD for the date input
    const dateObj = new Date(quote.travel_date);
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    document.getElementById('editTravelDate').value = `${year}-${month}-${day}`;
    
    document.getElementById('editNotes').value = quote.notes || '';
    document.getElementById('editStatus').value = quote.status;
    
    // Setup save button
    document.getElementById('saveQuoteChangesBtn').onclick = saveQuoteChanges;
    
    // Show the modal
    const modal = new bootstrap.Modal(document.getElementById('editQuoteModal'));
    modal.show();
}

// Save quote changes
async function saveQuoteChanges() {
    try {
        const quoteId = document.getElementById('editQuoteId').value;
        showLoading();
        
        const quoteData = {
            customer_name: document.getElementById('editCustomerName').value,
            pax_count: parseInt(document.getElementById('editPaxCount').value),
            travel_date: document.getElementById('editTravelDate').value,
            notes: document.getElementById('editNotes').value,
            status: document.getElementById('editStatus').value
        };
        
        const response = await fetch(`/api/quotes/${quoteId}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(quoteData)
        });
        
        if (!response.ok) {
            throw new Error(`Server responded with an error: ${response.status}`);
        }
        
        const updatedQuote = await response.json();
        hideLoading();
        
        // Close the edit modal
        const editModal = bootstrap.Modal.getInstance(document.getElementById('editQuoteModal'));
        if (editModal) editModal.hide();
        
        // Show success message
        showToast('Success', 'Quote updated successfully', 'success');
        
        // Reload the quotes list and reopen the details modal with updated data
        loadRecentQuotes();
        viewQuoteDetails(quoteId);
        
    } catch (error) {
        console.error('Error updating quote:', error);
        hideLoading();
        showToast('Error', `Failed to update quote: ${error.message}`, 'danger');
    }
}

// Show add segment modal
function showAddSegmentModal(quoteId) {
    // Set the quote ID in the hidden field
    document.getElementById('addSegmentQuoteId').value = quoteId;
    
    // Reset form fields
    document.getElementById('addSegmentOrigin').value = '';
    document.getElementById('addSegmentDestination').value = '';
    document.getElementById('addSegmentVehicle').value = document.getElementById('addSegmentVehicle').options[0].value;
    document.getElementById('addSegmentPricePreview').style.display = 'none';
    
    // Setup event listeners for price preview
    const originSelect = document.getElementById('addSegmentOrigin');
    const destSelect = document.getElementById('addSegmentDestination');
    const vehicleSelect = document.getElementById('addSegmentVehicle');
    
    if (originSelect && destSelect && vehicleSelect) {
        [originSelect, destSelect, vehicleSelect].forEach(field => {
            field.addEventListener('change', updateAddSegmentPrice);
        });
    }
    
    // Setup save button
    document.getElementById('saveSegmentBtn').onclick = saveNewSegment;
    
    // Show the modal
    const modal = new bootstrap.Modal(document.getElementById('addSegmentModal'));
    modal.show();
}

// Update price preview in add segment modal
async function updateAddSegmentPrice() {
    const originId = document.getElementById('addSegmentOrigin').value;
    const destId = document.getElementById('addSegmentDestination').value;
    const vehicleId = document.getElementById('addSegmentVehicle').value;
    const pricePreview = document.getElementById('addSegmentPricePreview');
    
    if (!originId || !destId || !vehicleId || !pricePreview) {
        return;
    }
    
    try {
        showLoading();
        // Get segment template
        const templateResponse = await fetch(`/api/segment-templates/?origin_id=${originId}&dest_id=${destId}`);
        
        if (!templateResponse.ok) {
            throw new Error(`HTTP error! Status: ${templateResponse.status}`);
        }
        
        const templates = await templateResponse.json();
        
        if (templates.length === 0) {
            hideLoading();
            showToast('Warning', 'No route available for the selected cities', 'warning');
            pricePreview.style.display = 'none';
            return;
        }
        
        const template = templates[0];
        
        // Get price for this template and vehicle
        const priceResponse = await fetch(`/api/segment-prices/?template_id=${template.id}&vehicle_id=${vehicleId}`);
        
        if (!priceResponse.ok) {
            throw new Error(`HTTP error! Status: ${priceResponse.status}`);
        }
        
        const prices = await priceResponse.json();
        hideLoading();
        
        if (prices.length === 0) {
            showToast('Warning', 'No price found for the selected route and vehicle', 'warning');
            pricePreview.style.display = 'none';
            return;
        }
        
        const price = prices[0];
        
        // Update price preview
        document.getElementById('addSegmentSummaryOrigin').textContent = getCityNameById(parseInt(originId));
        document.getElementById('addSegmentSummaryDestination').textContent = getCityNameById(parseInt(destId));
        document.getElementById('addSegmentSummaryDistance').textContent = formatDistance(template.km_distance);
        document.getElementById('addSegmentSummaryDuration').textContent = formatDuration(template.default_duration);
        document.getElementById('addSegmentSummaryPrice').textContent = formatPrice(price.net_cost);
        pricePreview.style.display = 'block';
        
    } catch (error) {
        console.error('Error updating segment price:', error);
        hideLoading();
        showToast('Error', 'Could not retrieve pricing information', 'danger');
    }
}

// Save a new segment to an existing quote
async function saveNewSegment() {
    try {
        const quoteId = document.getElementById('addSegmentQuoteId').value;
        const originId = parseInt(document.getElementById('addSegmentOrigin').value);
        const destId = parseInt(document.getElementById('addSegmentDestination').value);
        const vehicleId = parseInt(document.getElementById('addSegmentVehicle').value);
        
        if (!quoteId || !originId || !destId || !vehicleId) {
            showToast('Error', 'Please fill in all required fields', 'danger');
            return;
        }
        
        showLoading();
        
        // First get the current quote to determine the next sequence number
        const quoteResponse = await fetch(`/api/quotes/${quoteId}`);
        
        if (!quoteResponse.ok) {
            throw new Error(`HTTP error! Status: ${quoteResponse.status}`);
        }
        
        const quote = await quoteResponse.json();
        const nextSequence = quote.segments.length > 0 ? 
            Math.max(...quote.segments.map(s => s.sequence)) + 1 : 1;
        
        // Create the new segment data
        const segmentData = {
            origin_id: originId,
            dest_id: destId,
            vehicle_id: vehicleId,
            sequence: nextSequence
        };
        
        // Send request to add the segment
        const response = await fetch(`/api/quotes/${quoteId}/segments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(segmentData)
        });
        
        if (!response.ok) {
            throw new Error(`Server responded with an error: ${response.status}`);
        }
        
        await response.json();
        hideLoading();
        
        // Close the modal
        const addSegmentModal = bootstrap.Modal.getInstance(document.getElementById('addSegmentModal'));
        if (addSegmentModal) addSegmentModal.hide();
        
        // Show success message
        showToast('Success', 'Segment added successfully', 'success');
        
        // Reload the quote details
        viewQuoteDetails(quoteId);
        
    } catch (error) {
        console.error('Error adding segment:', error);
        hideLoading();
        showToast('Error', `Failed to add segment: ${error.message}`, 'danger');
    }
}

// Initialize when the DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Check if we're on the quotes page (contains needed elements)
    const isQuotePage = document.getElementById('recentQuotes') !== null;
    
    // Log initialization status
    console.log('Quotes functionality initialized successfully');
    
    // Only initialize quote-specific elements if we're on the quotes page
    if (isQuotePage) {
        // Initialize date picker with today's date if it exists
        const travelDateInput = document.getElementById('travelDate');
        if (travelDateInput) {
            const today = new Date();
            const formattedDate = today.toISOString().substr(0, 10);
            travelDateInput.value = formattedDate;
        }
        
        // Load recent quotes
        loadRecentQuotes();
        
        // Add event listeners to form fields if they exist
        const originCity = document.getElementById('originCity');
        const destinationCity = document.getElementById('destinationCity');
        const vehicleType = document.getElementById('vehicleType');
        const paxCount = document.getElementById('paxCount');
        
        if (originCity && destinationCity && vehicleType && paxCount) {
            [originCity, destinationCity, vehicleType, paxCount].forEach(field => {
                field.addEventListener('change', updateQuotePrice);
            });
        }
        
        // Form submission if the form exists
        const createQuoteForm = document.getElementById('createQuoteForm');
        if (createQuoteForm) {
            createQuoteForm.addEventListener('submit', function(e) {
                e.preventDefault();
                createQuote();
            });
        }
        
        // Initialize action buttons
        const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
        if (confirmDeleteBtn) {
            confirmDeleteBtn.addEventListener('click', deleteQuote);
        }
        
        const saveQuoteChangesBtn = document.getElementById('saveQuoteChangesBtn');
        if (saveQuoteChangesBtn) {
            saveQuoteChangesBtn.addEventListener('click', saveQuoteChanges);
        }
        
        const saveSegmentBtn = document.getElementById('saveSegmentBtn');
        if (saveSegmentBtn) {
            saveSegmentBtn.addEventListener('click', saveNewSegment);
        }
    }
});
