// API URL prefix helper
const API_BASE = '/api';

// Helper function to construct API URLs
function apiUrl(path) {
    return `${API_BASE}${path}`;
}

document.addEventListener('DOMContentLoaded', function() {
    // Initialize date fields with current date
    const today = new Date();
    const nextMonth = new Date(today);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    
    const startDateEl = document.getElementById('startDate');
    const endDateEl = document.getElementById('endDate');
    const calcTravelDateEl = document.getElementById('calcTravelDate');
    
    if (startDateEl) startDateEl.valueAsDate = today;
    if (endDateEl) endDateEl.valueAsDate = nextMonth;
    if (calcTravelDateEl) calcTravelDateEl.valueAsDate = today;
    
    // Load all data
    loadSeasons();
    loadSeasonalAdjustments();
    loadGroupDiscounts();
    loadPackageDeals();
    
    // Set up the forms
    setupSeasonForm();
    setupAdjustmentForm();
    setupDiscountForm();
    setupPackageForm();
    setupPackageItemForm();
    setupCalculatorForm();
    
    // Set up package select change
    document.getElementById('packageSelect').addEventListener('change', function() {
        const packageId = this.value;
        if (packageId) {
            loadPackageItems(packageId);
        } else {
            document.getElementById('packageItemTable').querySelector('tbody').innerHTML = '';
        }
    });
    
    // Set up item type change
    document.getElementById('itemType').addEventListener('change', function() {
        loadSpecificItems(this.value);
    });
});

// ---- Seasons Functions ----
function loadSeasons() {
    fetch('/api/seasons/')
        .then(response => response.json())
        .then(data => {
            const tbody = document.getElementById('seasonTable').querySelector('tbody');
            tbody.innerHTML = '';
            
            // Also populate season dropdowns
            const seasonIdSelect = document.getElementById('seasonId');
            seasonIdSelect.innerHTML = '';
            
            const packageSelect = document.getElementById('packageSelect');
            const itemPackageId = document.getElementById('itemPackageId');
            
            if (data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" class="text-center">No seasons defined yet</td></tr>';
                seasonIdSelect.innerHTML = '<option value="">No seasons available</option>';
            } else {
                data.forEach(season => {
                    const row = document.createElement('tr');
                    
                    const startDate = new Date(season.start_date).toLocaleDateString();
                    const endDate = new Date(season.end_date).toLocaleDateString();
                    
                    row.innerHTML = `
                        <td>${season.name}</td>
                        <td><span class="badge ${getSeasonTypeBadgeClass(season.season_type)}">${formatSeasonType(season.season_type)}</span></td>
                        <td>${startDate} to ${endDate}</td>
                        <td>
                            <button class="btn btn-sm btn-danger" onclick="deleteSeason(${season.id})">Delete</button>
                        </td>
                    `;
                    tbody.appendChild(row);
                    
                    // Add to season dropdown
                    const option = document.createElement('option');
                    option.value = season.id;
                    option.textContent = season.name;
                    seasonIdSelect.appendChild(option.cloneNode(true));
                });
            }
        })
        .catch(error => {
            console.error('Error loading seasons:', error);
            alert('Error loading seasons. See console for details.');
        });
}

function setupSeasonForm() {
    document.getElementById('seasonForm').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const name = document.getElementById('seasonName').value;
        const seasonType = document.getElementById('seasonType').value;
        const startDate = document.getElementById('startDate').value;
        const endDate = document.getElementById('endDate').value;
        const description = document.getElementById('description').value;
        
        fetch('/api/seasons/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                'name': name,
                'season_type': seasonType,
                'start_date': startDate,
                'end_date': endDate,
                'description': description
            })
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to create season');
            }
            return response.json();
        })
        .then(data => {
            this.reset();
            // Reset the date fields
            const today = new Date();
            const nextMonth = new Date(today);
            nextMonth.setMonth(nextMonth.getMonth() + 1);
            document.getElementById('startDate').valueAsDate = today;
            document.getElementById('endDate').valueAsDate = nextMonth;
            // Reload seasons
            loadSeasons();
            alert('Season added successfully!');
        })
        .catch(error => {
            console.error('Error creating season:', error);
            alert('Error creating season. See console for details.');
        });
    });
}

function deleteSeason(seasonId) {
    if (confirm('Are you sure you want to delete this season?')) {
        fetch(apiUrl(`/seasons/${seasonId}`), {
            method: 'DELETE'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to delete season');
            }
            return response.json();
        })
        .then(data => {
            loadSeasons();
            loadSeasonalAdjustments();
            alert('Season deleted successfully!');
        })
        .catch(error => {
            console.error('Error deleting season:', error);
            alert('Error deleting season. See console for details.');
        });
    }
}

