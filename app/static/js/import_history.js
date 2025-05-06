// Import History Page JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // Elements
    const importTableBody = document.getElementById('import-history-body');
    const loadingEl = document.getElementById('loading');
    const noRecordsEl = document.getElementById('no-records');
    const filterForm = document.getElementById('filter-form');
    const resetFiltersBtn = document.getElementById('reset-filters');
    const statusFilter = document.getElementById('status-filter');
    const typeFilter = document.getElementById('type-filter');
    const retryButtons = document.querySelectorAll('.retry-import');
    
    // Initial load
    fetchImportHistory();
    
    // Event listeners
    if (filterForm) {
        filterForm.addEventListener('submit', function(e) {
            e.preventDefault();
            fetchImportHistory();
        });
    }
    
    if (resetFiltersBtn) {
        resetFiltersBtn.addEventListener('click', function() {
            statusFilter.value = '';
            typeFilter.value = '';
            fetchImportHistory();
        });
    }
    
    // Fetch import history with optional filters
    function fetchImportHistory() {
        if (loadingEl) loadingEl.classList.remove('d-none');
        if (noRecordsEl) noRecordsEl.classList.add('d-none');
        if (importTableBody) importTableBody.innerHTML = '';
        
        let url = '/api/import-history';
        const params = new URLSearchParams();
        
        if (statusFilter && statusFilter.value) {
            params.append('status', statusFilter.value);
        }
        
        if (typeFilter && typeFilter.value) {
            params.append('data_type', typeFilter.value);
        }
        
        if (params.toString()) {
            url += '?' + params.toString();
        }
        
        fetch(url)
            .then(response => response.json())
            .then(data => {
                if (loadingEl) loadingEl.classList.add('d-none');
                
                if (!data || data.length === 0) {
                    if (noRecordsEl) noRecordsEl.classList.remove('d-none');
                    return;
                }
                
                renderImportHistory(data);
            })
            .catch(error => {
                console.error('Error fetching import history:', error);
                if (loadingEl) loadingEl.classList.add('d-none');
                showToast('Error loading import history', 'danger');
            });
    }
    
    // Render import history table
    function renderImportHistory(records) {
        if (!importTableBody) return;
        
        records.forEach(record => {
            const row = document.createElement('tr');
            row.classList.add('clickable-row');
            row.dataset.importId = record.id;
            
            const status = record.status.toLowerCase();
            const statusClass = `status-${status}`;
            
            const date = new Date(record.timestamp);
            const dateFormatted = date.toLocaleString();
            
            row.innerHTML = `
                <td>${record.id}</td>
                <td>${record.file_name}</td>
                <td>${record.data_type}</td>
                <td>${dateFormatted}</td>
                <td><span class="${statusClass}">${record.status}</span></td>
                <td>${record.rows_processed} processed, ${record.rows_imported} imported</td>
                <td>
                    <button class="btn btn-sm btn-outline-info view-details" data-import-id="${record.id}">
                        <i class="feather-eye"></i> Details
                    </button>
                    ${status === 'failed' || status === 'partial' ? 
                        `<button class="btn btn-sm btn-outline-warning ms-1 retry-import" data-import-id="${record.id}">
                            <i class="feather-refresh-cw"></i> Retry
                        </button>` : ''}
                </td>
            `;
            
            importTableBody.appendChild(row);
            
            // Add click event for row
            row.addEventListener('click', function(e) {
                // Don't trigger if clicking on a button
                if (e.target.closest('button')) return;
                
                const importId = this.dataset.importId;
                showImportDetails(importId);
            });
        });
        
        // Add event listeners for buttons
        document.querySelectorAll('.view-details').forEach(btn => {
            btn.addEventListener('click', function() {
                const importId = this.dataset.importId;
                showImportDetails(importId);
            });
        });
        
        document.querySelectorAll('.retry-import').forEach(btn => {
            btn.addEventListener('click', function() {
                const importId = this.dataset.importId;
                retryImport(importId);
            });
        });
        
        // Initialize feather icons
        if (typeof feather !== 'undefined') {
            feather.replace();
        }
    }
    
    // Show import details modal
    function showImportDetails(importId) {
        fetch(`/api/import-history/${importId}`)
            .then(response => response.json())
            .then(data => {
                // Fill in modal details
                document.getElementById('detail-file-name').textContent = data.file_name;
                document.getElementById('detail-data-type').textContent = data.data_type;
                document.getElementById('detail-timestamp').textContent = new Date(data.timestamp).toLocaleString();
                
                const statusEl = document.getElementById('detail-status');
                statusEl.textContent = data.status;
                statusEl.className = '';
                statusEl.classList.add(`status-${data.status.toLowerCase()}`);
                
                document.getElementById('detail-rows-processed').textContent = data.rows_processed;
                document.getElementById('detail-rows-imported').textContent = data.rows_imported;
                document.getElementById('detail-rows-updated').textContent = data.rows_updated;
                document.getElementById('detail-rows-failed').textContent = data.rows_failed;
                
                // Show any errors
                const errorsContainer = document.getElementById('error-records-container');
                errorsContainer.innerHTML = '';
                
                if (data.error_records && data.error_records.length > 0) {
                    document.getElementById('error-records-section').classList.remove('d-none');
                    
                    data.error_records.forEach(error => {
                        const errorDiv = document.createElement('div');
                        errorDiv.classList.add('error-record');
                        if (error.resolved) {
                            errorDiv.classList.add('resolved-record');
                        }
                        
                        errorDiv.innerHTML = `
                            <div class="d-flex justify-content-between">
                                <h6>Row ${error.row_number}: ${error.field_name || 'Validation Error'}</h6>
                                <span class="badge ${error.resolved ? 'bg-success' : 'bg-danger'}">
                                    ${error.resolved ? 'Resolved' : 'Unresolved'}
                                </span>
                            </div>
                            <p>${error.error_message}</p>
                            ${error.row_data ? `<pre>${JSON.stringify(error.row_data, null, 2)}</pre>` : ''}
                            
                            <div class="mt-2">
                                <button class="btn btn-sm ${error.resolved ? 'btn-outline-danger unresolve-btn' : 'btn-outline-success resolve-btn'}" 
                                        data-error-id="${error.id}" 
                                        data-resolved="${error.resolved}">
                                    ${error.resolved ? 'Mark as Unresolved' : 'Mark as Resolved'}
                                </button>
                                ${error.resolved && error.resolution_notes ? 
                                    `<div class="mt-2 small text-muted">
                                        <strong>Resolution:</strong> ${error.resolution_notes}
                                    </div>` : ''}
                            </div>
                        `;
                        
                        errorsContainer.appendChild(errorDiv);
                    });
                    
                    // Add event listeners for resolve/unresolve buttons
                    document.querySelectorAll('.resolve-btn, .unresolve-btn').forEach(btn => {
                        btn.addEventListener('click', function() {
                            const errorId = this.dataset.errorId;
                            const currentlyResolved = this.dataset.resolved === 'true';
                            
                            let notes = null;
                            if (!currentlyResolved) {
                                notes = prompt('Enter resolution notes (optional):');
                            }
                            
                            resolveError(errorId, !currentlyResolved, notes);
                        });
                    });
                } else {
                    document.getElementById('error-records-section').classList.add('d-none');
                }
                
                // Show modal
                const modal = new bootstrap.Modal(document.getElementById('importDetailModal'));
                modal.show();
            })
            .catch(error => {
                console.error('Error fetching import details:', error);
                showToast('Error loading import details', 'danger');
            });
    }
    
    // Retry an import
    function retryImport(importId) {
        if (!confirm('Are you sure you want to retry this import?')) {
            return;
        }
        
        fetch(`/api/import-history/${importId}/retry`, {
            method: 'POST'
        })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    showToast(data.message, 'success');
                    // Refresh the import history
                    fetchImportHistory();
                } else {
                    showToast(data.message, 'danger');
                }
            })
            .catch(error => {
                console.error('Error retrying import:', error);
                showToast('Error retrying import', 'danger');
            });
    }
    
    // Resolve or unresolve an error
    function resolveError(errorId, resolved, notes = null) {
        const url = `/api/import-history/error/${errorId}`;
        const params = new URLSearchParams();
        params.append('resolved', resolved);
        
        if (notes) {
            params.append('resolution_notes', notes);
        }
        
        fetch(url + '?' + params.toString(), {
            method: 'PATCH'
        })
            .then(response => response.json())
            .then(data => {
                // Refresh the current details modal
                // This is a bit of a hack to get the current import ID
                const currentImportId = document.querySelector('.clickable-row[data-import-id]').dataset.importId;
                showImportDetails(currentImportId);
                
                showToast(`Error ${resolved ? 'resolved' : 'marked as unresolved'}`, 'success');
            })
            .catch(error => {
                console.error('Error updating error status:', error);
                showToast('Error updating error status', 'danger');
            });
    }
    
    // Show toast notification
    function showToast(message, type = 'info') {
        const toastContainer = document.getElementById('toastContainer');
        if (!toastContainer) return;
        
        const toastId = 'toast-' + Date.now();
        const toast = document.createElement('div');
        toast.className = `toast align-items-center text-white bg-${type} border-0`;
        toast.setAttribute('role', 'alert');
        toast.setAttribute('aria-live', 'assertive');
        toast.setAttribute('aria-atomic', 'true');
        toast.setAttribute('id', toastId);
        
        toast.innerHTML = `
            <div class="d-flex">
                <div class="toast-body">
                    ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
        `;
        
        toastContainer.appendChild(toast);
        
        const toastInstance = new bootstrap.Toast(toast, {
            autohide: true,
            delay: 5000
        });
        
        toastInstance.show();
        
        // Remove the toast from DOM after it's hidden
        toast.addEventListener('hidden.bs.toast', function() {
            document.getElementById(toastId).remove();
        });
    }
});