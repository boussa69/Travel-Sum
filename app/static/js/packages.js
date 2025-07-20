// app/static/js/packages.js

let currentPackageId = null;
let currentDiscountId = null;
let currentSeasonalId = null;
let packageItemIndex = 0;

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Set default dates
    const today = new Date();
    const nextYear = new Date();
    nextYear.setFullYear(today.getFullYear() + 1);
    
    // Set default travel date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    
    document.getElementById('calculatorTravelDate').value = tomorrow.toISOString().split('T')[0];
    
    // Initialize feather icons
    if (typeof feather !== 'undefined') {
        feather.replace();
    }
});

// Package Management Functions
function addPackageItem() {
    const container = document.getElementById('packageItemsContainer');
    const itemHtml = `
        <div class="card mb-3 package-item" data-index="${packageItemIndex}">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-start mb-3">
                    <h6 class="mb-0">Package Item ${packageItemIndex + 1}</h6>
                    <button type="button" class="btn btn-sm btn-outline-danger" onclick="removePackageItem(${packageItemIndex})">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>
                <div class="row">
                    <div class="col-md-4">
                        <div class="form-floating mb-3">
                            <select class="form-select" name="items[${packageItemIndex}][item_type]" required>
                                <option value="">Select Type</option>
                                <option value="transportation">Transportation</option>
                                <option value="accommodation">Accommodation</option>
                                <option value="meal">Meal</option>
                                <option value="attraction">Attraction</option>
                                <option value="guide">Guide Service</option>
                            </select>
                            <label>Item Type</label>
                        </div>
                    </div>
                    <div class="col-md-8">
                        <div class="form-floating mb-3">
                            <input type="text" class="form-control" name="items[${packageItemIndex}][item_name]" required>
                            <label>Item Name</label>
                        </div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-md-6">
                        <div class="form-floating mb-3">
                            <input type="number" class="form-control" name="items[${packageItemIndex}][cost]" step="0.01" required>
                            <label>Cost (€)</label>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="form-floating mb-3">
                            <input type="number" class="form-control" name="items[${packageItemIndex}][quantity]" value="1" min="1" required>
                            <label>Quantity</label>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="form-check mt-3">
                            <input class="form-check-input" type="checkbox" name="items[${packageItemIndex}][is_optional]">
                            <label class="form-check-label">Optional</label>
                        </div>
                    </div>
                </div>
                <div class="form-floating">
                    <textarea class="form-control" name="items[${packageItemIndex}][item_description]" style="height: 60px"></textarea>
                    <label>Description</label>
                </div>
            </div>
        </div>
    `;
    
    container.insertAdjacentHTML('beforeend', itemHtml);
    packageItemIndex++;
}

function removePackageItem(index) {
    const item = document.querySelector(`[data-index="${index}"]`);
    if (item) {
        item.remove();
    }
}

function editPackage(packageId) {
    currentPackageId = packageId;
    
    // Clear the form
    document.getElementById('packageForm').reset();
    document.getElementById('packageItemsContainer').innerHTML = '';
    packageItemIndex = 0;
    
    if (packageId) {
        // Load package data
        fetch(`/api/v1/packages/${packageId}`)
            .then(response => response.json())
            .then(data => {
                // Populate form fields
                document.getElementById('packageId').value = data.id;
                document.getElementById('packageName').value = data.name;
                document.getElementById('packageDescription').value = data.description || '';
                document.getElementById('packageStatus').value = data.status;
                document.getElementById('packageBasePrice').value = data.base_price;
                document.getElementById('packageMinPassengers').value = data.min_passengers;
                document.getElementById('packageMaxPassengers').value = data.max_passengers || '';
                document.getElementById('packageValidFrom').value = data.valid_from;
                document.getElementById('packageValidTo').value = data.valid_to;
                
                // Add package items
                if (data.package_items) {
                    data.package_items.forEach(item => {
                        addPackageItem();
                        const currentIndex = packageItemIndex - 1;
                        const container = document.querySelector(`[data-index="${currentIndex}"]`);
                        
                        container.querySelector(`[name="items[${currentIndex}][item_type]"]`).value = item.item_type;
                        container.querySelector(`[name="items[${currentIndex}][item_name]"]`).value = item.item_name;
                        container.querySelector(`[name="items[${currentIndex}][cost]"]`).value = item.cost;
                        container.querySelector(`[name="items[${currentIndex}][quantity]"]`).value = item.quantity;
                        container.querySelector(`[name="items[${currentIndex}][is_optional]"]`).checked = item.is_optional;
                        container.querySelector(`[name="items[${currentIndex}][item_description]"]`).value = item.item_description || '';
                    });
                }
                
                document.querySelector('#packageModal .modal-title').textContent = 'Edit Package';
            })
            .catch(error => {
                console.error('Error loading package:', error);
                showToast('Error loading package data', 'error');
            });
    } else {
        document.querySelector('#packageModal .modal-title').textContent = 'Create Package';
        // Add one default item
        addPackageItem();
    }
    
    // Show modal
    const modal = new bootstrap.Modal(document.getElementById('packageModal'));
    modal.show();
}

