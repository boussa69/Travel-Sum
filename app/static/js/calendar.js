// app/static/js/calendar.js

// Global variables
let currentCalendarMonth = new Date().getMonth();
let currentCalendarYear = new Date().getFullYear();
let currentWeekStart = new Date();
let currentDay = new Date();

// Main initialization
document.addEventListener('DOMContentLoaded', function() {
    console.log('Calendar and scheduling system initialized');
    
    // Set default dates
    const today = new Date();
    const startDate = document.getElementById('startDate');
    const endDate = document.getElementById('endDate');
    const scheduleDate = document.getElementById('scheduleDate');
    
    if (startDate) startDate.value = today.toISOString().split('T')[0];
    if (endDate) {
        const nextWeek = new Date(today);
        nextWeek.setDate(today.getDate() + 7);
        endDate.value = nextWeek.toISOString().split('T')[0];
    }
    if (scheduleDate) scheduleDate.value = today.toISOString().split('T')[0];
    
    // Initialize calendar
    initializeCalendar();
    
    // Load initial data
    loadAvailability();
    loadUtilizationStats();
    loadTodaysBookings();
    
    // Set up duration change listener (only if elements exist)
    const durationInput = document.getElementById('scheduleDuration');
    const startTimeInput = document.getElementById('scheduleStartTime');
    const endTimeInput = document.getElementById('scheduleEndTime');
    
    if (durationInput && startTimeInput && endTimeInput) {
        durationInput.addEventListener('change', updateEndTime);
        startTimeInput.addEventListener('change', updateEndTime);
    }
    
    // Make functions globally available
    window.switchView = switchView;
    window.navigateMonth = navigateMonth;
    window.navigateWeek = navigateWeek;
    window.navigateDay = navigateDay;
});

// ── Calendar Functions ──────────────────────────────────────────────────────────
function initializeCalendar() {
    const today = new Date();
    generateCalendar(today.getFullYear(), today.getMonth());
}

function generateCalendar(year, month) {
    const calendar = document.getElementById('calendar-body');
    if (!calendar) return;
    
    // Update calendar header with current month/year
    updateCalendarHeader(year, month);
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(firstDay.getDate() - firstDay.getDay());
    
    let html = '';
    let currentDate = new Date(startDate);
    
    // Generate 6 weeks of calendar
    for (let week = 0; week < 6; week++) {
        html += '<tr>';
        
        for (let day = 0; day < 7; day++) {
            const isCurrentMonth = currentDate.getMonth() === month;
            const isToday = currentDate.toDateString() === new Date().toDateString();
            
            let cellClass = 'calendar-cell';
            if (!isCurrentMonth) cellClass += ' text-muted';
            if (isToday) cellClass += ' bg-primary text-white';
            
            html += `<td class="${cellClass}" data-date="${currentDate.toISOString().split('T')[0]}" style="vertical-align: top; padding: 8px;">`;
            html += `<div class="calendar-date mb-1" style="font-weight: 500;">${currentDate.getDate()}</div>`;
            html += `<div class="calendar-bookings" id="bookings-${currentDate.toISOString().split('T')[0]}"></div>`;
            html += '</td>';
            
            currentDate.setDate(currentDate.getDate() + 1);
        }
        
        html += '</tr>';
    }
    
    calendar.innerHTML = html;
    
    // Load bookings for the visible month
    loadCalendarBookings(year, month);
}