// ---- Seasonal Adjustments Functions ----
function loadSeasonalAdjustments() {
    fetch(apiUrl('/season-adjustments/'))
        .then(response => response.json())
        .then(data => {
            const tbody = document.getElementById('adjustmentTable').querySelector('tbody');
            tbody.innerHTML = '';
            
            if (data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" class="text-center">No price adjustments defined yet</td></tr>';
            } else {
                // We need to load seasons to get names
                fetch(apiUrl('/seasons/'))
                    .then(response => response.json())
                    .then(seasons => {
                        const seasonMap = {};
                        seasons.forEach(season => {
                            seasonMap[season.id] = season.name;
                        });
                        
                        data.forEach(adjustment => {
                            const row = document.createElement('tr');
                            const seasonName = seasonMap[adjustment.season_id] || 'Unknown Season';
                            
                            row.innerHTML = `
                                <td>${seasonName}</td>
                                <td>${formatItemType(adjustment.applies_to)}</td>
                                <td>${formatAdjustmentPercentage(adjustment.adjustment_percentage)}</td>
                                <td>
                                    <button class="btn btn-sm btn-danger" onclick="deleteAdjustment(${adjustment.id})">Delete</button>
                                </td>
                            `;
                            tbody.appendChild(row);
                        });
                    });
            }
        })
        .catch(error => {
            console.error('Error loading adjustments:', error);
            alert('Error loading adjustments. See console for details.');
        });
}

function setupAdjustmentForm() {
    document.getElementById('adjustmentForm').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const seasonId = document.getElementById('seasonId').value;
        const appliesTo = document.getElementById('appliesTo').value;
        const adjustmentPercentage = document.getElementById('adjustmentPercentage').value;
        
        if (!seasonId) {
            alert('Please select a season');
            return;
        }
        
        fetch(apiUrl('/season-adjustments/'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                'season_id': seasonId,
                'applies_to': appliesTo,
                'adjustment_percentage': adjustmentPercentage
            })
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to create adjustment');
            }
            return response.json();
        })
        .then(data => {
            this.reset();
            document.getElementById('adjustmentPercentage').value = '1.0';
            loadSeasonalAdjustments();
            alert('Price adjustment added successfully!');
        })
        .catch(error => {
            console.error('Error creating adjustment:', error);
            alert('Error creating adjustment. See console for details.');
        });
    });
}

function deleteAdjustment(adjustmentId) {
    if (confirm('Are you sure you want to delete this price adjustment?')) {
        fetch(apiUrl(`/season-adjustments/${adjustmentId}`), {
            method: 'DELETE'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to delete adjustment');
            }
            return response.json();
        })
        .then(data => {
            loadSeasonalAdjustments();
            alert('Price adjustment deleted successfully!');
        })
        .catch(error => {
            console.error('Error deleting adjustment:', error);
            alert('Error deleting adjustment. See console for details.');
        });
    }
}

// ---- Group Discounts Functions ----
function loadGroupDiscounts() {
    fetch(apiUrl('/group-discounts/'))
        .then(response => response.json())
        .then(data => {
            const tbody = document.getElementById('discountTable').querySelector('tbody');
            tbody.innerHTML = '';
            
            if (data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" class="text-center">No group discounts defined yet</td></tr>';
            } else {
                data.forEach(discount => {
                    const row = document.createElement('tr');
                    
                    const groupSize = discount.max_pax ? 
                        `${discount.min_pax} to ${discount.max_pax}` : 
                        `${discount.min_pax}+`;
                    
                    row.innerHTML = `
                        <td>${discount.discount_name}</td>
                        <td>${groupSize}</td>
                        <td>${(discount.discount_percentage * 100).toFixed(1)}%</td>
                        <td>${formatItemType(discount.applies_to)}</td>
                        <td>
                            <button class="btn btn-sm btn-danger" onclick="deleteDiscount(${discount.id})">Delete</button>
                        </td>
                    `;
                    tbody.appendChild(row);
                });
            }
        })
        .catch(error => {
            console.error('Error loading discounts:', error);
            alert('Error loading discounts. See console for details.');
        });
}

