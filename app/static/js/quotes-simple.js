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
        showLoading();
        const response = await fetch('/api/quotes/');
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const quotes = await response.json();
        hideLoading();
        
        if (quotes.length === 0) {
            recentQuotesDiv.innerHTML = '<div class="alert alert-info">No quotes found. Create your first quote using the form.</div>';
            return;
        }
        
        // Sort by creation date (newest first)
        quotes.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        
        // Show only the 5 most recent quotes
        const recentQuotes = quotes.slice(0, 5);
        
        let html = '';
        recentQuotes.forEach(quote => {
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
        recentQuotesDiv.innerHTML = '<div class="alert alert-danger">Error loading quotes. Please try again later.</div>';
    }
}

// Get city name by ID
function getCityNameById(cityId) {
    // Use the select options to get city names
    const citySelect = document.getElementById('originCity');
    if (!citySelect) return 'Unknown';
    
    const option = Array.from(citySelect.options).find(opt => parseInt(opt.value) === cityId);
    return option ? option.text : 'Unknown City';
}

// Get vehicle name by ID
function getVehicleNameById(vehicleId) {
    // Use the select options to get vehicle names
    const vehicleSelect = document.getElementById('vehicleType');
    if (!vehicleSelect) return 'Unknown';
    
    const option = Array.from(vehicleSelect.options).find(opt => parseInt(opt.value) === vehicleId);
    return option ? option.text.split(' (')[0] : 'Unknown Vehicle';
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
        const response = await fetch('/api/quotes/', {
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
        
        // Fetch quote details
        const response = await fetch(`/api/quotes/${quoteId}/`);
        
        if (!response.ok) {
            throw new Error(`Server responded with an error: ${response.status}`);
        }
        
        const quote = await response.json();
        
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
            exportPdfBtn.href = `/api/quotes/${quoteId}/pdf/`;
        }
        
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

// Initialize when the DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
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
    
    // Log successful initialization
    console.log('Quotes functionality initialized successfully');
});
