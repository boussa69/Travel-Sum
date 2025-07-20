/**
 * Bookings Management JavaScript
 * Handles the bookings management page functionality
 */

let allBookings = [];
let filteredBookings = [];

// Initialize page
document.addEventListener('DOMContentLoaded', function() {
    loadAllBookings();
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    // Search and filter inputs
    document.getElementById('searchCustomer').addEventListener('input', debounce(applyFilters, 300));
    document.getElementById('filterStatus').addEventListener('change', applyFilters);
    document.getElementById('filterDateFrom').addEventListener('change', applyFilters);
    document.getElementById('filterDateTo').addEventListener('change', applyFilters);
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

// Load all bookings from API
async function loadAllBookings() {
    try {
        const response = await fetch('/api/bookings/');
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        allBookings = await response.json();
        filteredBookings = [...allBookings];
        
        // Update summary cards
        updateSummaryCards();
        
        // Update bookings count
        document.getElementById('bookingsCount').textContent = `${allBookings.length} bookings`;
        
        // Render bookings table
        renderBookingsTable();
        
    } catch (error) {
        console.error('Error loading bookings:', error);
        document.getElementById('bookingsTableBody').innerHTML = `
            <tr>
                <td colspan="9" class="text-center py-4">
                    <div class="alert alert-danger">
                        Error loading bookings. Please try again later.
                    </div>
                </td>
            </tr>
        `;
    }
}

// Update summary cards
function updateSummaryCards() {
    const totalBookings = allBookings.length;
    const pendingBookings = allBookings.filter(b => b.status === 'pending').length;
    const confirmedBookings = allBookings.filter(b => b.status === 'confirmed').length;
    const totalRevenue = allBookings.reduce((sum, b) => sum + (b.total_sell || 0), 0);
    
    document.getElementById('totalBookings').textContent = totalBookings;
    document.getElementById('pendingBookings').textContent = pendingBookings;
    document.getElementById('confirmedBookings').textContent = confirmedBookings;
    document.getElementById('totalRevenue').textContent = `€${totalRevenue.toFixed(2)}`;
}

// Apply filters
function applyFilters() {
    const customerSearch = document.getElementById('searchCustomer').value.toLowerCase();
    const statusFilter = document.getElementById('filterStatus').value;
    const dateFrom = document.getElementById('filterDateFrom').value;
    const dateTo = document.getElementById('filterDateTo').value;
    
    filteredBookings = allBookings.filter(booking => {
        // Customer name filter
        if (customerSearch && !booking.customer_name.toLowerCase().includes(customerSearch)) {
            return false;
        }
        
        // Status filter
        if (statusFilter && booking.status !== statusFilter) {
            return false;
        }
        
        // Date range filter
        const travelDate = new Date(booking.start_date);
        if (dateFrom && travelDate < new Date(dateFrom)) {
            return false;
        }
        if (dateTo && travelDate > new Date(dateTo)) {
            return false;
        }
        
        return true;
    });
    
    renderBookingsTable();
}

// Clear filters
function clearFilters() {
    document.getElementById('searchCustomer').value = '';
    document.getElementById('filterStatus').value = '';
    document.getElementById('filterDateFrom').value = '';
    document.getElementById('filterDateTo').value = '';
    
    filteredBookings = [...allBookings];
    renderBookingsTable();
}

// Render bookings table
function renderBookingsTable() {
    const tbody = document.getElementById('bookingsTableBody');
    
    if (filteredBookings.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center py-4">
                    <div class="text-muted">No bookings found matching your criteria.</div>
                </td>
            </tr>
        `;
        return;
    }
    
    // Sort bookings by creation date (newest first)
    filteredBookings.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    let html = '';
    filteredBookings.forEach(booking => {
        const route = getBookingRoute(booking);
        html += `
            <tr>
                <td><strong>${booking.code}</strong></td>
                <td>${booking.customer_name}</td>
                <td><small>${route}</small></td>
                <td>${formatDisplayDate(booking.start_date)}</td>
                <td><span class="badge bg-info">${getBookingPaxCount(booking)} pax</span></td>
                <td><strong>€${booking.total_sell.toFixed(2)}</strong></td>
                <td><span class="badge bg-${getStatusColor(booking.status)}">${booking.status}</span></td>
                <td><small>${formatDisplayDate(booking.created_at)}</small></td>
                <td>
                    <div class="btn-group btn-group-sm">
                        <button class="btn btn-outline-primary" onclick="viewBookingDetails(${booking.id})" title="View Details">
                            <i class="bi bi-eye"></i>
                        </button>
                        ${booking.status === 'pending' ? `
                            <button class="btn btn-success" onclick="confirmBooking(${booking.id})" title="Confirm Booking">
                                <i class="bi bi-check-circle"></i>
                            </button>
                        ` : ''}
                        <button class="btn btn-outline-warning" onclick="assignResources(${booking.id})" title="Assign Resources">
                            <i class="bi bi-person-plus"></i>
                        </button>
                        <button class="btn btn-outline-info" onclick="editBooking(${booking.id})" title="Edit">
                            <i class="bi bi-pencil"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
}

// Get booking route description
function getBookingRoute(booking) {
    if (booking.segments && booking.segments.length > 0) {
        const firstSegment = booking.segments[0];
        if (firstSegment.quote_segment) {
            const origin = getCityCodeById(firstSegment.quote_segment.origin_id);
            const dest = getCityCodeById(firstSegment.quote_segment.dest_id);
            if (origin && dest) {
                return `${origin} → ${dest}`;
            }
        }
    }
    return 'Route information unavailable';
}

// Get booking passenger count
function getBookingPaxCount(booking) {
    return booking.quote ? booking.quote.pax_count : 'N/A';
}

// View booking details
async function viewBookingDetails(bookingId) {
    try {
        const response = await fetch(`/api/bookings/${bookingId}`);
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        const booking = await response.json();
        
        let segmentsHtml = '';
        if (booking.segments && booking.segments.length > 0) {
            segmentsHtml = '<h6>Transportation Segments:</h6><ul class="list-group list-group-flush">';
            booking.segments.forEach((segment, index) => {
                const driver = segment.driver_id ? `Driver: ${segment.driver_id}` : 'No driver assigned';
                const guide = segment.guide_id ? `Guide: ${segment.guide_id}` : 'No guide assigned';
                segmentsHtml += `
                    <li class="list-group-item">
                        <div class="d-flex justify-content-between">
                            <div>
                                <strong>Segment ${index + 1}:</strong> ${getCityCodeById(segment.quote_segment.origin_id)} → ${getCityCodeById(segment.quote_segment.dest_id)}
                                <br><small class="text-muted">${segment.quote_segment.km_distance} km | ${Math.floor(segment.quote_segment.duration / 60)}h ${segment.quote_segment.duration % 60}m</small>
                                <br><small class="text-muted">${driver} | ${guide}</small>
                                ${segment.notes ? `<br><small class="text-info">Notes: ${segment.notes}</small>` : ''}
                            </div>
                            <span class="badge bg-${getStatusColor(segment.status)}">${segment.status}</span>
                        </div>
                    </li>
                `;
            });
            segmentsHtml += '</ul>';
        }
        
        document.getElementById('bookingDetailsContent').innerHTML = `
            <div class="row">
                <div class="col-md-6">
                    <h6>Customer Information</h6>
                    <p><strong>Name:</strong> ${booking.customer_name}</p>
                    <p><strong>Passengers:</strong> ${booking.quote ? booking.quote.pax_count : 'N/A'}</p>
                    <p><strong>Travel Date:</strong> ${formatDisplayDate(booking.start_date)}</p>
                    <p><strong>Status:</strong> <span class="badge bg-${getStatusColor(booking.status)}">${booking.status}</span></p>
                </div>
                <div class="col-md-6">
                    <h6>Booking Information</h6>
                    <p><strong>Booking Code:</strong> ${booking.code}</p>
                    <p><strong>Quote ID:</strong> #${booking.quote_id}</p>
                    <p><strong>Total Value:</strong> <span class="h5 text-primary">€${booking.total_sell.toFixed(2)}</span></p>
                    <p><strong>Created:</strong> ${formatDisplayDate(booking.created_at)}</p>
                    <p><strong>Last Updated:</strong> ${formatDisplayDate(booking.updated_at)}</p>
                </div>
            </div>
            
            ${segmentsHtml}
        `;
        
        // Setup modal buttons
        document.getElementById('bookingEditBtn').onclick = () => editBooking(booking.id);
        document.getElementById('bookingConfirmBtn').onclick = () => confirmBooking(booking.id);
        document.getElementById('bookingAssignResourcesBtn').onclick = () => assignResources(booking.id);
        
        // Show modal
        new bootstrap.Modal(document.getElementById('bookingDetailsModal')).show();
        
    } catch (error) {
        console.error('Error loading booking details:', error);
        showToast('Error', 'Failed to load booking details', 'danger');
    }
}

// Confirm booking
async function confirmBooking(bookingId) {
    if (!confirm('Are you sure you want to confirm this booking?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/bookings/${bookingId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                status: 'confirmed'
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        showToast('Success', 'Booking confirmed successfully', 'success');
        await loadAllBookings();
        
        // Close modal if open
        const modal = bootstrap.Modal.getInstance(document.getElementById('bookingDetailsModal'));
        if (modal) modal.hide();
        
    } catch (error) {
        console.error('Error confirming booking:', error);
        showToast('Error', 'Failed to confirm booking', 'danger');
    }
}

// Assign resources to booking
function assignResources(bookingId) {
    // TODO: Implement resource assignment functionality
    showToast('Info', 'Resource assignment feature coming soon', 'info');
}

// Edit booking
function editBooking(bookingId) {
    // TODO: Implement booking editing functionality
    showToast('Info', 'Booking editing feature coming soon', 'info');
}

// Utility functions
function formatDisplayDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getStatusColor(status) {
    const statusColors = {
        'pending': 'warning',
        'confirmed': 'success',
        'in_progress': 'info',
        'completed': 'primary',
        'cancelled': 'danger'
    };
    return statusColors[status] || 'secondary';
}

function getCityCodeById(cityId) {
    // This would normally fetch from a cities lookup, but for now return a placeholder
    const cityMap = {
        1: 'CAI',
        2: 'LXR',
        3: 'ASW',
        4: 'SSH',
        5: 'RGD'
    };
    return cityMap[cityId] || `City-${cityId}`;
}

function showToast(title, message, type) {
    // Create toast notification
    const toastContainer = document.getElementById('toast-container') || createToastContainer();
    
    const toastElement = document.createElement('div');
    toastElement.className = `toast align-items-center text-white bg-${type} border-0`;
    toastElement.setAttribute('role', 'alert');
    toastElement.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">
                <strong>${title}:</strong> ${message}
            </div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    
    toastContainer.appendChild(toastElement);
    
    const toast = new bootstrap.Toast(toastElement, { delay: 5000 });
    toast.show();
    
    // Remove from DOM after hiding
    toastElement.addEventListener('hidden.bs.toast', () => {
        toastElement.remove();
    });
}

function createToastContainer() {
    const container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container position-fixed top-0 end-0 p-3';
    container.style.zIndex = '1055';
    document.body.appendChild(container);
    return container;
}