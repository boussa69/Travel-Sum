// calendar.js - Calendar view and scheduling functionality

document.addEventListener('DOMContentLoaded', async () => {
    // Initialize variables
    let currentYear = new Date().getFullYear();
    let currentMonth = new Date().getMonth() + 1; // JavaScript months are 0-indexed
    let currentResourceId = null;
    let resources = [];
    let vehicleTypes = [];
    let tours = [];
    
    // Initialize event listeners
    document.getElementById('prevMonth').addEventListener('click', () => navigateMonth(-1));
    document.getElementById('nextMonth').addEventListener('click', () => navigateMonth(1));
    document.getElementById('currentMonth').addEventListener('click', () => goToCurrentMonth());
    document.getElementById('resourceFilter').addEventListener('change', handleResourceFilterChange);
    document.getElementById('resourceType').addEventListener('change', handleResourceTypeChange);
    document.getElementById('saveResourceBtn').addEventListener('click', saveResource);
    document.getElementById('bookingTour').addEventListener('change', handleTourChange);
    document.getElementById('saveBookingBtn').addEventListener('click', saveBooking);
    document.getElementById('allDayCheck')?.addEventListener('change', function() {
        document.getElementById('timeFields').style.display = this.checked ? 'none' : 'block';
    });
    document.getElementById('reason')?.addEventListener('change', function() {
        document.getElementById('otherReason').style.display = this.value === 'other' ? 'block' : 'none';
    });
    document.getElementById('addBookingForDayBtn')?.addEventListener('click', function() {
        // Pre-set the booking date in the booking modal
        const dayTitle = document.getElementById('dayTitle').textContent;
        const dateParts = dayTitle.split(' ')[1].split('/');
        const formattedDate = `${currentYear}-${dateParts[0].padStart(2, '0')}-${dateParts[1].padStart(2, '0')}`;
        document.getElementById('bookingDate').value = formattedDate;
        
        // Close the day modal and open the booking modal
        const dayModal = bootstrap.Modal.getInstance(document.getElementById('resourceCalendarModal'));
        dayModal.hide();
        
        // Open booking modal
        const bookingModal = new bootstrap.Modal(document.getElementById('bookingModal'));
        bookingModal.show();
    });
    
    // Load initial data
    await Promise.all([
        loadResources(),
        loadVehicleTypes(),
        loadTours()
    ]);
    
    // Render the calendar for the current month
    renderCalendar(currentYear, currentMonth);
    
    // Navigation functions
    function navigateMonth(change) {
        currentMonth += change;
        
        if (currentMonth > 12) {
            currentMonth = 1;
            currentYear++;
        } else if (currentMonth < 1) {
            currentMonth = 12;
            currentYear--;
        }
        
        renderCalendar(currentYear, currentMonth);
    }
    
    function goToCurrentMonth() {
        const now = new Date();
        currentYear = now.getFullYear();
        currentMonth = now.getMonth() + 1;
        renderCalendar(currentYear, currentMonth);
    }
    
    // Filter and UI handlers
    function handleResourceFilterChange() {
        currentResourceId = this.value || null;
        renderCalendar(currentYear, currentMonth);
    }
    
    function handleResourceTypeChange() {
        const resourceType = this.value;
        const vehicleFields = document.getElementById('vehicleFields');
        const guideFields = document.getElementById('guideFields');
        
        // Show/hide fields based on resource type
        if (resourceType === 'vehicle') {
            vehicleFields.style.display = 'block';
            guideFields.style.display = 'none';
        } else if (resourceType === 'guide' || resourceType === 'driver') {
            vehicleFields.style.display = 'none';
            guideFields.style.display = 'block';
        } else {
            vehicleFields.style.display = 'none';
            guideFields.style.display = 'none';
        }
    }
    
    function handleTourChange() {
        const tourId = this.value;
        loadTourSegments(tourId);
    }
    
    // Data loading functions
    async function loadResources() {
        try {
            const response = await fetch('/api/schedule/resources/');
            if (!response.ok) throw new Error('Failed to load resources');
            
            resources = await response.json();
            populateResourceFilters(resources);
        } catch (error) {
            console.error('Error loading resources:', error);
            showToast('Error loading resources', error.message, 'danger');
        }
    }
    
    async function loadVehicleTypes() {
        try {
            const response = await fetch('/api/vehicles/');
            if (!response.ok) throw new Error('Failed to load vehicle types');
            
            vehicleTypes = await response.json();
            populateVehicleSelect(vehicleTypes);
        } catch (error) {
            console.error('Error loading vehicle types:', error);
            // Don't show toast as this is not critical
        }
    }
    
    async function loadTours() {
        try {
            const response = await fetch('/api/tours/');
            if (!response.ok) throw new Error('Failed to load tours');
            
            tours = await response.json();
            populateTourSelect(tours);
        } catch (error) {
            console.error('Error loading tours:', error);
            // Don't show toast as this is not critical
        }
    }
    
    async function loadTourSegments(tourId) {
        if (!tourId) return;
        
        try {
            const response = await fetch(`/api/tours/${tourId}/segments`);
            if (!response.ok) throw new Error('Failed to load tour segments');
            
            const segments = await response.json();
            populateSegmentSelect(segments);
        } catch (error) {
            console.error('Error loading tour segments:', error);
            showToast('Error', 'Failed to load tour segments', 'danger');
        }
    }
    
    async function loadCalendarData(year, month) {
        try {
            let url = `/api/schedule/calendar/month/${year}/${month}`;
            if (currentResourceId) {
                url += `?resource_id=${currentResourceId}`;
            }
            
            const response = await fetch(url);
            if (!response.ok) throw new Error('Failed to load calendar data');
            
            return await response.json();
        } catch (error) {
            console.error('Error loading calendar data:', error);
            showToast('Error', 'Failed to load calendar data', 'danger');
            return null;
        }
    }
    
    async function loadUpcomingBookings() {
        try {
            // Get bookings for next 7 days
            const now = new Date();
            const endDate = new Date();
            endDate.setDate(now.getDate() + 7);
            
            const startDateStr = formatDateForAPI(now);
            const endDateStr = formatDateForAPI(endDate);
            
            const response = await fetch(`/api/schedule/bookings/?start_date=${startDateStr}&end_date=${endDateStr}`);
            if (!response.ok) throw new Error('Failed to load upcoming bookings');
            
            const bookings = await response.json();
            displayUpcomingBookings(bookings);
        } catch (error) {
            console.error('Error loading upcoming bookings:', error);
        }
    }
    
    async function loadConflicts() {
        try {
            const response = await fetch('/api/schedule/conflicts/?resolution_status=unresolved');
            if (!response.ok) throw new Error('Failed to load conflicts');
            
            const conflicts = await response.json();
            displayConflicts(conflicts);
        } catch (error) {
            console.error('Error loading conflicts:', error);
        }
    }
    
    // Render functions
    async function renderCalendar(year, month) {
        // Update title
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];
        document.getElementById('calendarTitle').textContent = `${monthNames[month - 1]} ${year}`;
        
        // Get calendar data from API
        const calendarData = await loadCalendarData(year, month);
        if (!calendarData) return;
        
        // Get the first day of the month (0 = Sunday, 1 = Monday, etc.)
        const firstDay = new Date(year, month - 1, 1).getDay();
        
        // Get the number of days in the month
        const daysInMonth = new Date(year, month, 0).getDate();
        
        // Create calendar grid
        const calendarGrid = document.getElementById('calendarGrid');
        calendarGrid.innerHTML = '';
        
        // Add empty cells for days before the first day of the month
        for (let i = 0; i < firstDay; i++) {
            const emptyCell = document.createElement('div');
            emptyCell.className = 'calendar-day empty';
            calendarGrid.appendChild(emptyCell);
        }
        
        // Create a cell for each day in the month
        for (let day = 1; day <= daysInMonth; day++) {
            const dayData = calendarData.days.find(d => new Date(d.date).getDate() === day);
            const cell = createDayCell(day, dayData);
            calendarGrid.appendChild(cell);
        }
        
        // Also refresh the upcoming bookings and conflicts
        await Promise.all([
            loadUpcomingBookings(),
            loadConflicts()
        ]);
    }
    
    function createDayCell(day, dayData) {
        const cell = document.createElement('div');
        cell.className = 'calendar-day';
        
        // Check if it's today
        const today = new Date();
        if (today.getFullYear() === currentYear && today.getMonth() + 1 === currentMonth && today.getDate() === day) {
            cell.classList.add('today');
        }
        
        // Create day number
        const dayNumber = document.createElement('div');
        dayNumber.className = 'calendar-day-number';
        dayNumber.textContent = day;
        cell.appendChild(dayNumber);
        
        // Add any bookings or unavailability periods if we have data
        if (dayData) {
            // Add conflicts indicator
            if (dayData.is_conflict) {
                cell.classList.add('has-conflict');
            }
            
            // Add unavailable indicator
            if (dayData.unavailable && dayData.unavailable.length > 0) {
                cell.classList.add('has-unavailable');
            }
            
            // Add booking events
            if (dayData.bookings && dayData.bookings.length > 0) {
                dayData.bookings.forEach(booking => {
                    const eventDiv = document.createElement('div');
                    eventDiv.className = 'event event-booking';
                    if (dayData.is_conflict) {
                        eventDiv.classList.add('event-conflict');
                    }
                    eventDiv.textContent = `${booking.start_time.substr(0, 5)} - ${getResourceName(booking.resource_id)}`;
                    eventDiv.dataset.bookingId = booking.id;
                    cell.appendChild(eventDiv);
                });
            }
            
            // Add unavailability events
            if (dayData.unavailable && dayData.unavailable.length > 0) {
                dayData.unavailable.forEach(unavail => {
                    const eventDiv = document.createElement('div');
                    eventDiv.className = 'event event-unavailable';
                    eventDiv.textContent = unavail.is_all_day 
                        ? `${getResourceName(unavail.resource_id)} - ${unavail.reason}`
                        : `${unavail.start_time.substr(0, 5)} - ${getResourceName(unavail.resource_id)}`;
                    eventDiv.dataset.unavailId = unavail.id;
                    cell.appendChild(eventDiv);
                });
            }
        }
        
        // Add click event to open day details
        cell.addEventListener('click', () => showDayDetails(day, dayData));
        
        return cell;
    }
    
    function getResourceName(resourceId) {
        const resource = resources.find(r => r.id === resourceId);
        return resource ? resource.name : 'Unknown';
    }
    
    function showDayDetails(day, dayData) {
        const modal = document.getElementById('resourceCalendarModal');
        const modalTitle = document.getElementById('dayTitle');
        const dayBookings = document.getElementById('dayBookings');
        const dayUnavailable = document.getElementById('dayUnavailable');
        
        // Format date for title
        modalTitle.textContent = `${currentMonth}/${day}/${currentYear}`;
        
        // Clear existing content
        dayBookings.innerHTML = '';
        dayUnavailable.innerHTML = '';
        
        if (dayData) {
            // Add bookings
            if (dayData.bookings && dayData.bookings.length > 0) {
                dayData.bookings.forEach(booking => {
                    const item = document.createElement('div');
                    item.className = 'list-group-item';
                    const resourceName = getResourceName(booking.resource_id);
                    const tourName = getTourName(booking.tour_id);
                    
                    item.innerHTML = `
                        <div class="d-flex w-100 justify-content-between">
                            <h6 class="mb-1">${resourceName}</h6>
                            <small>${booking.start_time.substr(0, 5)} - ${booking.end_time.substr(0, 5)}</small>
                        </div>
                        <p class="mb-1">Tour: ${tourName}</p>
                        <div class="d-flex justify-content-between align-items-center">
                            <small class="text-muted">Status: ${booking.status}</small>
                            <button class="btn btn-sm btn-outline-danger cancel-booking-btn" data-id="${booking.id}">Cancel</button>
                        </div>
                    `;
                    dayBookings.appendChild(item);
                });
                
                // Add event listeners to cancel buttons
                dayBookings.querySelectorAll('.cancel-booking-btn').forEach(btn => {
                    btn.addEventListener('click', async (event) => {
                        event.preventDefault();
                        const bookingId = event.target.dataset.id;
                        await cancelBooking(bookingId);
                        
                        // Close the modal and refresh calendar
                        const modal = bootstrap.Modal.getInstance(document.getElementById('resourceCalendarModal'));
                        modal.hide();
                        renderCalendar(currentYear, currentMonth);
                    });
                });
            } else {
                dayBookings.innerHTML = '<div class="list-group-item">No bookings for this day</div>';
            }
            
            // Add unavailability periods
            if (dayData.unavailable && dayData.unavailable.length > 0) {
                dayData.unavailable.forEach(unavail => {
                    const item = document.createElement('div');
                    item.className = 'list-group-item';
                    const resourceName = getResourceName(unavail.resource_id);
                    
                    item.innerHTML = `
                        <div class="d-flex w-100 justify-content-between">
                            <h6 class="mb-1">${resourceName}</h6>
                            <small>${unavail.is_all_day ? 'All Day' : `${unavail.start_time.substr(0, 5)} - ${unavail.end_time.substr(0, 5)}`}</small>
                        </div>
                        <p class="mb-1">Reason: ${unavail.reason}</p>
                    `;
                    dayUnavailable.appendChild(item);
                });
            } else {
                dayUnavailable.innerHTML = '<div class="list-group-item">No unavailability periods for this day</div>';
            }
        } else {
            dayBookings.innerHTML = '<div class="list-group-item">No data available for this day</div>';
            dayUnavailable.innerHTML = '<div class="list-group-item">No data available for this day</div>';
        }
        
        // Show the modal
        const modalInstance = new bootstrap.Modal(modal);
        modalInstance.show();
    }
    
    function displayUpcomingBookings(bookings) {
        const container = document.getElementById('upcomingBookings');
        if (!container) return;
        
        if (!bookings || bookings.length === 0) {
            container.innerHTML = '<div class="text-center py-4 text-muted"><p>No upcoming bookings</p></div>';
            return;
        }
        
        // Sort by date and time
        bookings.sort((a, b) => {
            const dateA = new Date(a.booking_date + 'T' + a.start_time);
            const dateB = new Date(b.booking_date + 'T' + b.start_time);
            return dateA - dateB;
        });
        
        container.innerHTML = '';
        bookings.slice(0, 5).forEach(booking => {
            const resourceName = getResourceName(booking.resource_id);
            const tourName = getTourName(booking.tour_id);
            const bookingDate = new Date(booking.booking_date);
            const formattedDate = `${bookingDate.getMonth() + 1}/${bookingDate.getDate()}/${bookingDate.getFullYear()}`;
            
            const item = document.createElement('div');
            item.className = 'list-group-item';
            item.innerHTML = `
                <div class="d-flex w-100 justify-content-between">
                    <h6 class="mb-1">${resourceName}</h6>
                    <small>${formattedDate} ${booking.start_time.substr(0, 5)}</small>
                </div>
                <p class="mb-1">Tour: ${tourName}</p>
            `;
            container.appendChild(item);
        });
    }
    
    function displayConflicts(conflicts) {
        const container = document.getElementById('bookingConflicts');
        const countBadge = document.getElementById('conflictCount');
        
        if (!container || !countBadge) return;
        
        countBadge.textContent = conflicts.length;
        
        if (!conflicts || conflicts.length === 0) {
            container.innerHTML = '<div class="text-center py-4 text-muted"><p>No conflicts detected</p></div>';
            return;
        }
        
        container.innerHTML = '';
        conflicts.forEach(conflict => {
            const resourceName = getResourceName(conflict.resource_id);
            
            const item = document.createElement('div');
            item.className = 'list-group-item';
            item.innerHTML = `
                <div class="d-flex w-100 justify-content-between">
                    <h6 class="mb-1">${resourceName}</h6>
                    <span class="badge bg-danger">Conflict</span>
                </div>
                <p class="mb-1">Type: ${conflict.conflict_type}</p>
                <div class="d-flex justify-content-end mt-2">
                    <button class="btn btn-sm btn-outline-primary view-conflict-btn me-2" data-id="${conflict.id}">
                        View Details
                    </button>
                    <button class="btn btn-sm btn-outline-success resolve-conflict-btn" data-id="${conflict.id}">
                        Resolve
                    </button>
                </div>
            `;
            container.appendChild(item);
        });
        
        // Add event listeners
        container.querySelectorAll('.view-conflict-btn').forEach(btn => {
            btn.addEventListener('click', () => viewConflictDetails(btn.dataset.id));
        });
        
        container.querySelectorAll('.resolve-conflict-btn').forEach(btn => {
            btn.addEventListener('click', () => resolveConflict(btn.dataset.id));
        });
    }
    
    // Helper functions for populating select elements
    function populateResourceFilters(resources) {
        const resourceFilter = document.getElementById('resourceFilter');
        const bookingResource = document.getElementById('bookingResource');
        const unavailResource = document.getElementById('unavailResource');
        
        const vehicleOptions = [];
        const guideOptions = [];
        const driverOptions = [];
        const equipmentOptions = [];
        
        resources.forEach(resource => {
            const option = document.createElement('option');
            option.value = resource.id;
            option.textContent = resource.name;
            
            switch (resource.type) {
                case 'vehicle':
                    vehicleOptions.push(option.outerHTML);
                    break;
                case 'guide':
                    guideOptions.push(option.outerHTML);
                    break;
                case 'driver':
                    driverOptions.push(option.outerHTML);
                    break;
                case 'equipment':
                    equipmentOptions.push(option.outerHTML);
                    break;
            }
        });
        
        // Add to resource filter in calendar
        if (resourceFilter) {
            const vehicleGroup = resourceFilter.querySelector('optgroup[label="Vehicles"]');
            const guideGroup = resourceFilter.querySelector('optgroup[label="Guides"]');
            
            if (vehicleGroup) vehicleGroup.innerHTML = vehicleOptions.join('');
            if (guideGroup) guideGroup.innerHTML = guideOptions.join('') + driverOptions.join('');
            
            // Add equipment if needed
            if (equipmentOptions.length > 0) {
                const equipGroup = document.createElement('optgroup');
                equipGroup.label = 'Equipment';
                equipGroup.innerHTML = equipmentOptions.join('');
                resourceFilter.appendChild(equipGroup);
            }
        }
        
        // Add to booking resource select
        if (bookingResource) {
            bookingResource.innerHTML = '<option value="">Select a resource</option>';
            
            // Add optgroups
            if (vehicleOptions.length > 0) {
                const group = document.createElement('optgroup');
                group.label = 'Vehicles';
                group.innerHTML = vehicleOptions.join('');
                bookingResource.appendChild(group);
            }
            
            if (guideOptions.length > 0) {
                const group = document.createElement('optgroup');
                group.label = 'Guides';
                group.innerHTML = guideOptions.join('');
                bookingResource.appendChild(group);
            }
            
            if (driverOptions.length > 0) {
                const group = document.createElement('optgroup');
                group.label = 'Drivers';
                group.innerHTML = driverOptions.join('');
                bookingResource.appendChild(group);
            }
        }
        
        // Add to unavailability resource select
        if (unavailResource) {
            unavailResource.innerHTML = '<option value="">Select a resource</option>';
            
            resources.forEach(resource => {
                const option = document.createElement('option');
                option.value = resource.id;
                option.textContent = resource.name;
                unavailResource.appendChild(option);
            });
        }
    }
    
    function populateVehicleSelect(vehicleTypes) {
        const vehicleSelect = document.getElementById('vehicleType');
        if (!vehicleSelect) return;
        
        vehicleSelect.innerHTML = '<option value="">Select a vehicle type</option>';
        vehicleTypes.forEach(type => {
            const option = document.createElement('option');
            option.value = type.id;
            option.textContent = `${type.name} (${type.pax_min}-${type.pax_max} pax)`;
            vehicleSelect.appendChild(option);
        });
    }
    
    function populateTourSelect(tours) {
        const tourSelect = document.getElementById('bookingTour');
        if (!tourSelect) return;
        
        tourSelect.innerHTML = '<option value="">Select a tour</option>';
        tours.forEach(tour => {
            const option = document.createElement('option');
            option.value = tour.id;
            option.textContent = tour.title;
            tourSelect.appendChild(option);
        });
    }
    
    function populateSegmentSelect(segments) {
        const segmentSelect = document.getElementById('bookingSegment');
        if (!segmentSelect) return;
        
        segmentSelect.innerHTML = '';
        
        if (!segments || segments.length === 0) {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = 'No segments available';
            segmentSelect.appendChild(option);
            return;
        }
        
        segments.forEach(segment => {
            const option = document.createElement('option');
            option.value = segment.id;
            
            // Try to determine the segment type and description
            let description = 'Segment';
            if (segment.segment_type === 'transport') {
                description = 'Transport';
            } else if (segment.segment_type === 'sight') {
                description = 'Sightseeing';
            } else if (segment.segment_type === 'meal') {
                description = 'Meal';
            }
            
            option.textContent = `${description} - Day ${segment.date_offset + 1}`;
            segmentSelect.appendChild(option);
        });
    }
    
    function getTourName(tourId) {
        const tour = tours.find(t => t.id === tourId);
        return tour ? tour.title : 'Unknown Tour';
    }
    
    // Save data functions
    async function saveResource() {
        const resourceName = document.getElementById('resourceName').value;
        const resourceType = document.getElementById('resourceType').value;
        
        if (!resourceName || !resourceType) {
            showToast('Error', 'Name and type are required', 'danger');
            return;
        }
        
        const resourceData = {
            name: resourceName,
            type: resourceType,
            status: 'available',
            description: document.getElementById('resourceNotes').value || undefined,
            hourly_rate: document.getElementById('hourlyRate').value || undefined,
            daily_rate: document.getElementById('dailyRate').value || undefined
        };
        
        // Add type-specific fields
        if (resourceType === 'vehicle') {
            resourceData.vehicle_type_id = document.getElementById('vehicleType').value || undefined;
            resourceData.capacity = document.getElementById('capacity').value || undefined;
            resourceData.license_plate = document.getElementById('licensePlate').value || undefined;
            resourceData.year = document.getElementById('vehicleYear').value || undefined;
            resourceData.model = document.getElementById('vehicleModel').value || undefined;
        } else if (resourceType === 'guide' || resourceType === 'driver') {
            resourceData.languages = document.getElementById('languages').value || undefined;
            resourceData.specializations = document.getElementById('specializations').value || undefined;
        }
        
        try {
            const response = await fetch('/api/schedule/resources/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(resourceData)
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Failed to save resource');
            }
            
            // Close modal and reload resources
            const modal = bootstrap.Modal.getInstance(document.getElementById('resourceModal'));
            modal.hide();
            
            await loadResources();
            showToast('Success', 'Resource added successfully', 'success');
        } catch (error) {
            console.error('Error saving resource:', error);
            showToast('Error', error.message, 'danger');
        }
    }
    
    async function saveBooking() {
        const resourceId = document.getElementById('bookingResource').value;
        const tourId = document.getElementById('bookingTour').value;
        const segmentId = document.getElementById('bookingSegment').value;
        const bookingDate = document.getElementById('bookingDate').value;
        const startTime = document.getElementById('startTime').value;
        const endTime = document.getElementById('endTime').value;
        
        if (!resourceId || !tourId || !segmentId || !bookingDate || !startTime || !endTime) {
            showToast('Error', 'All booking fields are required', 'danger');
            return;
        }
        
        const bookingData = {
            resource_id: parseInt(resourceId),
            segment_id: parseInt(segmentId),
            tour_id: parseInt(tourId),
            booking_date: bookingDate,
            start_time: startTime,
            end_time: endTime,
            status: 'confirmed'
        };
        
        try {
            const response = await fetch('/api/schedule/bookings/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(bookingData)
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Failed to save booking');
            }
            
            // Close modal and refresh calendar
            const modal = bootstrap.Modal.getInstance(document.getElementById('bookingModal'));
            modal.hide();
            
            renderCalendar(currentYear, currentMonth);
            showToast('Success', 'Booking added successfully', 'success');
        } catch (error) {
            console.error('Error saving booking:', error);
            showToast('Error', error.message, 'danger');
        }
    }
    
    async function cancelBooking(bookingId) {
        if (!confirm('Are you sure you want to cancel this booking?')) {
            return;
        }
        
        try {
            const response = await fetch(`/api/schedule/bookings/${bookingId}`, {
                method: 'DELETE'
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Failed to cancel booking');
            }
            
            showToast('Success', 'Booking cancelled successfully', 'success');
        } catch (error) {
            console.error('Error cancelling booking:', error);
            showToast('Error', error.message, 'danger');
        }
    }
    
    async function viewConflictDetails(conflictId) {
        try {
            const response = await fetch(`/api/schedule/conflicts/${conflictId}`);
            if (!response.ok) throw new Error('Failed to load conflict details');
            
            const conflict = await response.json();
            
            // Display conflict details (create a modal for this)
            alert(`Conflict details: ${JSON.stringify(conflict)}`);
        } catch (error) {
            console.error('Error viewing conflict:', error);
            showToast('Error', error.message, 'danger');
        }
    }
    
    async function resolveConflict(conflictId) {
        const resolution = prompt('Enter resolution notes:');
        if (resolution === null) return; // User cancelled
        
        try {
            const response = await fetch(`/api/schedule/conflicts/${conflictId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    resolution_status: 'resolved',
                    resolution_notes: resolution
                })
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Failed to resolve conflict');
            }
            
            await loadConflicts();
            showToast('Success', 'Conflict resolved successfully', 'success');
        } catch (error) {
            console.error('Error resolving conflict:', error);
            showToast('Error', error.message, 'danger');
        }
    }
    
    // Utility functions
    function formatDateForAPI(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }
    
    function showToast(title, message, type = 'primary') {
        // Create toast container if it doesn't exist
        let container = document.getElementById('toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toastContainer';
            container.className = 'toast-container position-fixed top-0 end-0 p-3';
            document.body.appendChild(container);
        }
        
        // Create toast element
        const toastId = 'toast-' + Date.now();
        const toast = document.createElement('div');
        toast.className = `toast align-items-center text-white bg-${type} border-0`;
        toast.setAttribute('role', 'alert');
        toast.setAttribute('aria-live', 'assertive');
        toast.setAttribute('aria-atomic', 'true');
        toast.id = toastId;
        
        // Create toast content
        toast.innerHTML = `
            <div class="d-flex">
                <div class="toast-body">
                    <strong>${title}</strong> ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
        `;
        
        // Add to container
        container.appendChild(toast);
        
        // Initialize and show the toast
        const bsToast = new bootstrap.Toast(toast, {
            animation: true,
            autohide: true,
            delay: 5000
        });
        bsToast.show();
        
        // Remove the toast element when hidden
        toast.addEventListener('hidden.bs.toast', function () {
            toast.remove();
        });
    }
});