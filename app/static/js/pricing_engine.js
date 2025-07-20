// app/static/js/pricing_engine.js

let demandChart = null;

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Set default travel date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    document.getElementById('calcTravelDate').value = tomorrow.toISOString().split('T')[0];
    
    // Initialize market trends chart
    initializeMarketTrendsChart();
    
    // Setup service type change handler
    document.getElementById('calcServiceType').addEventListener('change', loadServices);
});

// Market Data Functions
function saveMarketData() {
    const form = document.getElementById('marketDataForm');
    const formData = new FormData(form);
    
    const data = {};
    for (let [key, value] of formData.entries()) {
        data[key] = value;
    }
    
    fetch('/api/v1/market-data', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
    })
    .then(response => response.json())
    .then(data => {
        showToast('Market data added successfully', 'success');
        bootstrap.Modal.getInstance(document.getElementById('marketDataModal')).hide();
        location.reload();
    })
    .catch(error => {
        console.error('Error:', error);
        showToast('Error adding market data', 'danger');
    });
}

// Competitor Data Functions
function saveCompetitorData() {
    const form = document.getElementById('competitorForm');
    const formData = new FormData(form);
    
    const data = {};
    for (let [key, value] of formData.entries()) {
        data[key] = value;
    }
    
    fetch('/api/v1/competitor-prices', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
    })
    .then(response => response.json())
    .then(data => {
        showToast('Competitor data added successfully', 'success');
        bootstrap.Modal.getInstance(document.getElementById('competitorModal')).hide();
        location.reload();
    })
    .catch(error => {
        console.error('Error:', error);
        showToast('Error adding competitor data', 'danger');
    });
}

// Pricing Calculator Functions
function loadServices() {
    const serviceType = document.getElementById('calcServiceType').value;
    const serviceSelect = document.getElementById('calcServiceId');
    
    if (!serviceType) {
        serviceSelect.innerHTML = '<option value="">Select Service</option>';
        return;
    }
    
    // Load packages or tours based on selection
    let endpoint = serviceType === 'package' ? '/api/v1/packages' : '/api/v1/tours';
    
    fetch(endpoint)
    .then(response => response.json())
    .then(data => {
        serviceSelect.innerHTML = '<option value="">Select Service</option>';
        
        if (serviceType === 'package') {
            data.forEach(service => {
                serviceSelect.innerHTML += `<option value="${service.id}">${service.name} (€${service.base_price})</option>`;
            });
        } else {
            // For tours, you'd need to adapt this based on your tour structure
            data.forEach(service => {
                serviceSelect.innerHTML += `<option value="${service.id}">${service.name}</option>`;
            });
        }
    })
    .catch(error => {
        console.error('Error loading services:', error);
        showToast('Error loading services', 'danger');
    });
}

function calculateOptimalPrice() {
    const form = document.getElementById('priceCalculatorForm');
    const formData = new FormData(form);
    
    const data = {};
    for (let [key, value] of formData.entries()) {
        data[key] = value;
    }
    
    const resultsDiv = document.getElementById('priceCalculationResults');
    resultsDiv.innerHTML = '<div class="text-center"><div class="spinner-border" role="status"></div><p class="mt-2">Calculating optimal price...</p></div>';
    resultsDiv.style.display = 'block';
    
    fetch('/api/v1/calculate-optimal-price', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data)
    })
    .then(response => response.json())
    .then(result => {
        displayPricingResults(result);
    })
    .catch(error => {
        console.error('Error:', error);
        resultsDiv.innerHTML = '<div class="alert alert-danger">Error calculating optimal price</div>';
    });
}

