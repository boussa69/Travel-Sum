// Import History JavaScript
// This file contains functionality for the import history page

// Global variables
let importHistoryData = [];
let currentImportId = null;

// Document ready
document.addEventListener('DOMContentLoaded', function() {
    // Initialize the page
    initPage();
});

/**
 * Initialize the import history page
 */
function initPage() {
    // Load import history data
    fetchImportHistory();
    
    // Setup event listeners
    setupEventListeners();
    
    // Initialize loading overlay
    const loadingOverlay = document.getElementById('loadingOverlay');
    if (loadingOverlay) {
        loadingOverlay.style.display = 'none';
    }
}

/**
 * Set up event listeners for the page
 */
function setupEventListeners() {
    // Filter form submission
    const filterForm = document.getElementById('filter-form');
    if (filterForm) {
        filterForm.addEventListener('submit', function(e) {
            e.preventDefault();
            fetchImportHistory();
        });
    }
    
    // Reset filters button
    const resetFiltersBtn = document.getElementById('reset-filters');
    if (resetFiltersBtn) {
        resetFiltersBtn.addEventListener('click', function() {
            const statusFilter = document.getElementById('status-filter');
            const typeFilter = document.getElementById('type-filter');
            
            if (statusFilter) statusFilter.value = '';
            if (typeFilter) typeFilter.value = '';
            
            fetchImportHistory();
        });
    }
    
    // Retry import button in modal
    const retryImportBtn = document.getElementById('retry-import-btn');
    if (retryImportBtn) {
        retryImportBtn.addEventListener('click', function() {
            if (currentImportId) {
                retryImport(currentImportId);
            }
        });
    }
}

/**
 * Fetch import history data from the API
 */
function fetchImportHistory() {
    const statusFilter = document.getElementById('status-filter')?.value || '';
    const typeFilter = document.getElementById('type-filter')?.value || '';
    
    // Show loading state
    showLoading();
    
    const importHistoryBody = document.getElementById('import-history-body');
    if (importHistoryBody) {
        importHistoryBody.innerHTML = '';
    }
    
    const noRecords = document.getElementById('no-records');
    if (noRecords) {
        noRecords.classList.add('d-none');
    }
    
    // Build query parameters
    let url = getApiUrl() + '/import-history/';
    const params = [];
    
    if (statusFilter) {
        params.push(`status=${encodeURIComponent(statusFilter)}`);
    }
    
    if (typeFilter) {
        params.push(`data_type=${encodeURIComponent(typeFilter)}`);
    }
    
    if (params.length > 0) {
        url += '?' + params.join('&');
    }
    
    // Fetch import history data
    fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Network response was not ok: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            // Store data globally
            importHistoryData = data;
            
            // Hide loading state
            hideLoading();
            
            if (data.length === 0) {
                if (noRecords) noRecords.classList.remove('d-none');
                return;
            }
            
            // Render data
            renderImportHistory(data);
        })
        .catch(error => {
            console.error('Error fetching import history:', error);
            hideLoading();
            
            if (importHistoryBody) {
                importHistoryBody.innerHTML = `
                    <tr>
                        <td colspan="7" class="text-center text-danger">
                            Error loading import history. Please try again.
                        </td>
                    </tr>
                `;
            }
            
            showToast('Error loading import history data. Please try again.', 'danger');
        });
}

/**
 * Render import history data in the table
 * @param {Array} data - Array of import history records
 */
function renderImportHistory(data) {
    const tableBody = document.getElementById('import-history-body');
    if (!tableBody) return;
    
    tableBody.innerHTML = '';
    
    data.forEach(record => {
        const row = document.createElement('tr');
        row.setAttribute('data-import-id', record.id);
        row.classList.add('clickable-row');
        
        const statusClass = `status-${record.status.toLowerCase()}`;
        
        row.innerHTML = `
            <td>${record.id}</td>
            <td>${escapeHtml(record.file_name)}</td>
            <td>${escapeHtml(record.data_type)}</td>
            <td>${formatDate(record.timestamp)}</td>
            <td><span class="${statusClass}">${record.status}</span></td>
            <td>${record.rows_processed} (${record.rows_imported} new, ${record.rows_updated} updated, ${record.rows_failed} failed)</td>
            <td>
                <button class="btn btn-sm btn-info view-details-btn" data-import-id="${record.id}">
                    View Details
                </button>
                ${record.status !== 'COMPLETED' ? 
                `<button class="btn btn-sm btn-primary retry-btn ms-1" data-import-id="${record.id}">
                    Retry
                </button>` : ''}
            </td>
        `;
        
        tableBody.appendChild(row);
    });
    
    // Add event listeners to buttons and rows
    addTableEventListeners();
}

