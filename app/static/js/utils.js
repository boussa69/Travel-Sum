// Utility functions used across the application

/**
 * Get the base API URL
 * @returns {string} The base API URL
 */
function getApiUrl() {
    return '/api';
}

/**
 * Format a date string
 * @param {string} dateString - ISO date string
 * @returns {string} Formatted date string
 */
function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString();
}

/**
 * Escape HTML special characters
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Show a toast notification
 * @param {string} message - The message to display
 * @param {string} type - The type of toast (success, danger, warning, info)
 * @param {number} duration - Duration in milliseconds
 */
function showToast(message, type = 'info', duration = 5000) {
    const toastContainer = document.getElementById('toastContainer');
    if (!toastContainer) {
        console.error('Toast container not found');
        return;
    }
    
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
        delay: duration
    });
    
    toastInstance.show();
    
    // Remove the toast from DOM after it's hidden
    toast.addEventListener('hidden.bs.toast', function() {
        document.getElementById(toastId)?.remove();
    });
}

/**
 * Show loading overlay
 */
function showLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.style.display = 'flex';
    }
}

/**
 * Hide loading overlay
 */
function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
}

/**
 * Format a price number as currency
 * @param {number} price - The price to format
 * @param {string} locale - The locale to use
 * @param {string} currency - The currency code
 * @returns {string} Formatted price
 */
function formatPrice(price, locale = 'en-US', currency = 'USD') {
    if (price === null || price === undefined) return '';
    return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: currency
    }).format(price);
}

/**
 * Convert a form to JSON object
 * @param {HTMLFormElement} form - The form element
 * @returns {Object} Form data as JSON object
 */
function formToJson(form) {
    const formData = new FormData(form);
    const json = {};
    
    for (const [key, value] of formData.entries()) {
        // Handle special cases like arrays by checking if key ends with []
        if (key.endsWith('[]')) {
            const actualKey = key.slice(0, -2);
            if (!json[actualKey]) {
                json[actualKey] = [];
            }
            json[actualKey].push(value);
        } else {
            json[key] = value;
        }
    }
    
    return json;
}

/**
 * Make an API request with appropriate error handling
 * @param {string} endpoint - API endpoint (without /api prefix)
 * @param {Object} options - Fetch options
 * @returns {Promise} Promise that resolves to the API response
 */
async function apiRequest(endpoint, options = {}) {
    const url = `${getApiUrl()}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
    
    try {
        showLoading();
        const response = await fetch(url, options);
        
        if (!response.ok) {
            let errorMsg = `Error: ${response.status} ${response.statusText}`;
            try {
                const errorData = await response.json();
                if (errorData.detail) {
                    errorMsg = errorData.detail;
                }
            } catch (e) {
                // Unable to parse JSON error response, use default error message
            }
            
            showToast(errorMsg, 'danger');
            throw new Error(errorMsg);
        }
        
        return await response.json();
    } catch (error) {
        console.error('API request failed:', error);
        throw error;
    } finally {
        hideLoading();
    }
}