function setupDiscountForm() {
    document.getElementById('discountForm').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const discountName = document.getElementById('discountName').value;
        const minPax = document.getElementById('minPax').value;
        const maxPaxElement = document.getElementById('maxPax');
        const maxPax = maxPaxElement.value ? maxPaxElement.value : null;
        const discountPercentage = document.getElementById('discountPercentage').value / 100; // Convert to decimal
        const appliesTo = document.getElementById('discountAppliesTo').value;
        
        fetch(apiUrl('/group-discounts/'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                'discount_name': discountName,
                'min_pax': minPax,
                'max_pax': maxPax,
                'discount_percentage': discountPercentage,
                'applies_to': appliesTo
            })
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to create discount');
            }
            return response.json();
        })
        .then(data => {
            this.reset();
            document.getElementById('minPax').value = '10';
            document.getElementById('discountPercentage').value = '5';
            loadGroupDiscounts();
            alert('Group discount added successfully!');
        })
        .catch(error => {
            console.error('Error creating discount:', error);
            alert('Error creating discount. See console for details.');
        });
    });
}

function deleteDiscount(discountId) {
    if (confirm('Are you sure you want to delete this group discount?')) {
        fetch(apiUrl(`/group-discounts/${discountId}`), {
            method: 'DELETE'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to delete discount');
            }
            return response.json();
        })
        .then(data => {
            loadGroupDiscounts();
            alert('Group discount deleted successfully!');
        })
        .catch(error => {
            console.error('Error deleting discount:', error);
            alert('Error deleting discount. See console for details.');
        });
    }
}

// ---- Package Deals Functions ----
function loadPackageDeals() {
    fetch(apiUrl('/package-deals/'))
        .then(response => response.json())
        .then(data => {
            const tbody = document.getElementById('packageTable').querySelector('tbody');
            tbody.innerHTML = '';
            
            // Also populate package selection dropdowns
            const packageSelect = document.getElementById('packageSelect');
            const itemPackageId = document.getElementById('itemPackageId');
            
            packageSelect.innerHTML = '<option value="">-- Select Package to View Items --</option>';
            itemPackageId.innerHTML = '';
            
            if (data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" class="text-center">No package deals defined yet</td></tr>';
                itemPackageId.innerHTML = '<option value="">No packages available</option>';
            } else {
                data.forEach(deal => {
                    const row = document.createElement('tr');
                    
                    row.innerHTML = `
                        <td>${deal.name}</td>
                        <td>${(deal.discount_percentage * 100).toFixed(1)}%</td>
                        <td>${deal.min_items}</td>
                        <td>
                            <button class="btn btn-sm ${deal.active ? 'btn-success' : 'btn-secondary'}" 
                                onclick="togglePackageActive(${deal.id}, ${deal.active})">
                                ${deal.active ? 'Active' : 'Inactive'}
                            </button>
                            <button class="btn btn-sm btn-danger" onclick="deletePackage(${deal.id})">Delete</button>
                        </td>
                    `;
                    tbody.appendChild(row);
                    
                    // Add to dropdowns
                    const option = document.createElement('option');
                    option.value = deal.id;
                    option.textContent = deal.name;
                    packageSelect.appendChild(option.cloneNode(true));
                    itemPackageId.appendChild(option.cloneNode(true));
                });
            }
        })
        .catch(error => {
            console.error('Error loading packages:', error);
            alert('Error loading packages. See console for details.');
        });
}

function loadPackageItems(packageId) {
    fetch(apiUrl(`/package-items/?package_id=${packageId}`))
        .then(response => response.json())
        .then(data => {
            const tbody = document.getElementById('packageItemTable').querySelector('tbody');
            tbody.innerHTML = '';
            
            if (data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" class="text-center">No items in this package yet</td></tr>';
            } else {
                data.forEach(item => {
                    const row = document.createElement('tr');
                    
                    row.innerHTML = `
                        <td>${formatItemType(item.item_type)}</td>
                        <td>${item.item_id ? item.item_id : 'Any'}</td>
                        <td>${item.required ? '<span class="badge bg-primary">Required</span>' : 'Optional'}</td>
                        <td>
                            <button class="btn btn-sm btn-danger" onclick="deletePackageItem(${item.id})">Remove</button>
                        </td>
                    `;
                    tbody.appendChild(row);
                });
            }
        })
        .catch(error => {
            console.error('Error loading package items:', error);
            alert('Error loading package items. See console for details.');
        });
}