/**
 * Add event listeners to table elements
 */
function addTableEventListeners() {
    // View details buttons
    document.querySelectorAll('.view-details-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();  // Prevent row click
            const importId = this.getAttribute('data-import-id');
            showImportDetails(importId);
        });
    });
    
    // Retry buttons
    document.querySelectorAll('.retry-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();  // Prevent row click
            const importId = this.getAttribute('data-import-id');
            retryImport(importId);
        });
    });
    
    // Clickable rows
    document.querySelectorAll('.clickable-row').forEach(row => {
        row.addEventListener('click', function() {
            const importId = this.getAttribute('data-import-id');
            showImportDetails(importId);
        });
    });
}

/**
 * Show import details in a modal
 * @param {number} importId - ID of the import to show details for
 */
function showImportDetails(importId) {
    if (!importId) return;
    
    currentImportId = importId;
    
    // Show loading state in modal
    const importDetails = document.getElementById('import-details');
    if (importDetails) {
        importDetails.innerHTML = `
            <div class="text-center my-4">
                <div class="spinner-border" role="status">
                    <span class="visually-hidden">Loading...</span>
                </div>
                <p class="mt-2">Loading import details...</p>
            </div>
        `;
    }
    
    // Show modal
    const modal = document.getElementById('importDetailModal');
    if (modal) {
        const bsModal = new bootstrap.Modal(modal);
        bsModal.show();
    }
    
    // Fetch import details
    fetch(`${getApiUrl()}/import-history/${importId}`)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Network response was not ok: ${response.status}`);
            }
            return response.json();
        })
        .then(importDetail => {
            // Populate modal with import details
            populateImportDetails(importDetail);
        })
        .catch(error => {
            console.error('Error fetching import details:', error);
            
            if (importDetails) {
                importDetails.innerHTML = `
                    <div class="alert alert-danger">
                        Error loading import details. Please try again.
                    </div>
                `;
            }
            
            showToast('Error loading import details. Please try again.', 'danger');
        });
}

/**
 * Populate import details in the modal
 * @param {Object} importDetail - Import details object
 */
function populateImportDetails(importDetail) {
    // Basic details
    if (document.getElementById('detail-file-name')) {
        document.getElementById('detail-file-name').textContent = importDetail.file_name;
    }
    
    if (document.getElementById('detail-data-type')) {
        document.getElementById('detail-data-type').textContent = importDetail.data_type;
    }
    
    if (document.getElementById('detail-timestamp')) {
        document.getElementById('detail-timestamp').textContent = formatDate(importDetail.timestamp);
    }
    
    if (document.getElementById('detail-status')) {
        const statusClass = `status-${importDetail.status.toLowerCase()}`;
        document.getElementById('detail-status').innerHTML = `<span class="${statusClass}">${importDetail.status}</span>`;
    }
    
    if (document.getElementById('detail-rows-processed')) {
        document.getElementById('detail-rows-processed').textContent = importDetail.rows_processed;
    }
    
    if (document.getElementById('detail-rows-imported')) {
        document.getElementById('detail-rows-imported').textContent = importDetail.rows_imported;
    }
    
    if (document.getElementById('detail-rows-updated')) {
        document.getElementById('detail-rows-updated').textContent = importDetail.rows_updated;
    }
    
    if (document.getElementById('detail-rows-failed')) {
        document.getElementById('detail-rows-failed').textContent = importDetail.rows_failed;
    }
    
    // Show/hide retry button based on status
    const retrySection = document.getElementById('retry-section');
    if (retrySection) {
        if (importDetail.status === 'COMPLETED') {
            retrySection.classList.add('d-none');
        } else {
            retrySection.classList.remove('d-none');
            
            const retryResult = document.getElementById('retry-result');
            if (retryResult) {
                retryResult.classList.add('d-none');
            }
        }
    }
    
    // Populate error records
    populateErrorRecords(importDetail.error_records || []);
}

/**
 * Populate error records in the modal
 * @param {Array} errorRecords - Array of error records
 */
function populateErrorRecords(errorRecords) {
    const errorRecordsList = document.getElementById('error-records-list');
    const noErrorsMessage = document.getElementById('no-errors-message');
    
    if (!errorRecordsList) return;
    
    if (errorRecords.length === 0) {
        errorRecordsList.innerHTML = '';
        if (noErrorsMessage) noErrorsMessage.classList.remove('d-none');
        return;
    }
    
    errorRecordsList.innerHTML = '';
    if (noErrorsMessage) noErrorsMessage.classList.add('d-none');
    
    errorRecords.forEach(error => {
        const errorDiv = document.createElement('div');
        errorDiv.classList.add('error-record');
        if (error.resolved) {
            errorDiv.classList.add('resolved-record');
        }
        
        // Create error record HTML
        errorDiv.innerHTML = `
            <div class="d-flex justify-content-between align-items-start">
                <div>
                    <strong>${error.error_type.toUpperCase()} ERROR</strong>
                    ${error.row_number ? ` (Row ${error.row_number})` : ''}
                    ${error.field_name ? ` - Field: ${error.field_name}` : ''}
                </div>
                <div>
                    <div class="form-check form-switch">
                        <input class="form-check-input" type="checkbox" role="switch" 
                               id="resolved-switch-${error.id}" ${error.resolved ? 'checked' : ''}>
                        <label class="form-check-label" for="resolved-switch-${error.id}">Resolved</label>
                    </div>
                </div>
            </div>
            <div class="mt-2">
                <p class="mb-1">${escapeHtml(error.error_message)}</p>
                
                ${error.resolution_notes ? `
                <div class="mt-2 p-2 border-start border-success border-3">
                    <small><em>Resolution: ${escapeHtml(error.resolution_notes)}</em></small>
                </div>
                ` : ''}
                
                ${error.resolved && !error.resolution_notes ? `
                <div class="mt-2 p-2 border-start border-success border-3">
                    <small><em>Marked as resolved</em></small>
                </div>
                ` : ''}
                
                ${!error.resolved ? `
                <div class="mt-2 d-none resolution-notes-section">
                    <textarea class="form-control resolution-notes" placeholder="Add resolution notes (optional)"></textarea>
                    <button class="btn btn-sm btn-success mt-2 save-resolution-btn" data-error-id="${error.id}">Save</button>
                </div>
                ` : ''}
            </div>
            
            ${error.row_data ? `
            <div class="mt-2">
                <button class="btn btn-sm btn-outline-secondary toggle-row-data">Show Row Data</button>
                <pre class="d-none">${JSON.stringify(error.row_data, null, 2)}</pre>
            </div>
            ` : ''}
        `;
        
        errorRecordsList.appendChild(errorDiv);
    });
    
    // Add event listeners to error record elements
    addErrorRecordEventListeners();
}

/**
 * Add event listeners to error record elements
 */
function addErrorRecordEventListeners() {
    // Resolution switches
    document.querySelectorAll('.form-check-input[type="checkbox"]').forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            const errorId = this.id.replace('resolved-switch-', '');
            const isResolved = this.checked;
            const errorRecord = this.closest('.error-record');
            
            if (!errorRecord) return;
            
            const resolutionSection = errorRecord.querySelector('.resolution-notes-section');
            
            if (isResolved) {
                if (resolutionSection) resolutionSection.classList.remove('d-none');
                resolveError(errorId, isResolved);
            } else {
                if (resolutionSection) resolutionSection.classList.add('d-none');
                resolveError(errorId, isResolved);
            }
        });
    });
    
    // Save resolution notes buttons
    document.querySelectorAll('.save-resolution-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const errorId = this.getAttribute('data-error-id');
            const errorRecord = this.closest('.error-record');
            
            if (!errorRecord) return;
            
            const notesTextarea = errorRecord.querySelector('.resolution-notes');
            if (!notesTextarea) return;
            
            const notes = notesTextarea.value.trim();
            resolveError(errorId, true, notes);
        });
    });
    
    // Toggle row data buttons
    document.querySelectorAll('.toggle-row-data').forEach(btn => {
        btn.addEventListener('click', function() {
            const pre = this.nextElementSibling;
            if (!pre) return;
            
            const isVisible = !pre.classList.contains('d-none');
            
            if (isVisible) {
                pre.classList.add('d-none');
                this.textContent = 'Show Row Data';
            } else {
                pre.classList.remove('d-none');
                this.textContent = 'Hide Row Data';
            }
        });
    });
}

/**
 * Retry an import
 * @param {number} importId - ID of the import to retry
 */
function retryImport(importId) {
    if (!importId) return;
    
    showLoading();
    
    const retrySection = document.getElementById('retry-section');
    const retryResult = document.getElementById('retry-result');
    
    if (retryResult) {
        retryResult.classList.add('d-none');
    }
    
    // Send retry request
    fetch(`${getApiUrl()}/import-history/${importId}/retry`, {
        method: 'POST'
    })
        .then(response => {
            if (!response.ok) {
                throw new Error(`Network response was not ok: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            hideLoading();
            
            // Update UI with retry result
            if (retryResult) {
                let resultHTML = '';
                
                if (data.success) {
                    resultHTML = `
                        <div class="alert alert-success">
                            Import retried successfully: ${data.rows_processed} rows processed 
                            (${data.rows_imported} new, ${data.rows_updated} updated, ${data.rows_failed} failed)
                        </div>
                    `;
                    showToast('Import retried successfully', 'success');
                } else {
                    resultHTML = `
                        <div class="alert alert-danger">
                            Failed to retry import: ${data.message || 'Unknown error'}
                        </div>
                    `;
                    showToast('Failed to retry import', 'danger');
                }
                
                retryResult.innerHTML = resultHTML;
                retryResult.classList.remove('d-none');
            }
            
            // Refresh import history table
            fetchImportHistory();
        })
        .catch(error => {
            hideLoading();
            console.error('Error retrying import:', error);
            
            if (retryResult) {
                retryResult.innerHTML = `
                    <div class="alert alert-danger">
                        Error retrying import. Please try again.
                    </div>
                `;
                retryResult.classList.remove('d-none');
            }
            
            showToast('Error retrying import. Please try again.', 'danger');
        });
}