function savePackage() {
    const form = document.getElementById('packageForm');
    const formData = new FormData(form);
    
    // Collect package data
    const packageData = {
        name: formData.get('name'),
        description: formData.get('description'),
        status: formData.get('status'),
        base_price: parseFloat(formData.get('base_price')),
        min_passengers: parseInt(formData.get('min_passengers')),
        max_passengers: formData.get('max_passengers') ? parseInt(formData.get('max_passengers')) : null,
        valid_from: formData.get('valid_from'),
        valid_to: formData.get('valid_to'),
        items: []
    };
    
    // Collect package items
    const items = document.querySelectorAll('.package-item');
    items.forEach((item, index) => {
        const itemData = {
            item_type: item.querySelector(`[name="items[${item.dataset.index}][item_type]"]`).value,
            item_name: item.querySelector(`[name="items[${item.dataset.index}][item_name]"]`).value,
            item_description: item.querySelector(`[name="items[${item.dataset.index}][item_description]"]`).value,
            cost: parseFloat(item.querySelector(`[name="items[${item.dataset.index}][cost]"]`).value),
            quantity: parseInt(item.querySelector(`[name="items[${item.dataset.index}][quantity]"]`).value),
            is_optional: item.querySelector(`[name="items[${item.dataset.index}][is_optional]"]`).checked
        };
        packageData.items.push(itemData);
    });
    
    const url = currentPackageId ? `/api/v1/packages/${currentPackageId}` : '/api/v1/packages';
    const method = currentPackageId ? 'PUT' : 'POST';
    
    fetch(url, {
        method: method,
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(packageData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast(data.message, 'success');
            bootstrap.Modal.getInstance(document.getElementById('packageModal')).hide();
            location.reload(); // Refresh to show updated data
        } else {
            showToast(data.detail || 'Error saving package', 'error');
        }
    })
    .catch(error => {
        console.error('Error saving package:', error);
        showToast('Error saving package', 'error');
    });
}

function deletePackage(packageId) {
    if (confirm('Are you sure you want to delete this package?')) {
        fetch(`/api/v1/packages/${packageId}`, {
            method: 'DELETE'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast(data.message, 'success');
                location.reload();
            } else {
                showToast(data.detail || 'Error deleting package', 'error');
            }
        })
        .catch(error => {
            console.error('Error deleting package:', error);
            showToast('Error deleting package', 'error');
        });
    }
}

