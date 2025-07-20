/**
 * Quotes Management JavaScript
 * Handles the quotes management page functionality
 */

let allQuotes = [];
let filteredQuotes = [];

// Initialize page
document.addEventListener('DOMContentLoaded', function() {
    loadAllQuotes();
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    // Search and filter inputs
    document.getElementById('searchCustomer').addEventListener('input', debounce(applyFilters, 300));
    document.getElementById('filterStatus').addEventListener('change', applyFilters);
    document.getElementById('filterDateFrom').addEventListener('change', applyFilters);
    document.getElementById('filterDateTo').addEventListener('change', applyFilters);
    
    // Edit and save buttons
    document.getElementById('saveQuoteBtn').addEventListener('click', saveQuoteChanges);
}

// Debounce function for search input
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Load all quotes from API
async function loadAllQuotes() {
    try {
        const response = await fetch('/api/quotes/');
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        allQuotes = await response.json();
        filteredQuotes = [...allQuotes];
        
        // Update quotes count
        document.getElementById('quotesCount').textContent = `${allQuotes.length} quotes`;
        
        // Render quotes table
        renderQuotesTable();
        
    } catch (error) {
        console.error('Error loading quotes:', error);
        document.getElementById('quotesTableBody').innerHTML = `
            <tr>
                <td colspan="9" class="text-center py-4">
                    <div class="alert alert-danger">
                        Error loading quotes. Please try again later.
                    </div>
                </td>
            </tr>
        `;
    }
}

// Apply filters to quotes
function applyFilters() {
    const customerSearch = document.getElementById('searchCustomer').value.toLowerCase();
    const statusFilter = document.getElementById('filterStatus').value;
    const dateFrom = document.getElementById('filterDateFrom').value;
    const dateTo = document.getElementById('filterDateTo').value;
    
    filteredQuotes = allQuotes.filter(quote => {
        // Customer name filter
        if (customerSearch && !quote.customer_name.toLowerCase().includes(customerSearch)) {
            return false;
        }
        
        // Status filter
        if (statusFilter && quote.status !== statusFilter) {
            return false;
        }
        
        // Date range filter
        const travelDate = new Date(quote.travel_date);
        if (dateFrom && travelDate < new Date(dateFrom)) {
            return false;
        }
        if (dateTo && travelDate > new Date(dateTo)) {
            return false;
        }
        
        return true;
    });
    
    renderQuotesTable();
}

// Clear all filters
function clearFilters() {
    document.getElementById('searchCustomer').value = '';
    document.getElementById('filterStatus').value = '';
    document.getElementById('filterDateFrom').value = '';
    document.getElementById('filterDateTo').value = '';
    
    filteredQuotes = [...allQuotes];
    renderQuotesTable();
}

// Render quotes table
function renderQuotesTable() {
    const tbody = document.getElementById('quotesTableBody');
    
    if (filteredQuotes.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center py-4">
                    <div class="text-muted">No quotes found matching your criteria.</div>
                </td>
            </tr>
        `;
        return;
    }
    
    // Sort quotes by creation date (newest first)
    filteredQuotes.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    let html = '';
    filteredQuotes.forEach(quote => {
        const route = getQuoteRoute(quote);
        html += `
            <tr>
                <td><strong>#${quote.id}</strong></td>
                <td>${quote.customer_name}</td>
                <td><small>${route}</small></td>
                <td>${formatDisplayDate(quote.travel_date)}</td>
                <td><span class="badge bg-info">${quote.pax_count} pax</span></td>
                <td><strong>€${quote.total_price.toFixed(2)}</strong></td>
                <td><span class="badge bg-${getStatusColor(quote.status)}">${quote.status}</span></td>
                <td><small>${formatDisplayDate(quote.created_at)}</small></td>
                <td>
                    <div class="btn-group btn-group-sm">
                        ${(quote.status === 'sent' || quote.status === 'pending') ? `
                            <button class="btn btn-success" onclick="acceptQuote(${quote.id})" title="Accept & Convert to Booking">
                                <i class="bi bi-check-circle"></i> Accept
                            </button>
                        ` : ''}
                        <!-- Debug: Status is ${quote.status} -->
                        <button class="btn btn-outline-primary" onclick="viewQuoteDetails(${quote.id})" title="View Details">
                            <i class="bi bi-eye"></i>
                        </button>
                        <button class="btn btn-outline-warning" onclick="editQuote(${quote.id})" title="Edit">
                            <i class="bi bi-pencil"></i>
                        </button>
                        <a href="/api/quotes/${quote.id}/pdf" class="btn btn-outline-success" title="Export PDF" target="_blank">
                            <i class="bi bi-file-pdf"></i>
                        </a>
                        <button class="btn btn-outline-danger" onclick="deleteQuote(${quote.id})" title="Delete">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
}

// Get route string for a quote
function getQuoteRoute(quote) {
    if (!quote.segments || quote.segments.length === 0) {
        return 'No route defined';
    }
    
    // Get first and last segment to show route
    const firstSegment = quote.segments[0];
    const lastSegment = quote.segments[quote.segments.length - 1];
    
    if (quote.segments.length === 1) {
        return `${getCityCodeById(firstSegment.origin_id)} → ${getCityCodeById(firstSegment.dest_id)}`;
    } else {
        return `${getCityCodeById(firstSegment.origin_id)} → ... → ${getCityCodeById(lastSegment.dest_id)} (${quote.segments.length} segments)`;
    }
}

// Get city code by ID (simplified version)
function getCityCodeById(cityId) {
    // This is a simplified version - in a real app you'd cache city data
    const cityMap = {
        1: 'CAI', 2: 'LUX', 3: 'ASW', 4: 'HRG', 5: 'SSH', 
        6: 'ALE', 7: 'MAR', 8: 'DAK', 9: 'ABU'
    };
    return cityMap[cityId] || 'UNK';
}

// View quote details
async function viewQuoteDetails(quoteId) {
    try {
        const response = await fetch(`/api/quotes/${quoteId}`);
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const quote = await response.json();
        
        let segmentsHtml = '';
        if (quote.segments && quote.segments.length > 0) {
            segmentsHtml = '<h6>Transportation Segments:</h6><ul class="list-group list-group-flush">';
            quote.segments.forEach((segment, index) => {
                segmentsHtml += `
                    <li class="list-group-item d-flex justify-content-between">
                        <div>
                            <strong>Segment ${index + 1}:</strong> ${getCityCodeById(segment.origin_id)} → ${getCityCodeById(segment.dest_id)}
                            <br><small class="text-muted">${segment.km_distance} km | ${Math.floor(segment.duration / 60)}h ${segment.duration % 60}m</small>
                        </div>
                        <span class="badge bg-primary">€${segment.price.toFixed(2)}</span>
                    </li>
                `;
            });
            segmentsHtml += '</ul>';
        }
        
        document.getElementById('quoteDetailsContent').innerHTML = `
            <div class="row">
                <div class="col-md-6">
                    <h6>Customer Information</h6>
                    <p><strong>Name:</strong> ${quote.customer_name}</p>
                    <p><strong>Passengers:</strong> ${quote.pax_count}</p>
                    <p><strong>Travel Date:</strong> ${formatDisplayDate(quote.travel_date)}</p>
                    <p><strong>Status:</strong> <span class="badge bg-${getStatusColor(quote.status)}">${quote.status}</span></p>
                </div>
                <div class="col-md-6">
                    <h6>Quote Information</h6>
                    <p><strong>Quote ID:</strong> #${quote.id}</p>
                    <p><strong>Total Price:</strong> <span class="h5 text-primary">€${quote.total_price.toFixed(2)}</span></p>
                    <p><strong>Created:</strong> ${formatDisplayDate(quote.created_at)}</p>
                    <p><strong>Last Updated:</strong> ${formatDisplayDate(quote.updated_at)}</p>
                </div>
            </div>
            
            ${segmentsHtml}
            
            ${quote.notes ? `<div class="mt-3"><h6>Notes:</h6><p class="text-muted">${quote.notes}</p></div>` : ''}
        `;
        
        // Setup modal buttons
        document.getElementById('quoteDeleteBtn').onclick = () => deleteQuote(quote.id);
        document.getElementById('quoteEditBtn').onclick = () => editQuote(quote.id);
        document.getElementById('quoteExportPdfBtn').href = `/api/quotes/${quote.id}/pdf`;
        
        // Show modal
        new bootstrap.Modal(document.getElementById('quoteDetailsModal')).show();
        
    } catch (error) {
        console.error('Error loading quote details:', error);
        showToast('Error', 'Failed to load quote details', 'danger');
    }
}

// Edit quote
function editQuote(quoteId) {
    const quote = allQuotes.find(q => q.id === quoteId);
    if (!quote) return;
    
    // Populate edit form
    document.getElementById('editQuoteId').value = quote.id;
    document.getElementById('editCustomerName').value = quote.customer_name;
    document.getElementById('editPaxCount').value = quote.pax_count;
    document.getElementById('editTravelDate').value = quote.travel_date.split('T')[0];
    document.getElementById('editNotes').value = quote.notes || '';
    document.getElementById('editStatus').value = quote.status;
    
    // Hide details modal if open
    const detailsModal = bootstrap.Modal.getInstance(document.getElementById('quoteDetailsModal'));
    if (detailsModal) detailsModal.hide();
    
    // Show edit modal
    new bootstrap.Modal(document.getElementById('editQuoteModal')).show();
}

// Save quote changes
async function saveQuoteChanges() {
    const quoteId = document.getElementById('editQuoteId').value;
    const customerName = document.getElementById('editCustomerName').value;
    const paxCount = document.getElementById('editPaxCount').value;
    const travelDate = document.getElementById('editTravelDate').value;
    const notes = document.getElementById('editNotes').value;
    const status = document.getElementById('editStatus').value;
    
    if (!customerName || !paxCount || !travelDate) {
        showToast('Error', 'Please fill in all required fields', 'danger');
        return;
    }
    
    try {
        const response = await fetch(`/api/quotes/${quoteId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                customer_name: customerName,
                pax_count: parseInt(paxCount),
                travel_date: travelDate,
                notes: notes,
                status: status
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        // Close modal
        bootstrap.Modal.getInstance(document.getElementById('editQuoteModal')).hide();
        
        // Reload quotes
        await loadAllQuotes();
        
        showToast('Success', 'Quote updated successfully', 'success');
        
    } catch (error) {
        console.error('Error updating quote:', error);
        showToast('Error', 'Failed to update quote', 'danger');
    }
}

// Accept quote and convert to booking
async function acceptQuote(quoteId) {
    if (!confirm('Are you sure you want to accept this quote and convert it to a booking?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/quotes/${quoteId}/accept`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({})
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const result = await response.json();
        
        // Show success message
        showToast('Success', `Quote accepted successfully! Booking ${result.booking_code} created.`, 'success');
        
        // Reload quotes to reflect updated status
        await loadAllQuotes();
        
        // Navigate to bookings page after short delay
        setTimeout(() => {
            window.location.href = '/bookings';
        }, 2000);
        
    } catch (error) {
        console.error('Error accepting quote:', error);
        showToast('Error', 'Failed to accept quote. Please try again.', 'danger');
    }
}

// Delete quote
async function deleteQuote(quoteId) {
    if (!confirm('Are you sure you want to delete this quote? This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/quotes/${quoteId}`, {
            method: 'DELETE'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        // Close any open modals
        const detailsModal = bootstrap.Modal.getInstance(document.getElementById('quoteDetailsModal'));
        if (detailsModal) detailsModal.hide();
        
        // Reload quotes
        await loadAllQuotes();
        
        showToast('Success', 'Quote deleted successfully', 'success');
        
    } catch (error) {
        console.error('Error deleting quote:', error);
        showToast('Error', 'Failed to delete quote', 'danger');
    }
}

// Utility functions
function formatDisplayDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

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

function showToast(title, message, type = 'primary') {
    // Simple toast implementation - you can enhance this
    const toastContainer = document.querySelector('.toast-container') || document.body;
    const toastId = 'toast-' + Date.now();
    const toastHTML = `
        <div id="${toastId}" class="toast position-fixed top-0 end-0 m-3" role="alert" style="z-index: 9999;">
            <div class="toast-header bg-${type} text-white">
                <strong class="me-auto">${title}</strong>
                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
            </div>
            <div class="toast-body">
                ${message}
            </div>
        </div>
    `;
    
    toastContainer.insertAdjacentHTML('beforeend', toastHTML);
    const toastElement = document.getElementById(toastId);
    const toast = new bootstrap.Toast(toastElement, { autohide: true, delay: 5000 });
    toast.show();
    
    toastElement.addEventListener('hidden.bs.toast', function() {
        toastElement.remove();
    });
}