function updateCalendarHeader(year, month) {
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'];
    
    // Add navigation to calendar if it doesn't exist
    let calendarContainer = document.getElementById('calendar-container');
    if (calendarContainer) {
        const existingNav = calendarContainer.querySelector('.calendar-nav');
        if (!existingNav) {
            const navHtml = `
                <div class="calendar-nav d-flex justify-content-between align-items-center mb-3">
                    <button class="btn btn-outline-secondary btn-sm" onclick="navigateMonth(-1)">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M15 18l-6-6 6-6"/>
                        </svg>
                    </button>
                    <h5 class="mb-0" id="calendar-month-year">${monthNames[month]} ${year}</h5>
                    <button class="btn btn-outline-secondary btn-sm" onclick="navigateMonth(1)">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M9 18l6-6-6-6"/>
                        </svg>
                    </button>
                </div>
            `;
            calendarContainer.insertAdjacentHTML('afterbegin', navHtml);
        } else {
            document.getElementById('calendar-month-year').textContent = `${monthNames[month]} ${year}`;
        }
    }
}

function navigateMonth(direction) {
    currentCalendarMonth += direction;
    if (currentCalendarMonth < 0) {
        currentCalendarMonth = 11;
        currentCalendarYear--;
    } else if (currentCalendarMonth > 11) {
        currentCalendarMonth = 0;
        currentCalendarYear++;
    }
    generateCalendar(currentCalendarYear, currentCalendarMonth);
}

async function loadCalendarBookings(year, month) {
    try {
        const startDate = new Date(year, month, 1).toISOString().split('T')[0];
        const endDate = new Date(year, month + 1, 0).toISOString().split('T')[0];
        
        // This would need to be implemented in the backend
        const response = await fetch(`/api/bookings?start_date=${startDate}&end_date=${endDate}`);
        if (!response.ok) return;
        
        const bookings = await response.json();
        
        // Clear existing bookings
        document.querySelectorAll('.calendar-bookings').forEach(div => div.innerHTML = '');
        
        // Add bookings to calendar
        bookings.forEach(booking => {
            const bookingElement = document.createElement('div');
            bookingElement.className = `calendar-booking ${booking.resource_type.toLowerCase()}`;
            bookingElement.textContent = `${booking.resource_name} ${booking.start_time}`;
            bookingElement.title = `${booking.resource_name} - ${booking.start_time} to ${booking.end_time}`;
            
            if (booking.conflict) {
                bookingElement.classList.add('conflict');
            }
            
            const dateCell = document.getElementById(`bookings-${booking.date}`);
            if (dateCell) {
                dateCell.appendChild(bookingElement);
            }
        });
        
    } catch (error) {
        console.error('Error loading calendar bookings:', error);
    }
}

function switchView(view) {
    // Update active button
    document.querySelectorAll('.btn-group button').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    console.log(`Switching to ${view} view`);
    
    // Implement different calendar views
    const calendarContainer = document.getElementById('calendar-container');
    if (!calendarContainer) return;
    
    switch(view) {
        case 'month':
            showMonthView();
            break;
        case 'week':
            showWeekView();
            break;
        case 'day':
            showDayView();
            break;
    }
}

function showMonthView() {
    if (!currentCalendarYear) currentCalendarYear = new Date().getFullYear();
    if (!currentCalendarMonth) currentCalendarMonth = new Date().getMonth();
    generateCalendar(currentCalendarYear, currentCalendarMonth);
}