function viewPackage(packageId) {
    fetch(`/api/v1/packages/${packageId}`)
        .then(response => response.json())
        .then(data => {
            // Create a detailed view modal or redirect to a detailed page
            let itemsHtml = '';
            if (data.package_items && data.package_items.length > 0) {
                itemsHtml = data.package_items.map(item => `
                    <li class="list-group-item d-flex justify-content-between align-items-center">
                        <div>
                            <strong>${item.item_name}</strong> (${item.item_type})
                            ${item.item_description ? `<br><small class="text-muted">${item.item_description}</small>` : ''}
                        </div>
                        <div class="text-end">
                            <span class="badge bg-primary">€${item.cost.toFixed(2)}</span>
                            ${item.is_optional ? '<br><small class="text-warning">Optional</small>' : ''}
                        </div>
                    </li>
                `).join('');
            } else {
                itemsHtml = '<li class="list-group-item text-muted">No items added</li>';
            }
            
            const modalContent = `
                <div class="modal fade" id="viewPackageModal" tabindex="-1">
                    <div class="modal-dialog modal-lg">
                        <div class="modal-content">
                            <div class="modal-header">
                                <h5 class="modal-title">${data.name}</h5>
                                <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                            </div>
                            <div class="modal-body">
                                <div class="row mb-3">
                                    <div class="col-md-6">
                                        <strong>Base Price:</strong> €${data.base_price.toFixed(2)}
                                    </div>
                                    <div class="col-md-6">
                                        <strong>Status:</strong> <span class="badge bg-${data.status === 'active' ? 'success' : 'secondary'}">${data.status}</span>
                                    </div>
                                </div>
                                <div class="row mb-3">
                                    <div class="col-md-6">
                                        <strong>Passengers:</strong> ${data.min_passengers}${data.max_passengers ? `-${data.max_passengers}` : '+'}
                                    </div>
                                    <div class="col-md-6">
                                        <strong>Valid:</strong> ${new Date(data.valid_from).toLocaleDateString()} - ${new Date(data.valid_to).toLocaleDateString()}
                                    </div>
                                </div>
                                ${data.description ? `<div class="mb-3"><strong>Description:</strong><br>${data.description}</div>` : ''}
                                <h6>Package Items:</h6>
                                <ul class="list-group">
                                    ${itemsHtml}
                                </ul>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                                <button type="button" class="btn btn-primary" onclick="editPackage(${data.id})" data-bs-dismiss="modal">Edit Package</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            
            // Remove existing modal if it exists
            const existing = document.getElementById('viewPackageModal');
            if (existing) {
                existing.remove();
            }
            
            // Add modal to page and show it
            document.body.insertAdjacentHTML('beforeend', modalContent);
            const modal = new bootstrap.Modal(document.getElementById('viewPackageModal'));
            modal.show();
            
            // Clean up modal when hidden
            document.getElementById('viewPackageModal').addEventListener('hidden.bs.modal', function() {
                this.remove();
            });
        })
        .catch(error => {
            console.error('Error loading package:', error);
            showToast('Error loading package details', 'error');
        });
}

// Discount Management Functions
function editDiscount(discountId) {
    currentDiscountId = discountId;
    
    // Clear the form
    document.getElementById('discountForm').reset();
    
    if (discountId) {
        // Load discount data - implement API call
        document.querySelector('#discountModal .modal-title').textContent = 'Edit Discount';
    } else {
        document.querySelector('#discountModal .modal-title').textContent = 'Create Discount';
    }
    
    // Show modal
    const modal = new bootstrap.Modal(document.getElementById('discountModal'));
    modal.show();
}

function saveDiscount() {
    const form = document.getElementById('discountForm');
    const formData = new FormData(form);
    
    const discountData = {
        name: formData.get('name'),
        description: formData.get('description'),
        discount_type: formData.get('discount_type'),
        value: parseFloat(formData.get('value')),
        valid_from: formData.get('valid_from'),
        valid_to: formData.get('valid_to'),
        applies_to: formData.get('applies_to'),
        min_passengers: formData.get('min_passengers') ? parseInt(formData.get('min_passengers')) : null,
        max_passengers: formData.get('max_passengers') ? parseInt(formData.get('max_passengers')) : null,
        is_active: formData.get('is_active') === 'on'
    };
    
    const url = currentDiscountId ? `/api/v1/discounts/${currentDiscountId}` : '/api/v1/discounts';
    const method = currentDiscountId ? 'PUT' : 'POST';
    
    fetch(url, {
        method: method,
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(discountData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast(data.message, 'success');
            bootstrap.Modal.getInstance(document.getElementById('discountModal')).hide();
            location.reload();
        } else {
            showToast(data.detail || 'Error saving discount', 'error');
        }
    })
    .catch(error => {
        console.error('Error saving discount:', error);
        showToast('Error saving discount', 'error');
    });
}

function deleteDiscount(discountId) {
    if (confirm('Are you sure you want to delete this discount?')) {
        fetch(`/api/v1/discounts/${discountId}`, {
            method: 'DELETE'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast(data.message, 'success');
                location.reload();
            } else {
                showToast(data.detail || 'Error deleting discount', 'error');
            }
        })
        .catch(error => {
            console.error('Error deleting discount:', error);
            showToast('Error deleting discount', 'error');
        });
    }
}

// Seasonal Pricing Functions
function editSeasonalPricing(pricingId) {
    currentSeasonalId = pricingId;
    
    // Clear the form
    document.getElementById('seasonalForm').reset();
    
    if (pricingId) {
        document.querySelector('#seasonalModal .modal-title').textContent = 'Edit Seasonal Pricing';
    } else {
        document.querySelector('#seasonalModal .modal-title').textContent = 'Create Seasonal Pricing';
    }
    
    // Show modal
    const modal = new bootstrap.Modal(document.getElementById('seasonalModal'));
    modal.show();
}

function saveSeasonalPricing() {
    const form = document.getElementById('seasonalForm');
    const formData = new FormData(form);
    
    const pricingData = {
        name: formData.get('name'),
        season_type: formData.get('season_type'),
        start_date: formData.get('start_date'),
        end_date: formData.get('end_date'),
        price_adjustment: parseFloat(formData.get('price_adjustment')) / 100, // Convert percentage to decimal
        applies_to: formData.get('applies_to'),
        is_active: formData.get('is_active') === 'on'
    };
    
    const url = currentSeasonalId ? `/api/v1/seasonal-pricing/${currentSeasonalId}` : '/api/v1/seasonal-pricing';
    const method = currentSeasonalId ? 'PUT' : 'POST';
    
    fetch(url, {
        method: method,
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(pricingData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showToast(data.message, 'success');
            bootstrap.Modal.getInstance(document.getElementById('seasonalModal')).hide();
            location.reload();
        } else {
            showToast(data.detail || 'Error saving seasonal pricing', 'error');
        }
    })
    .catch(error => {
        console.error('Error saving seasonal pricing:', error);
        showToast('Error saving seasonal pricing', 'error');
    });
}

function deleteSeasonalPricing(pricingId) {
    if (confirm('Are you sure you want to delete this seasonal pricing rule?')) {
        fetch(`/api/v1/seasonal-pricing/${pricingId}`, {
            method: 'DELETE'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                showToast(data.message, 'success');
                location.reload();
            } else {
                showToast(data.detail || 'Error deleting seasonal pricing', 'error');
            }
        })
        .catch(error => {
            console.error('Error deleting seasonal pricing:', error);
            showToast('Error deleting seasonal pricing', 'error');
        });
    }
}

// Price Calculator
function calculatePrice() {
    const form = document.getElementById('calculatorForm');
    const formData = new FormData(form);
    
    const calculationData = {
        package_id: parseInt(formData.get('package_id')),
        passengers: parseInt(formData.get('passengers')),
        travel_date: formData.get('travel_date')
    };
    
    if (!calculationData.package_id || !calculationData.passengers || !calculationData.travel_date) {
        showToast('Please fill in all fields', 'warning');
        return;
    }
    
    fetch('/api/v1/calculate-package-price', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(calculationData)
    })
    .then(response => response.json())
    .then(data => {
        const resultsDiv = document.getElementById('calculationResults');
        const contentDiv = document.getElementById('calculationContent');
        
        const breakdown = data.calculation_breakdown;
        
        contentDiv.innerHTML = `
            <div class="row mb-3">
                <div class="col-6"><strong>Package:</strong></div>
                <div class="col-6">${data.package_name}</div>
            </div>
            <div class="row mb-3">
                <div class="col-6">Base Price per Person:</div>
                <div class="col-6">€${breakdown.base_price_per_person.toFixed(2)}</div>
            </div>
            <div class="row mb-3">
                <div class="col-6">Passengers:</div>
                <div class="col-6">${data.passengers}</div>
            </div>
            <div class="row mb-3">
                <div class="col-6">Total Base Price:</div>
                <div class="col-6">€${breakdown.total_base_price.toFixed(2)}</div>
            </div>
            <div class="row mb-3">
                <div class="col-6">Seasonal Adjustment:</div>
                <div class="col-6">${((breakdown.seasonal_multiplier - 1) * 100).toFixed(1)}%</div>
            </div>
            <div class="row mb-3">
                <div class="col-6">Price After Seasonal:</div>
                <div class="col-6">€${breakdown.price_after_seasonal.toFixed(2)}</div>
            </div>
            ${data.applied_discount ? `
            <div class="row mb-3">
                <div class="col-6">Applied Discount:</div>
                <div class="col-6">${data.applied_discount}</div>
            </div>
            <div class="row mb-3">
                <div class="col-6">Discount Amount:</div>
                <div class="col-6 text-success">-€${breakdown.discount_applied.toFixed(2)}</div>
            </div>
            ` : ''}
            <hr>
            <div class="row">
                <div class="col-6"><strong>Final Price:</strong></div>
                <div class="col-6"><strong class="text-primary">€${breakdown.final_price.toFixed(2)}</strong></div>
            </div>
        `;
        
        resultsDiv.style.display = 'block';
    })
    .catch(error => {
        console.error('Error calculating price:', error);
        showToast('Error calculating price', 'error');
    });
}

// Utility Functions
function showToast(message, type = 'info') {
    // Create toast container if it doesn't exist
    let toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toastContainer';
        toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
        toastContainer.style.zIndex = '1070';
        document.body.appendChild(toastContainer);
    }
    
    // Create toast
    const toastId = 'toast_' + Date.now();
    const toastHtml = `
        <div id="${toastId}" class="toast" role="alert">
            <div class="toast-header">
                <i class="bi bi-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'} text-${type === 'error' ? 'danger' : type} me-2"></i>
                <strong class="me-auto">${type.charAt(0).toUpperCase() + type.slice(1)}</strong>
                <button type="button" class="btn-close" data-bs-dismiss="toast"></button>
            </div>
            <div class="toast-body">
                ${message}
            </div>
        </div>
    `;
    
    toastContainer.insertAdjacentHTML('beforeend', toastHtml);
    
    // Show toast
    const toastElement = document.getElementById(toastId);
    const toast = new bootstrap.Toast(toastElement);
    toast.show();
    
    // Remove toast element after it's hidden
    toastElement.addEventListener('hidden.bs.toast', function() {
        this.remove();
    });
}