/**
 * Mark an error as resolved or unresolved
 * @param {number} errorId - ID of the error to mark
 * @param {boolean} resolved - Whether the error is resolved
 * @param {string} notes - Optional resolution notes
 */
function resolveError(errorId, resolved, notes = null) {
    if (!errorId) return;
    
    showLoading();
    
    // Prepare request data
    const requestData = {
        resolved: resolved
    };
    
    if (notes) {
        requestData.resolution_notes = notes;
    }
    
    // Send resolve request
    fetch(`${getApiUrl()}/import-history/errors/${errorId}`, {
        method: 'PATCH',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestData)
    })
        .then(response => {
            if (!response.ok) {
                throw new Error(`Network response was not ok: ${response.status}`);
            }
            return response.json();
        })
        .then(data => {
            hideLoading();
            
            // Update UI to reflect resolved status
            const checkbox = document.getElementById(`resolved-switch-${errorId}`);
            const errorRecord = checkbox?.closest('.error-record');
            
            if (errorRecord) {
                if (resolved) {
                    errorRecord.classList.add('resolved-record');
                    showToast('Error marked as resolved', 'success');
                } else {
                    errorRecord.classList.remove('resolved-record');
                    showToast('Error marked as unresolved', 'info');
                }
                
                // If we have resolution notes, update the display
                if (data.resolution_notes && resolved) {
                    const notesSection = errorRecord.querySelector('.resolution-notes-section');
                    if (notesSection) {
                        notesSection.classList.add('d-none');
                    }
                    
                    // Look for existing resolution notes display or create a new one
                    let notesDisplay = errorRecord.querySelector('.border-success');
                    
                    if (!notesDisplay) {
                        notesDisplay = document.createElement('div');
                        notesDisplay.className = 'mt-2 p-2 border-start border-success border-3';
                        const contentWrapper = errorRecord.querySelector('.mt-2');
                        if (contentWrapper) {
                            contentWrapper.appendChild(notesDisplay);
                        }
                    }
                    
                    if (notesDisplay) {
                        notesDisplay.innerHTML = `<small><em>Resolution: ${escapeHtml(data.resolution_notes)}</em></small>`;
                    }
                }
            }
        })
        .catch(error => {
            hideLoading();
            console.error('Error resolving error:', error);
            showToast('Error updating resolution status. Please try again.', 'danger');
        });
}