function displayPricingResults(result) {
    const resultsDiv = document.getElementById('priceCalculationResults');
    
    let adjustmentsHtml = '';
    if (result.adjustments && result.adjustments.length > 0) {
        adjustmentsHtml = `
            <div class="mb-3">
                <h6>Price Adjustments:</h6>
                <div class="list-group list-group-flush">
                    ${result.adjustments.map(adj => `
                        <div class="list-group-item">
                            <div class="d-flex justify-content-between align-items-center">
                                <div>
                                    <strong>${adj.description}</strong>
                                    <br><small class="text-muted">${adj.reason}</small>
                                </div>
                                <div class="text-end">
                                    <span class="badge ${adj.adjustment_percentage > 0 ? 'bg-success' : 'bg-danger'}">
                                        ${adj.adjustment_percentage > 0 ? '+' : ''}${adj.adjustment_percentage.toFixed(1)}%
                                    </span>
                                    <br><small class="text-muted">€${adj.price_before.toFixed(2)} → €${adj.price_after.toFixed(2)}</small>
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }
    
    let analysisHtml = '';
    if (result.market_analysis || result.competitor_analysis) {
        analysisHtml = `
            <div class="mb-3">
                <h6>Market Analysis:</h6>
                <div class="row">
                    ${result.market_analysis ? `
                        <div class="col-md-6">
                            <div class="card bg-light">
                                <div class="card-body">
                                    <h6 class="card-title">Market Insights</h6>
                                    ${result.market_analysis.demand_level ? `<p class="mb-1"><strong>Demand:</strong> ${result.market_analysis.demand_level}</p>` : ''}
                                    ${result.market_analysis.demand_score ? `<p class="mb-1"><strong>Score:</strong> ${(result.market_analysis.demand_score * 100).toFixed(0)}%</p>` : ''}
                                    ${result.market_analysis.seasonal_demand ? `<p class="mb-0"><strong>Seasonal:</strong> ${(result.market_analysis.seasonal_demand * 100).toFixed(0)}%</p>` : ''}
                                </div>
                            </div>
                        </div>
                    ` : ''}
                    ${result.competitor_analysis ? `
                        <div class="col-md-6">
                            <div class="card bg-light">
                                <div class="card-body">
                                    <h6 class="card-title">Competitor Analysis</h6>
                                    ${result.competitor_analysis.average_competitor_price ? `<p class="mb-1"><strong>Avg Price:</strong> €${result.competitor_analysis.average_competitor_price.toFixed(2)}</p>` : ''}
                                    ${result.competitor_analysis.price_position ? `<p class="mb-1"><strong>Position:</strong> ${(result.competitor_analysis.price_position * 100).toFixed(0)}%</p>` : ''}
                                    ${result.competitor_analysis.competitors_analyzed ? `<p class="mb-0"><strong>Analyzed:</strong> ${result.competitor_analysis.competitors_analyzed} competitors</p>` : ''}
                                </div>
                            </div>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }
    
    resultsDiv.innerHTML = `
        <div class="card">
            <div class="card-header">
                <h6 class="mb-0">Optimal Pricing Results</h6>
            </div>
            <div class="card-body">
                <div class="row mb-3">
                    <div class="col-md-4">
                        <div class="text-center">
                            <h6 class="text-muted">Base Price</h6>
                            <h4 class="mb-0">€${result.base_price.toFixed(2)}</h4>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="text-center">
                            <h6 class="text-muted">Total Adjustment</h6>
                            <h4 class="mb-0 ${result.total_adjustment_percentage > 0 ? 'text-success' : 'text-danger'}">
                                ${result.total_adjustment_percentage > 0 ? '+' : ''}${result.total_adjustment_percentage.toFixed(1)}%
                            </h4>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="text-center">
                            <h6 class="text-muted">Optimal Price</h6>
                            <h4 class="mb-0 text-primary">€${result.final_price.toFixed(2)}</h4>
                        </div>
                    </div>
                </div>
                
                ${adjustmentsHtml}
                ${analysisHtml}
                
                <div class="row">
                    <div class="col-md-6">
                        <div class="d-flex justify-content-between">
                            <span>Profit Margin:</span>
                            <strong>${(result.profit_margin * 100).toFixed(1)}%</strong>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="d-flex justify-content-between">
                            <span>Confidence Score:</span>
                            <div>
                                <div class="confidence-bar" style="width: 60px; display: inline-block;">
                                    <div class="confidence-fill" style="width: ${result.confidence_score * 100}%"></div>
                                </div>
                                <span class="ms-2">${(result.confidence_score * 100).toFixed(0)}%</span>
                            </div>
                        </div>
                    </div>
                </div>
                
                ${result.primary_adjustment_reason !== 'no_adjustment' ? `
                    <div class="mt-3">
                        <small class="text-muted">Primary adjustment: ${result.primary_adjustment_reason}</small>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

// Optimization Functions
function applyOptimization(optimizationId) {
    if (!confirm('Are you sure you want to apply this pricing optimization?')) {
        return;
    }
    
    fetch('/api/v1/apply-pricing-optimization', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({optimization_id: optimizationId})
    })
    .then(response => response.json())
    .then(data => {
        showToast(data.message, 'success');
        location.reload();
    })
    .catch(error => {
        console.error('Error:', error);
        showToast('Error applying optimization', 'danger');
    });
}

// Chart Functions
function initializeMarketTrendsChart() {
    const ctx = document.getElementById('demandChart');
    if (!ctx) return;
    
    // Sample data for market trends
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const sampleDemandData = [0.4, 0.3, 0.5, 0.7, 0.8, 0.9, 1.0, 0.95, 0.8, 0.6, 0.4, 0.3];
    const samplePriceData = [250, 220, 280, 320, 350, 380, 400, 390, 350, 300, 260, 240];
    
    demandChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: monthNames,
            datasets: [{
                label: 'Demand Score',
                data: sampleDemandData,
                borderColor: '#007bff',
                backgroundColor: 'rgba(0, 123, 255, 0.1)',
                yAxisID: 'y'
            }, {
                label: 'Average Price (€)',
                data: samplePriceData,
                borderColor: '#28a745',
                backgroundColor: 'rgba(40, 167, 69, 0.1)',
                yAxisID: 'y1'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#ffffff'
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: '#ffffff'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    min: 0,
                    max: 1,
                    ticks: {
                        color: '#ffffff'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    ticks: {
                        color: '#ffffff'
                    },
                    grid: {
                        drawOnChartArea: false,
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                }
            }
        }
    });
}

// Utility Functions
function showToast(message, type = 'info') {
    const toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) return;
    
    const toastId = 'toast-' + Date.now();
    const toastHtml = `
        <div id="${toastId}" class="toast" role="alert" aria-live="assertive" aria-atomic="true">
            <div class="toast-header">
                <i class="bi bi-${type === 'success' ? 'check-circle' : type === 'danger' ? 'exclamation-triangle' : 'info-circle'} me-2 text-${type}"></i>
                <strong class="me-auto">Pricing Engine</strong>
                <button type="button" class="btn-close" data-bs-dismiss="toast"></button>
            </div>
            <div class="toast-body">
                ${message}
            </div>
        </div>
    `;
    
    toastContainer.insertAdjacentHTML('beforeend', toastHtml);
    
    const toastElement = document.getElementById(toastId);
    const toast = new bootstrap.Toast(toastElement);
    toast.show();
    
    // Remove toast element after it's hidden
    toastElement.addEventListener('hidden.bs.toast', function() {
        toastElement.remove();
    });
}