function setupPackageForm() {
    document.getElementById('packageForm').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const name = document.getElementById('packageName').value;
        const description = document.getElementById('packageDescription').value;
        const discountPercentage = document.getElementById('packageDiscount').value / 100; // Convert to decimal
        const minItems = document.getElementById('minItems').value;
        const active = document.getElementById('packageActive').checked;
        
        fetch(apiUrl('/package-deals/'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                'name': name,
                'description': description,
                'discount_percentage': discountPercentage,
                'min_items': minItems,
                'active': active
            })
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to create package');
            }
            return response.json();
        })
        .then(data => {
            this.reset();
            document.getElementById('packageDiscount').value = '10';
            document.getElementById('minItems').value = '2';
            document.getElementById('packageActive').checked = true;
            loadPackageDeals();
            alert('Package deal created successfully!');
        })
        .catch(error => {
            console.error('Error creating package:', error);
            alert('Error creating package. See console for details.');
        });
    });
}

function setupPackageItemForm() {
    document.getElementById('packageItemForm').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const packageId = document.getElementById('itemPackageId').value;
        const itemType = document.getElementById('itemType').value;
        const itemId = document.getElementById('specificItem').value || null;
        const required = document.getElementById('itemRequired').checked;
        
        if (!packageId) {
            alert('Please select a package');
            return;
        }
        
        fetch(apiUrl('/package-items/'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                'package_id': packageId,
                'item_type': itemType,
                'item_id': itemId,
                'required': required
            })
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to add item to package');
            }
            return response.json();
        })
        .then(data => {
            this.reset();
            document.getElementById('itemRequired').checked = false;
            document.getElementById('itemPackageId').value = packageId; // Keep the same package selected
            loadPackageItems(packageId);
            alert('Item added to package successfully!');
            // Reload the specific items dropdown based on the selected type
            loadSpecificItems(document.getElementById('itemType').value);
        })
        .catch(error => {
            console.error('Error adding item to package:', error);
            alert('Error adding item to package. See console for details.');
        });
    });
}

function togglePackageActive(packageId, currentActive) {
    fetch(apiUrl(`/package-deals/${packageId}`), {
        method: 'PATCH',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
            'active': !currentActive
        })
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Failed to update package status');
        }
        return response.json();
    })
    .then(data => {
        loadPackageDeals();
    })
    .catch(error => {
        console.error('Error updating package status:', error);
        alert('Error updating package status. See console for details.');
    });
}

function deletePackage(packageId) {
    if (confirm('Are you sure you want to delete this package? All items in the package will also be deleted.')) {
        fetch(apiUrl(`/package-deals/${packageId}`), {
            method: 'DELETE'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to delete package');
            }
            return response.json();
        })
        .then(data => {
            loadPackageDeals();
            document.getElementById('packageItemTable').querySelector('tbody').innerHTML = '';
            alert('Package deleted successfully!');
        })
        .catch(error => {
            console.error('Error deleting package:', error);
            alert('Error deleting package. See console for details.');
        });
    }
}

function deletePackageItem(itemId) {
    if (confirm('Are you sure you want to remove this item from the package?')) {
        fetch(apiUrl(`/package-items/${itemId}`), {
            method: 'DELETE'
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to delete package item');
            }
            return response.json();
        })
        .then(data => {
            const packageId = document.getElementById('packageSelect').value;
            if (packageId) {
                loadPackageItems(packageId);
            }
            alert('Item removed from package successfully!');
        })
        .catch(error => {
            console.error('Error deleting package item:', error);
            alert('Error deleting package item. See console for details.');
        });
    }
}

function loadSpecificItems(itemType) {
    const specificItemSelect = document.getElementById('specificItem');
    specificItemSelect.innerHTML = '<option value="">Any (applies to all items of this type)</option>';
    
    let endpoint = '';
    switch (itemType) {
        case 'attraction':
            endpoint = '/attractions/';
            break;
        case 'meal':
            endpoint = '/meals/';
            break;
        case 'transport':
            endpoint = '/segment-templates/';
            break;
        case 'accommodation':
            endpoint = '/accommodations/';
            break;
        default:
            return;
    }
    
    fetch(apiUrl(endpoint))
        .then(response => response.json())
        .then(data => {
            if (data.length === 0) {
                return;
            }
            
            data.forEach(item => {
                const option = document.createElement('option');
                option.value = item.id;
                
                // Set the option text based on item type
                if (itemType === 'transport') {
                    // For transport, we need to load city names
                    option.textContent = `Template ID: ${item.id}`;
                } else {
                    option.textContent = item.name_en || item.name || `Item ID: ${item.id}`;
                }
                
                specificItemSelect.appendChild(option);
            });
        })
        .catch(error => {
            console.error(`Error loading ${itemType} items:`, error);
        });
}

