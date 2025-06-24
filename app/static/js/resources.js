// resources.js - Resource management functionality

document.addEventListener('DOMContentLoaded', async () => {
    // Initialize variables
    let resources = [];
    let vehicleTypes = [];
    
    // Initialize event listeners with null checks
    const resourceTypeEl = document.getElementById('resourceType');
    const saveResourceBtn = document.getElementById('saveResourceBtn');
    
    if (resourceTypeEl) resourceTypeEl.addEventListener('change', handleResourceTypeChange);
    if (saveResourceBtn) saveResourceBtn.addEventListener('click', saveResource);
    
    document.getElementById('saveUnavailabilityBtn')?.addEventListener('click', saveUnavailability);
    document.getElementById('resourceTypeFilter')?.addEventListener('change', filterResources);
    document.getElementById('resourceStatusFilter')?.addEventListener('change', filterResources);
    document.getElementById('resourceSearch')?.addEventListener('input', filterResources);
    document.getElementById('applyResourceFilters')?.addEventListener('click', filterResources);
    document.getElementById('allDayCheck')?.addEventListener('change', function() {
        document.getElementById('timeFields').style.display = this.checked ? 'none' : 'block';
    });
    document.getElementById('reason')?.addEventListener('change', function() {
        document.getElementById('otherReason').style.display = this.value === 'other' ? 'block' : 'none';
    });
    document.getElementById('manageUnavailabilityBtn')?.addEventListener('click', function() {
        const modal = new bootstrap.Modal(document.getElementById('unavailabilityModal'));
        modal.show();
    });
    
    // Load initial data
    await Promise.all([
        loadResources(),
        loadVehicleTypes()
    ]);
    
    // Filter and UI handlers
    function handleResourceTypeChange() {
        const resourceType = this.value;
        const vehicleFields = document.getElementById('vehicleFields');
        const personFields = document.getElementById('personFields');
        const equipmentFields = document.getElementById('equipmentFields');
        
        // Show/hide fields based on resource type
        if (vehicleFields) vehicleFields.style.display = resourceType === 'vehicle' ? 'block' : 'none';
        if (personFields) personFields.style.display = (resourceType === 'guide' || resourceType === 'driver') ? 'block' : 'none';
        if (equipmentFields) equipmentFields.style.display = resourceType === 'equipment' ? 'block' : 'none';
    }
    
    function filterResources() {
        const typeFilterEl = document.getElementById('resourceTypeFilter');
        const statusFilterEl = document.getElementById('resourceStatusFilter');
        const searchEl = document.getElementById('resourceSearch');
        
        const typeFilter = typeFilterEl ? typeFilterEl.value : '';
        const statusFilter = statusFilterEl ? statusFilterEl.value : '';
        const searchTerm = searchEl ? searchEl.value.toLowerCase() : '';
        
        const filteredResources = resources.filter(resource => {
            // Filter by type
            if (typeFilter && resource.type !== typeFilter) {
                return false;
            }
            
            // Filter by status
            if (statusFilter && resource.status !== statusFilter) {
                return false;
            }
            
            // Filter by search term
            if (searchTerm && !resource.name.toLowerCase().includes(searchTerm)) {
                return false;
            }
            
            return true;
        });
        
        displayResources(filteredResources);
    }
    
    // Data loading functions
    async function loadResources() {
        try {
            const response = await fetch('/api/schedule/resources/');
            if (!response.ok) throw new Error('Failed to load resources');
            
            resources = await response.json();
            displayResources(resources);
            populateResourceSelect(resources);
        } catch (error) {
            console.error('Error loading resources:', error);
            // Show a user-friendly message without throwing an error
            const grid = document.getElementById('resourcesGrid');
            if (grid) {
                grid.innerHTML = '<div class="col-12"><div class="alert alert-info">No resources found. Use the "Add Resource" button to create your first resource.</div></div>';
            }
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
    
    // Display functions
    function displayResources(resourcesList) {
        const grid = document.getElementById('resourcesGrid');
        
        if (!grid) {
            console.warn('Resources grid element not found');
            return;
        }
        
        // Clear the grid first
        grid.innerHTML = '';
        
        if (!resourcesList || resourcesList.length === 0) {
            grid.innerHTML = '<div class="col-12 text-center py-5"><p>No resources found. Add your first resource using the button above.</p></div>';
            return;
        }
        
        resourcesList.forEach(resource => {
            // Create resource card
            const card = createResourceCard(resource);
            grid.appendChild(card);
        });
    }
    
    function createResourceCard(resource) {
        const col = document.createElement('div');
        col.className = 'col-md-4 col-lg-3 mb-4';
        
        const card = document.createElement('div');
        card.className = 'card resource-card h-100 position-relative';
        
        // Determine icon based on resource type
        let iconHtml = '';
        let iconClass = '';
        
        switch (resource.type) {
            case 'vehicle':
                iconHtml = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-truck"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>';
                iconClass = 'resource-vehicle';
                break;
            case 'guide':
                iconHtml = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-user"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>';
                iconClass = 'resource-guide';
                break;
            case 'driver':
                iconHtml = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-user"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>';
                iconClass = 'resource-driver';
                break;
            default:
                iconHtml = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-box"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>';
                iconClass = 'resource-equipment';
        }
        
        // Determine status badge class
        let statusBadgeClass = '';
        switch (resource.status) {
            case 'available':
                statusBadgeClass = 'bg-success';
                break;
            case 'booked':
                statusBadgeClass = 'bg-primary';
                break;
            case 'maintenance':
                statusBadgeClass = 'bg-warning';
                break;
            case 'unavailable':
                statusBadgeClass = 'bg-danger';
                break;
            default:
                statusBadgeClass = 'bg-secondary';
        }
        
        // Build card body content
        let details = '';
        if (resource.type === 'vehicle') {
            details = `
                <p class="text-muted mb-0">${resource.vehicle_type_id ? getVehicleTypeName(resource.vehicle_type_id) : 'Vehicle'}</p>
                <p class="mb-3">License: ${resource.license_plate || 'N/A'}</p>
                <div class="d-flex justify-content-between">
                    <span>Capacity: ${resource.capacity || 'N/A'}</span>
                    <span>Daily: ${resource.daily_rate ? '$' + resource.daily_rate : 'N/A'}</span>
                </div>
            `;
        } else if (resource.type === 'guide' || resource.type === 'driver') {
            details = `
                <p class="text-muted mb-0">${resource.type === 'guide' ? 'Tour Guide' : 'Driver'}</p>
                <p class="mb-3">Languages: ${resource.languages || 'N/A'}</p>
                <div class="d-flex justify-content-between">
                    <span>Specialties: ${resource.specializations ? resource.specializations.split(',')[0] : 'N/A'}</span>
                    <span>Hourly: ${resource.hourly_rate ? '$' + resource.hourly_rate : 'N/A'}</span>
                </div>
            `;
        } else {
            details = `
                <p class="text-muted mb-0">Equipment</p>
                <p class="mb-3">${resource.description || ''}</p>
                <div class="d-flex justify-content-between">
                    <span>&nbsp;</span>
                    <span>Daily: ${resource.daily_rate ? '$' + resource.daily_rate : 'N/A'}</span>
                </div>
            `;
        }
        
        // Add card content
        card.innerHTML = `
            <div class="card-body text-center py-4">
                <div class="resource-icon ${iconClass} mx-auto">
                    ${iconHtml}
                </div>
                <span class="badge ${statusBadgeClass}">${resource.status.charAt(0).toUpperCase() + resource.status.slice(1)}</span>
                <h5>${resource.name}</h5>
                ${details}
            </div>
            <div class="card-footer d-flex justify-content-between">
                <button class="btn btn-sm btn-outline-primary view-resource-btn" data-id="${resource.id}">View Details</button>
                <button class="btn btn-sm btn-outline-secondary book-resource-btn" data-id="${resource.id}" ${resource.status !== 'available' ? 'disabled' : ''}>Book</button>
            </div>
        `;
        
        // Add event listeners
        const viewBtn = card.querySelector('.view-resource-btn');
        const bookBtn = card.querySelector('.book-resource-btn');
        
        viewBtn.addEventListener('click', () => viewResourceDetails(resource.id));
        bookBtn.addEventListener('click', () => bookResource(resource.id));
        
        col.appendChild(card);
        return col;
    }
    
    // Helper functions
    function getVehicleTypeName(vehicleTypeId) {
        const vehicleType = vehicleTypes.find(t => t.id === vehicleTypeId);
        return vehicleType ? vehicleType.name : 'Unknown';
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
    
    function populateResourceSelect(resources) {
        const unavailResource = document.getElementById('unavailResource');
        if (!unavailResource) return;
        
        unavailResource.innerHTML = '<option value="">Select a resource</option>';
        resources.forEach(resource => {
            const option = document.createElement('option');
            option.value = resource.id;
            option.textContent = resource.name;
            unavailResource.appendChild(option);
        });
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
            
            // Clear form
            document.getElementById('resourceForm').reset();
            
            // Reload resources
            await loadResources();
            showToast('Success', 'Resource added successfully', 'success');
        } catch (error) {
            console.error('Error saving resource:', error);
            showToast('Error', error.message, 'danger');
        }
    }
    
    async function saveUnavailability() {
        const resourceId = document.getElementById('unavailResource').value;
        const startDate = document.getElementById('startDate').value;
        const endDate = document.getElementById('endDate').value;
        const isAllDay = document.getElementById('allDayCheck').checked;
        let reason = document.getElementById('reason').value;
        
        if (!resourceId || !startDate || !endDate) {
            showToast('Error', 'Resource, start date, and end date are required', 'danger');
            return;
        }
        
        if (reason === 'other') {
            reason = document.getElementById('reasonText').value;
            if (!reason) {
                showToast('Error', 'Please specify a reason', 'danger');
                return;
            }
        }
        
        const unavailabilityData = {
            resource_id: parseInt(resourceId),
            start_date: startDate,
            end_date: endDate,
            reason: reason
        };
        
        // Add time if not all day
        if (!isAllDay) {
            unavailabilityData.start_time = document.getElementById('startTime').value;
            unavailabilityData.end_time = document.getElementById('endTime').value;
            
            if (!unavailabilityData.start_time || !unavailabilityData.end_time) {
                showToast('Error', 'Start time and end time are required', 'danger');
                return;
            }
        }
        
        try {
            const response = await fetch('/api/schedule/unavailability/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(unavailabilityData)
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || 'Failed to save unavailability period');
            }
            
            // Close modal and refresh resources
            const modal = bootstrap.Modal.getInstance(document.getElementById('unavailabilityModal'));
            modal.hide();
            
            // Clear form
            document.getElementById('unavailabilityForm').reset();
            
            // Update resource list to show updated statuses
            await loadResources();
            showToast('Success', 'Unavailability period added successfully', 'success');
        } catch (error) {
            console.error('Error saving unavailability:', error);
            showToast('Error', error.message, 'danger');
        }
    }
    
    // Action functions
    function viewResourceDetails(resourceId) {
        const resource = resources.find(r => r.id === resourceId);
        if (!resource) {
            showToast('Error', 'Resource not found', 'danger');
            return;
        }
        
        // For now, just show an alert with the details
        alert(`Resource Details:\n${JSON.stringify(resource, null, 2)}`);
        
        // In a real implementation, you'd open a modal with the details
    }
    
    function bookResource(resourceId) {
        // Redirect to the calendar page with the resource pre-selected
        window.location.href = `/calendar?resource=${resourceId}`;
    }
    
    // Utility functions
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