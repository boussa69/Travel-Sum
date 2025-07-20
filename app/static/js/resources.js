// app/static/js/resources.js
document.addEventListener('DOMContentLoaded', function() {
    console.log('Resources management initialized');
    
    // Initialize the resources page
    initializeResourcesPage();
    
    // Load initial resources
    loadResources();
    
    // Set up event listeners
    setupEventListeners();
});

function initializeResourcesPage() {
    // Initialize any required components
    console.log('Initializing resources page...');
}

function setupEventListeners() {
    // Resource type filter - show/hide specific fields
    const resourceTypeSelect = document.getElementById('resourceType');
    if (resourceTypeSelect) {
        resourceTypeSelect.addEventListener('change', function() {
            toggleResourceFields(this.value);
        });
    }
    
    // Save resource button
    const saveResourceBtn = document.getElementById('saveResourceBtn');
    if (saveResourceBtn) {
        saveResourceBtn.addEventListener('click', saveResource);
    }
    
    // Filter form
    const applyFiltersBtn = document.getElementById('applyResourceFilters');
    if (applyFiltersBtn) {
        applyFiltersBtn.addEventListener('click', applyResourceFilters);
    }
    
    // Search input with debounce
    const searchInput = document.getElementById('resourceSearch');
    if (searchInput) {
        let searchTimeout;
        searchInput.addEventListener('input', function() {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                applyResourceFilters();
            }, 300);
        });
    }
}

function toggleResourceFields(resourceType) {
    // Hide all specific fields first
    const vehicleFields = document.getElementById('vehicleFields');
    const personFields = document.getElementById('personFields');
    const equipmentFields = document.getElementById('equipmentFields');
    
    if (vehicleFields) vehicleFields.style.display = 'none';
    if (personFields) personFields.style.display = 'none';
    if (equipmentFields) equipmentFields.style.display = 'none';
    
    // Show relevant fields based on resource type
    switch(resourceType) {
        case 'vehicle':
            if (vehicleFields) vehicleFields.style.display = 'block';
            break;
        case 'guide':
        case 'driver':
            if (personFields) personFields.style.display = 'block';
            break;
        case 'equipment':
            if (equipmentFields) equipmentFields.style.display = 'block';
            break;
    }
}

async function loadResources(filters = {}) {
    try {
        const queryParams = new URLSearchParams();
        
        if (filters.resource_type) queryParams.append('resource_type', filters.resource_type);
        if (filters.status) queryParams.append('status', filters.status);
        if (filters.search) queryParams.append('search', filters.search);
        
        const response = await fetch(`/resources/api/v1/list?${queryParams}`);
        if (!response.ok) throw new Error('Failed to load resources');
        
        const data = await response.json();
        displayResources(data.resources);
        
    } catch (error) {
        console.error('Error loading resources:', error);
        showToast('Error loading resources', 'error');
    }
}

function displayResources(resources) {
    const resourcesGrid = document.getElementById('resourcesGrid');
    if (!resourcesGrid) return;
    
    if (resources.length === 0) {
        resourcesGrid.innerHTML = `
            <div class="col-12">
                <div class="card shadow-sm">
                    <div class="card-body text-center py-5">
                        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="text-muted mb-3">
                            <path d="M9 12l2 2 4-4"></path>
                            <path d="M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z"></path>
                        </svg>
                        <h5 class="text-muted">No resources found</h5>
                        <p class="text-muted">Add your first resource to get started</p>
                    </div>
                </div>
            </div>
        `;
        return;
    }
    
    resourcesGrid.innerHTML = resources.map(resource => createResourceCard(resource)).join('');
    
    // Add event listeners to resource cards
    resources.forEach(resource => {
        const card = document.getElementById(`resource-${resource.id}`);
        if (card) {
            card.addEventListener('click', () => viewResourceDetails(resource.id));
        }
        
        // Add edit button listener
        const editBtn = document.getElementById(`edit-${resource.id}`);
        if (editBtn) {
            editBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                editResource(resource.id);
            });
        }
        
        // Add delete button listener
        const deleteBtn = document.getElementById(`delete-${resource.id}`);
        if (deleteBtn) {
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteResource(resource.id);
            });
        }
    });
}