function showWeekView() {
    const container = document.getElementById('calendar-container');
    const today = new Date();
    const startOfWeek = currentWeekStart || new Date(today);
    if (!currentWeekStart) {
        startOfWeek.setDate(today.getDate() - today.getDay());
        currentWeekStart = new Date(startOfWeek);
    }
    
    let html = `
        <div class="week-view">
            <div class="d-flex justify-content-between align-items-center mb-3">
                <button class="btn btn-outline-secondary btn-sm" onclick="navigateWeek(-1)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M15 18l-6-6 6-6"/>
                    </svg>
                    Previous Week
                </button>
                <h5 class="mb-0">Week of ${startOfWeek.toLocaleDateString()}</h5>
                <button class="btn btn-outline-secondary btn-sm" onclick="navigateWeek(1)">
                    Next Week
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M9 18l6-6-6-6"/>
                    </svg>
                </button>
            </div>
            <div class="row g-2">
    `;
    
    for (let i = 0; i < 7; i++) {
        const date = new Date(startOfWeek);
        date.setDate(startOfWeek.getDate() + i);
        const isToday = date.toDateString() === today.toDateString();
        
        html += `
            <div class="col">
                <div class="card h-100 ${isToday ? 'border-primary' : ''}">
                    <div class="card-header text-center ${isToday ? 'bg-primary text-white' : ''}">
                        <h6 class="mb-0">${date.toLocaleDateString('en-US', { weekday: 'short' })}</h6>
                        <small class="text-muted ${isToday ? 'text-white-50' : ''}">${date.getDate()}</small>
                    </div>
                    <div class="card-body p-2" style="min-height: 200px;">
                        <div id="bookings-${date.toISOString().split('T')[0]}" class="day-bookings"></div>
                    </div>
                </div>
            </div>
        `;
    }
    
    html += `
            </div>
        </div>
    `;
    
    container.innerHTML = html;
    loadWeekBookings(startOfWeek);
}