// ---- Price Calculator Functions ----
function setupCalculatorForm() {
    document.getElementById('calculatorForm').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const basePrice = document.getElementById('calcBasePrice').value;
        const travelDate = document.getElementById('calcTravelDate').value;
        const paxCount = document.getElementById('calcPaxCount').value;
        const itemType = document.getElementById('calcItemType').value;
        
        fetch(apiUrl(`/calculate-price/?base_price=${basePrice}&travel_date=${travelDate}&pax_count=${paxCount}&item_type=${itemType}`))
            .then(response => response.json())
            .then(data => {
                const resultsDiv = document.getElementById('calculationResults');
                
                const originalPrice = parseFloat(data.original_price).toFixed(2);
                const adjustedPrice = parseFloat(data.adjusted_price).toFixed(2);
                const seasonalFactor = parseFloat(data.factors.seasonal_adjustment).toFixed(2);
                const groupDiscountFactor = parseFloat(data.factors.group_discount).toFixed(2);
                
                // Calculate the actual percentage changes
                const seasonalChange = ((seasonalFactor - 1) * 100).toFixed(1);
                const groupDiscountChange = ((1 - groupDiscountFactor) * 100).toFixed(1);
                const totalChange = (((adjustedPrice / originalPrice) - 1) * 100).toFixed(1);
                
                let seasonalDescription = '';
                if (seasonalFactor > 1) {
                    seasonalDescription = `<span class="text-danger">+${seasonalChange}% (high/peak season)</span>`;
                } else if (seasonalFactor < 1) {
                    seasonalDescription = `<span class="text-success">-${Math.abs(seasonalChange)}% (low season)</span>`;
                } else {
                    seasonalDescription = '<span>0% (regular season)</span>';
                }
                
                let groupDescription = '';
                if (groupDiscountFactor < 1) {
                    groupDescription = `<span class="text-success">-${groupDiscountChange}%</span>`;
                } else {
                    groupDescription = '<span>0% (no group discount)</span>';
                }
                
                let totalDescription = '';
                if (totalChange > 0) {
                    totalDescription = `<span class="text-danger">+${totalChange}%</span>`;
                } else if (totalChange < 0) {
                    totalDescription = `<span class="text-success">${totalChange}%</span>`;
                } else {
                    totalDescription = '<span>0%</span>';
                }
                
                resultsDiv.innerHTML = `
                    <div class="alert ${adjustedPrice > originalPrice ? 'alert-warning' : 'alert-success'}">
                        <h5>Price Calculation Result</h5>
                        <p class="mb-0">Original Price: $${originalPrice}</p>
                        <p class="mb-0">Adjusted Price: $${adjustedPrice}</p>
                        <p class="mb-0">Total Change: ${totalDescription}</p>
                    </div>
                    <div class="card mb-3">
                        <div class="card-header">Price Adjustment Breakdown</div>
                        <ul class="list-group list-group-flush">
                            <li class="list-group-item d-flex justify-content-between">
                                <span>Seasonal Adjustment:</span>
                                ${seasonalDescription}
                            </li>
                            <li class="list-group-item d-flex justify-content-between">
                                <span>Group Size Discount:</span>
                                ${groupDescription}
                            </li>
                        </ul>
                    </div>
                `;
            })
            .catch(error => {
                console.error('Error calculating price:', error);
                alert('Error calculating price. See console for details.');
            });
    });
}

// ---- Helper Functions ----
function getSeasonTypeBadgeClass(seasonType) {
    switch (seasonType) {
        case 'low':
            return 'bg-success';
        case 'regular':
            return 'bg-secondary';
        case 'high':
            return 'bg-warning';
        case 'peak':
            return 'bg-danger';
        default:
            return 'bg-secondary';
    }
}

function formatSeasonType(seasonType) {
    switch (seasonType) {
        case 'low':
            return 'Low Season';
        case 'regular':
            return 'Regular Season';
        case 'high':
            return 'High Season';
        case 'peak':
            return 'Peak Season';
        default:
            return seasonType;
    }
}

function formatItemType(itemType) {
    switch (itemType) {
        case 'all':
            return 'All Items';
        case 'transport':
            return 'Transportation';
        case 'accommodation':
            return 'Accommodation';
        case 'attraction':
            return 'Attractions';
        case 'meal':
            return 'Meals';
        default:
            return itemType;
    }
}

function formatAdjustmentPercentage(percentage) {
    if (percentage > 1) {
        return `+${((percentage - 1) * 100).toFixed(1)}%`;
    } else if (percentage < 1) {
        return `-${((1 - percentage) * 100).toFixed(1)}%`;
    } else {
        return '0%';
    }
}