function createResourceCard(resource) {
    const statusIcon = getStatusIcon(resource.status);
    const typeIcon = getTypeIcon(resource.type);
    
    return `
        <div class="col-lg-4 col-md-6 resource-item" data-type="${resource.type}" data-status="${resource.status}">
            <div class="card resource-card shadow-sm h-100 resource-${resource.type}" id="resource-${resource.id}">
                <div class="card-body position-relative">
                    <span class="badge bg-dark resource-badge">${resource.type.charAt(0).toUpperCase() + resource.type.slice(1)}</span>
                    <h5 class="card-title">${resource.name}</h5>
                    <p class="card-text mb-1">
                        <span class="status-${resource.status}">
                            ${statusIcon}
                            ${resource.status.charAt(0).toUpperCase() + resource.status.slice(1)}
                        </span>
                    </p>
                    ${resource.description ? `<p class="card-text text-muted small mb-2">${resource.description}</p>` : ''}
                    
                    <!-- Type-specific details -->
                    ${resource.type === 'vehicle' ? `
                        <div class="small text-muted mb-2">
                            ${resource.license_plate ? `<div>License: ${resource.license_plate}</div>` : ''}
                            ${resource.capacity ? `<div>Capacity: ${resource.capacity} passengers</div>` : ''}
                            ${resource.model && resource.year ? `<div>${resource.year} ${resource.model}</div>` : ''}
                        </div>
                    ` : ''}
                    
                    ${resource.type === 'guide' || resource.type === 'driver' ? `
                        <div class="small text-muted mb-2">
                            ${resource.languages ? `<div>Languages: ${resource.languages}</div>` : ''}
                            ${resource.specializations ? `<div>Specializations: ${resource.specializations}</div>` : ''}
                        </div>
                    ` : ''}
                    
                    <!-- Pricing info -->
                    ${resource.daily_rate || resource.hourly_rate ? `
                        <div class="small text-muted mb-2">
                            ${resource.daily_rate ? `<div>Daily rate: €${resource.daily_rate}</div>` : ''}
                            ${resource.hourly_rate ? `<div>Hourly rate: €${resource.hourly_rate}</div>` : ''}
                        </div>
                    ` : ''}
                    
                    <!-- Action buttons -->
                    <div class="mt-3 d-flex gap-2">
                        <button class="btn btn-sm btn-outline-primary" id="edit-${resource.id}">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                            Edit
                        </button>
                        <button class="btn btn-sm btn-outline-danger" id="delete-${resource.id}">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            </svg>
                            Delete
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function getStatusIcon(status) {
    const icons = {
        'available': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="me-1"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>',
        'booked': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="me-1"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>',
        'maintenance': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="me-1"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>',
        'unavailable': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="me-1"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>'
    };
    return icons[status] || icons['unavailable'];
}

function getTypeIcon(type) {
    const icons = {
        'vehicle': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>',
        'guide': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>',
        'driver': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>',
        'equipment': '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>'
    };
    return icons[type] || icons['equipment'];
}

async function saveResource() {
    const form = document.getElementById('addResourceForm');
    const formData = new FormData(form);
    
    // Collect form data
    const resourceData = {
        name: document.getElementById('resourceName').value,
        type: document.getElementById('resourceType').value,
        status: document.getElementById('resourceStatusSelect').value,
        description: document.getElementById('resourceIdentifier').value, // Using identifier as description
        notes: document.getElementById('resourceNotes').value
    };
    
    // Add type-specific fields
    const resourceType = resourceData.type;
    
    if (resourceType === 'vehicle') {
        resourceData.capacity = document.getElementById('vehicleCapacity').value;
        resourceData.vehicle_type = document.getElementById('vehicleType').value;
        resourceData.model = resourceData.vehicle_type; // Use vehicle type as model for now
    } else if (resourceType === 'guide' || resourceType === 'driver') {
        resourceData.languages = document.getElementById('languages').value;
        resourceData.specializations = resourceData.languages; // Use languages as specializations for now
    } else if (resourceType === 'equipment') {
        resourceData.capacity = document.getElementById('equipmentQuantity').value;
    }
    
    try {
        const response = await fetch('/resources/api/v1/create', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(resourceData)
        });
        
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast('Resource created successfully', 'success');
            
            // Close modal
            const modal = bootstrap.Modal.getInstance(document.getElementById('addResourceModal'));
            if (modal) modal.hide();
            
            // Reset form
            form.reset();
            
            // Reload resources
            loadResources();
        } else {
            showToast(result.detail || 'Error creating resource', 'error');
        }
        
    } catch (error) {
        console.error('Error saving resource:', error);
        showToast('Error saving resource', 'error');
    }
}

async function editResource(resourceId) {
    try {
        const response = await fetch(`/resources/api/v1/${resourceId}`);
        if (!response.ok) throw new Error('Failed to load resource');
        
        const resource = await response.json();
        
        // Populate form with resource data
        document.getElementById('resourceName').value = resource.name || '';
        document.getElementById('resourceType').value = resource.type || '';
        document.getElementById('resourceStatusSelect').value = resource.status || 'available';
        document.getElementById('resourceIdentifier').value = resource.description || '';
        document.getElementById('resourceNotes').value = resource.notes || '';
        
        // Handle type-specific fields
        toggleResourceFields(resource.type);
        
        if (resource.type === 'vehicle') {
            document.getElementById('vehicleCapacity').value = resource.capacity || '';
            if (resource.model) {
                document.getElementById('vehicleType').value = resource.model;
            }
        } else if (resource.type === 'guide' || resource.type === 'driver') {
            document.getElementById('languages').value = resource.languages || '';
        } else if (resource.type === 'equipment') {
            document.getElementById('equipmentQuantity').value = resource.capacity || '';
        }
        
        // Change the save button to update mode
        const saveBtn = document.getElementById('saveResourceBtn');
        saveBtn.textContent = 'Update Resource';
        saveBtn.onclick = () => updateResource(resourceId);
        
        // Show modal
        const modal = new bootstrap.Modal(document.getElementById('addResourceModal'));
        modal.show();
        
    } catch (error) {
        console.error('Error loading resource for edit:', error);
        showToast('Error loading resource', 'error');
    }
}

async function updateResource(resourceId) {
    const resourceData = {
        name: document.getElementById('resourceName').value,
        type: document.getElementById('resourceType').value,
        status: document.getElementById('resourceStatusSelect').value,
        description: document.getElementById('resourceIdentifier').value,
        notes: document.getElementById('resourceNotes').value
    };
    
    // Add type-specific fields
    const resourceType = resourceData.type;
    
    if (resourceType === 'vehicle') {
        resourceData.capacity = document.getElementById('vehicleCapacity').value;
        resourceData.model = document.getElementById('vehicleType').value;
    } else if (resourceType === 'guide' || resourceType === 'driver') {
        resourceData.languages = document.getElementById('languages').value;
        resourceData.specializations = resourceData.languages;
    } else if (resourceType === 'equipment') {
        resourceData.capacity = document.getElementById('equipmentQuantity').value;
    }
    
    try {
        const response = await fetch(`/resources/api/v1/${resourceId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(resourceData)
        });
        
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast('Resource updated successfully', 'success');
            
            // Close modal
            const modal = bootstrap.Modal.getInstance(document.getElementById('addResourceModal'));
            if (modal) modal.hide();
            
            // Reset form and button
            const form = document.getElementById('addResourceForm');
            form.reset();
            
            const saveBtn = document.getElementById('saveResourceBtn');
            saveBtn.textContent = 'Save Resource';
            saveBtn.onclick = saveResource;
            
            // Reload resources
            loadResources();
        } else {
            showToast(result.detail || 'Error updating resource', 'error');
        }
        
    } catch (error) {
        console.error('Error updating resource:', error);
        showToast('Error updating resource', 'error');
    }
}

async function deleteResource(resourceId) {
    if (!confirm('Are you sure you want to delete this resource?')) {
        return;
    }
    
    try {
        const response = await fetch(`/resources/api/v1/${resourceId}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (response.ok && result.success) {
            showToast(result.message, 'success');
            loadResources();
        } else {
            showToast(result.detail || 'Error deleting resource', 'error');
        }
        
    } catch (error) {
        console.error('Error deleting resource:', error);
        showToast('Error deleting resource', 'error');
    }
}

function applyResourceFilters() {
    const filters = {
        resource_type: document.getElementById('resourceTypeFilter').value,
        status: document.getElementById('resourceStatusFilter').value,
        search: document.getElementById('resourceSearch').value
    };
    
    loadResources(filters);
}

function viewResourceDetails(resourceId) {
    // For now, just show an alert - can be expanded later
    console.log('View resource details for ID:', resourceId);
    // Could open a detailed modal or navigate to a details page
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