function showDayView() {
    const container = document.getElementById('calendar-container');
    const displayDate = currentDay || new Date();
    
    let html = `
        <div class="day-view">
            <div class="d-flex justify-content-between align-items-center mb-3">
                <button class="btn btn-outline-secondary btn-sm" onclick="navigateDay(-1)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M15 18l-6-6 6-6"/>
                    </svg>
                    Previous Day
                </button>
                <h5 class="mb-0">${displayDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</h5>
                <button class="btn btn-outline-secondary btn-sm" onclick="navigateDay(1)">
                    Next Day
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M9 18l6-6-6-6"/>
                    </svg>
                </button>
            </div>
            <div class="row">
                <div class="col-12">
                    <div class="card">
                        <div class="card-body p-0">
                            <div class="time-slots">
    `;
    
    // Generate hourly time slots
    for (let hour = 8; hour < 18; hour++) {
        const timeSlot = `${hour.toString().padStart(2, '0')}:00`;
        html += `
            <div class="time-slot border-bottom py-3 px-3">
                <div class="row align-items-center">
                    <div class="col-2">
                        <strong class="text-muted">${timeSlot}</strong>
                    </div>
                    <div class="col-10">
                        <div id="slot-${hour}" class="slot-bookings"></div>
                    </div>
                </div>
            </div>
        `;
    }
    
    html += `
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    container.innerHTML = html;
    loadDayBookings(displayDate);
}

function navigateWeek(direction) {
    currentWeekStart.setDate(currentWeekStart.getDate() + (direction * 7));
    showWeekView();
}

function navigateDay(direction) {
    if (!currentDay) currentDay = new Date();
    currentDay.setDate(currentDay.getDate() + direction);
    showDayView();
}

async function loadWeekBookings(startDate) {
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 6);
    
    try {
        const response = await fetch(`/api/bookings?start_date=${startDate.toISOString().split('T')[0]}&end_date=${endDate.toISOString().split('T')[0]}`);
        if (!response.ok) return;
        
        const bookings = await response.json();
        
        bookings.forEach(booking => {
            const bookingElement = document.createElement('div');
            bookingElement.className = `booking-item mb-1 p-1 rounded ${booking.resource_type.toLowerCase()}`;
            bookingElement.innerHTML = `
                <small><strong>${booking.resource_name}</strong></small><br>
                <small>${booking.start_time} - ${booking.end_time}</small>
            `;
            
            const dateCell = document.getElementById(`bookings-${booking.date}`);
            if (dateCell) {
                dateCell.appendChild(bookingElement);
            }
        });
    } catch (error) {
        console.error('Error loading week bookings:', error);
    }
}

async function loadDayBookings(date) {
    try {
        const response = await fetch(`/api/bookings?start_date=${date.toISOString().split('T')[0]}&end_date=${date.toISOString().split('T')[0]}`);
        if (!response.ok) return;
        
        const bookings = await response.json();
        
        // Clear existing bookings
        for (let hour = 8; hour < 18; hour++) {
            const slotElement = document.getElementById(`slot-${hour}`);
            if (slotElement) {
                slotElement.innerHTML = '';
            }
        }
        
        bookings.forEach(booking => {
            const startHour = parseInt(booking.start_time.split(':')[0]);
            const endHour = parseInt(booking.end_time.split(':')[0]);
            
            // Place booking in the start hour slot
            const slotElement = document.getElementById(`slot-${startHour}`);
            if (slotElement) {
                const bookingElement = document.createElement('div');
                bookingElement.className = `booking-block p-2 mb-1 rounded ${booking.resource_type.toLowerCase()}`;
                bookingElement.innerHTML = `
                    <strong>${booking.resource_name}</strong><br>
                    <small>${booking.start_time} - ${booking.end_time}</small>
                    ${booking.priority > 2 ? '<span class="badge bg-danger ms-1">High</span>' : ''}
                    ${booking.flexible ? '<span class="badge bg-info ms-1">Flexible</span>' : ''}
                `;
                slotElement.appendChild(bookingElement);
            }
        });
    } catch (error) {
        console.error('Error loading day bookings:', error);
    }
}

// ── Availability Functions ──────────────────────────────────────────────────────
async function loadAvailability() {
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;
    const resourceType = document.getElementById('resourceTypeFilter').value;
    
    try {
        const params = new URLSearchParams({
            start_date: startDate,
            end_date: endDate,
            duration_minutes: 60
        });
        
        if (resourceType) params.append('resource_type', resourceType);
        
        const response = await fetch(`/api/availability?${params}`);
        if (!response.ok) throw new Error('Failed to load availability');
        
        const availabilitySlots = await response.json();
        displayAvailability(availabilitySlots);
        
    } catch (error) {
        console.error('Error loading availability:', error);
        document.getElementById('availabilityList').innerHTML = 
            '<p class="text-muted">Error loading availability data</p>';
    }
}

function displayAvailability(slots) {
    const container = document.getElementById('availabilityList');
    if (!container) return;
    
    if (slots.length === 0) {
        container.innerHTML = '<p class="text-muted">No availability found for the selected criteria</p>';
        return;
    }
    
    const html = slots.map(slot => `
        <div class="availability-item" onclick="selectAvailabilitySlot('${slot.resource_id}', '${slot.date}', '${slot.start_time}', '${slot.end_time}')">
            <div class="availability-resource">${slot.resource_name || `Resource ${slot.resource_id}`}</div>
            <div class="availability-time">${slot.date} ${slot.start_time} - ${slot.end_time}</div>
            <div class="availability-duration">${slot.duration_minutes} minutes available</div>
        </div>
    `).join('');
    
    container.innerHTML = html;
}

function selectAvailabilitySlot(resourceId, date, startTime, endTime) {
    // Pre-fill the scheduling form
    document.getElementById('scheduleResource').value = resourceId;
    document.getElementById('scheduleDate').value = date;
    document.getElementById('scheduleStartTime').value = startTime;
    document.getElementById('scheduleEndTime').value = endTime;
    
    // Show the scheduling modal
    const modal = new bootstrap.Modal(document.getElementById('scheduleModal'));
    modal.show();
}

// ── Conflict Detection ──────────────────────────────────────────────────────────
async function checkConflicts() {
    try {
        const response = await fetch('/api/conflicts');
        if (!response.ok) throw new Error('Failed to check conflicts');
        
        const conflicts = await response.json();
        displayConflicts(conflicts);
        
    } catch (error) {
        console.error('Error checking conflicts:', error);
        showToast('Error checking conflicts', 'error');
    }
}

function displayConflicts(conflicts) {
    const alertContainer = document.getElementById('conflictAlerts');
    const conflictList = document.getElementById('conflictList');
    
    if (conflicts.length === 0) {
        alertContainer.style.display = 'none';
        showToast('No conflicts detected', 'success');
        return;
    }
    
    const html = conflicts.map(conflict => `
        <div class="conflict-item">
            <strong>${conflict.resource_name}</strong> - ${conflict.date}
            <br>
            <small class="text-muted">
                ${conflict.conflict_type.replace('_', ' ').toUpperCase()} 
                (${conflict.time_overlap}) - 
                <span class="badge bg-${conflict.severity === 'critical' ? 'danger' : conflict.severity === 'warning' ? 'warning' : 'secondary'}">${conflict.severity}</span>
            </small>
        </div>
    `).join('');
    
    conflictList.innerHTML = html;
    alertContainer.style.display = 'block';
}

async function resolveConflicts() {
    try {
        const response = await fetch('/api/resolve-conflicts', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ auto_resolve: true })
        });
        
        if (!response.ok) throw new Error('Failed to resolve conflicts');
        
        const result = await response.json();
        showToast(`Resolved ${result.resolved} out of ${result.conflicts.length} conflicts`, 'success');
        
        // Refresh the calendar and availability
        initializeCalendar();
        loadAvailability();
        
    } catch (error) {
        console.error('Error resolving conflicts:', error);
        showToast('Error resolving conflicts', 'error');
    }
}

// ── Scheduling Functions ────────────────────────────────────────────────────────
async function loadResourceOptions() {
    const resourceType = document.getElementById('scheduleResourceType').value;
    const resourceSelect = document.getElementById('scheduleResource');
    
    if (!resourceType) {
        resourceSelect.innerHTML = '<option value="">Select Resource</option>';
        return;
    }
    
    try {
        const response = await fetch(`/resources/api/list?resource_type=${resourceType}`);
        if (!response.ok) throw new Error('Failed to load resources');
        
        const data = await response.json();
        const resources = data.resources || [];
        
        const html = '<option value="">Select Resource</option>' +
            resources.map(resource => 
                `<option value="${resource.id}">${resource.name}</option>`
            ).join('');
        
        resourceSelect.innerHTML = html;
        
    } catch (error) {
        console.error('Error loading resource options:', error);
        resourceSelect.innerHTML = '<option value="">Error loading resources</option>';
    }
}

function updateEndTime() {
    const durationInput = document.getElementById('scheduleDuration');
    const startTimeInput = document.getElementById('scheduleStartTime');
    const endTimeInput = document.getElementById('scheduleEndTime');
    
    if (!durationInput || !startTimeInput || !endTimeInput) return;
    
    const duration = parseInt(durationInput.value) || 0;
    const startTime = startTimeInput.value;
    
    if (startTime && duration > 0) {
        const [hours, minutes] = startTime.split(':').map(Number);
        const startDate = new Date();
        startDate.setHours(hours, minutes, 0, 0);
        
        const endDate = new Date(startDate);
        endDate.setHours(endDate.getHours() + duration);
        
        const endTimeString = endDate.toTimeString().slice(0, 5);
        endTimeInput.value = endTimeString;
    }
}

async function getSuggestions() {
    const resourceType = document.getElementById('scheduleResourceType').value;
    const date = document.getElementById('scheduleDate').value;
    const duration = document.getElementById('scheduleDuration').value;
    const priority = document.getElementById('schedulePriority').value;
    
    if (!resourceType) {
        showToast('Please select a resource type first', 'warning');
        return;
    }
    
    try {
        const params = new URLSearchParams({
            resource_type: resourceType,
            duration_minutes: duration * 60,
            priority: priority
        });
        
        if (date) params.append('required_date', date);
        
        const response = await fetch(`/api/suggestions?${params}`);
        if (!response.ok) throw new Error('Failed to get suggestions');
        
        const suggestions = await response.json();
        displaySuggestions(suggestions);
        
    } catch (error) {
        console.error('Error getting suggestions:', error);
        showToast('Error getting scheduling suggestions', 'error');
    }
}

function displaySuggestions(suggestions) {
    const container = document.getElementById('schedulingSuggestions');
    const suggestionsList = document.getElementById('suggestionsList');
    
    if (suggestions.length === 0) {
        suggestionsList.innerHTML = '<p class="text-muted">No suggestions available</p>';
        container.style.display = 'block';
        return;
    }
    
    const html = suggestions.map(suggestion => `
        <div class="suggestion-item" onclick="applySuggestion('${suggestion.resource_id}', '${suggestion.suggested_date}', '${suggestion.suggested_start_time}', '${suggestion.suggested_end_time}')">
            <div class="d-flex justify-content-between align-items-start">
                <div>
                    <strong>${suggestion.resource_name}</strong>
                    <br>
                    <small class="text-muted">
                        ${suggestion.suggested_date} ${suggestion.suggested_start_time} - ${suggestion.suggested_end_time}
                    </small>
                    <br>
                    <small>${suggestion.reason}</small>
                </div>
                <span class="confidence-score">${Math.round(suggestion.confidence_score * 10)}%</span>
            </div>
        </div>
    `).join('');
    
    suggestionsList.innerHTML = html;
    container.style.display = 'block';
}

function applySuggestion(resourceId, date, startTime, endTime) {
    document.getElementById('scheduleResource').value = resourceId;
    document.getElementById('scheduleDate').value = date;
    document.getElementById('scheduleStartTime').value = startTime;
    document.getElementById('scheduleEndTime').value = endTime;
    
    // Hide suggestions
    document.getElementById('schedulingSuggestions').style.display = 'none';
    
    showToast('Suggestion applied to form', 'success');
}

async function scheduleResource() {
    const resourceId = document.getElementById('scheduleResource').value;
    const date = document.getElementById('scheduleDate').value;
    const startTime = document.getElementById('scheduleStartTime').value;
    const endTime = document.getElementById('scheduleEndTime').value;
    const priority = document.getElementById('schedulePriority').value;
    const flexible = document.getElementById('scheduleFlexible').checked;
    const notes = document.getElementById('scheduleNotes').value;
    
    if (!resourceId || !date || !startTime || !endTime) {
        showToast('Please fill in all required fields', 'warning');
        return;
    }
    
    const bookingData = {
        resource_id: parseInt(resourceId),
        booking_date: date,
        start_time: startTime,
        end_time: endTime,
        priority: parseInt(priority),
        flexible: flexible,
        notes: notes,
        status: 'confirmed'
    };
    
    try {
        const response = await fetch('/api/schedule-booking', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(bookingData)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || 'Failed to schedule resource');
        }
        
        const result = await response.json();
        showToast('Resource scheduled successfully', 'success');
        
        // Close modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('scheduleModal'));
        if (modal) modal.hide();
        
        // Reset form
        document.getElementById('scheduleForm').reset();
        
        // Refresh calendar and availability
        initializeCalendar();
        loadAvailability();
        loadTodaysBookings();
        
    } catch (error) {
        console.error('Error scheduling resource:', error);
        showToast(error.message, 'error');
    }
}

// ── Utilization Statistics ──────────────────────────────────────────────────────
async function loadUtilizationStats() {
    try {
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 30);
        
        const params = new URLSearchParams({
            start_date: startDate.toISOString().split('T')[0],
            end_date: new Date().toISOString().split('T')[0]
        });
        
        const response = await fetch(`/api/utilization?${params}`);
        if (!response.ok) throw new Error('Failed to load utilization stats');
        
        const data = await response.json();
        displayUtilizationStats(data.utilization_stats);
        
    } catch (error) {
        console.error('Error loading utilization stats:', error);
        document.getElementById('utilizationStats').innerHTML = 
            '<p class="text-muted">Error loading utilization data</p>';
    }
}

function displayUtilizationStats(stats) {
    const container = document.getElementById('utilizationStats');
    if (!container) return;
    
    if (Object.keys(stats).length === 0) {
        container.innerHTML = '<p class="text-muted">No utilization data available</p>';
        return;
    }
    
    const html = Object.entries(stats).map(([resourceId, stat]) => `
        <div class="mb-3">
            <div class="d-flex justify-content-between align-items-center">
                <strong>${stat.resource_name}</strong>
                <span class="text-muted">${Math.round(stat.utilization_percentage)}%</span>
            </div>
            <div class="utilization-bar">
                <div class="utilization-fill" style="width: ${stat.utilization_percentage}%"></div>
            </div>
            <small class="text-muted">
                ${stat.total_bookings} bookings | ${Math.round(stat.total_hours)}h | €${Math.round(stat.revenue)}
            </small>
        </div>
    `).join('');
    
    container.innerHTML = html;
}

// ── Today's Bookings ────────────────────────────────────────────────────────────
async function loadTodaysBookings() {
    try {
        const today = new Date().toISOString().split('T')[0];
        const response = await fetch(`/api/bookings?date=${today}`);
        
        if (!response.ok) {
            // If endpoint doesn't exist, show placeholder
            document.getElementById('todaysBookings').innerHTML = 
                '<div class="col-12"><p class="text-muted">No bookings for today</p></div>';
            return;
        }
        
        const bookings = await response.json();
        displayTodaysBookings(bookings);
        
    } catch (error) {
        console.error('Error loading today\'s bookings:', error);
        document.getElementById('todaysBookings').innerHTML = 
            '<div class="col-12"><p class="text-muted">Error loading today\'s bookings</p></div>';
    }
}

function displayTodaysBookings(bookings) {
    const container = document.getElementById('todaysBookings');
    if (!container) return;
    
    if (bookings.length === 0) {
        container.innerHTML = '<div class="col-12"><p class="text-muted">No bookings scheduled for today</p></div>';
        return;
    }
    
    const html = bookings.map(booking => `
        <div class="col-md-6 col-lg-4 mb-3">
            <div class="card border-start border-primary border-3">
                <div class="card-body">
                    <h6 class="card-title">${booking.resource_name}</h6>
                    <p class="card-text">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="me-1">
                            <circle cx="12" cy="12" r="3"/>
                            <path d="M12 1v6m0 6v6"/>
                        </svg>
                        ${booking.start_time} - ${booking.end_time}
                    </p>
                    <p class="card-text">
                        <small class="text-muted">
                            ${booking.tour_name || 'Private booking'} 
                            ${booking.priority > 2 ? '<span class="badge bg-danger ms-1">High Priority</span>' : ''}
                        </small>
                    </p>
                </div>
            </div>
        </div>
    `).join('');
    
    container.innerHTML = html;
}

// ── Utility Functions ───────────────────────────────────────────────────────────
function filterResources() {
    loadAvailability();
}

function showToast(message, type = 'info') {
    // Create toast container if it doesn't exist
    let toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toastContainer';
        toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
        document.body.appendChild(toastContainer);
    }
    
    const toastId = 'toast-' + Date.now();
    const bgClass = type === 'success' ? 'bg-success' : type === 'error' ? 'bg-danger' : 'bg-info';
    
    const toastHtml = `
        <div id="${toastId}" class="toast align-items-center text-white ${bgClass} border-0" role="alert" aria-live="assertive" aria-atomic="true">
            <div class="d-flex">
                <div class="toast-body">
                    ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
        </div>
    `;
    
    toastContainer.insertAdjacentHTML('beforeend', toastHtml);
    
    const toastElement = document.getElementById(toastId);
    const toast = new bootstrap.Toast(toastElement);
    toast.show();
    
    // Remove toast from DOM after it's hidden
    toastElement.addEventListener('hidden.bs.toast', () => {
        toastElement.remove();
    });
}