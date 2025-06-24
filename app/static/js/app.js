// Main application initialization

/**
 * Initialize the application
 */
function initApp() {
    // Set up navigation
    setupNavigation();
    
    // NOTE: Theme switcher is now handled by theme.js
    // Do not call setupThemeSwitcher() here to avoid conflicts
    
    // Initialize Bootstrap tooltips if they exist
    try {
        const tooltipElements = document.querySelectorAll('[data-bs-toggle="tooltip"]');
        if (tooltipElements && tooltipElements.length > 0) {
            const tooltipTriggerList = [].slice.call(tooltipElements);
            tooltipTriggerList.map(function (tooltipTriggerEl) {
                return new bootstrap.Tooltip(tooltipTriggerEl);
            });
        }
    } catch (error) {
        console.log('No tooltip elements found on this page');
    }
}

// Theme switching functionality removed - application now uses dark mode only

/**
 * Set up navigation handlers
 */
function setupNavigation() {
    // Get navigation buttons
    const createQuoteBtn = document.getElementById('navCreateQuote');
    const quotesListBtn = document.getElementById('navQuotesList');
    
    // Only proceed if we're on the home page with these navigation elements
    if (!createQuoteBtn || !quotesListBtn) {
        return; // We're on a different page
    }
    
    // Get sections
    const createQuoteSection = document.getElementById('createQuoteSection');
    const quotesListSection = document.getElementById('quotesListSection');
    const quoteDetailsSection = document.getElementById('quoteDetails');
    
    // Create quote click handler
    createQuoteBtn.addEventListener('click', (e) => {
        e.preventDefault();
        
        createQuoteSection.style.display = 'block';
        quotesListSection.style.display = 'none';
        quoteDetailsSection.style.display = 'none';
        
        createQuoteBtn.classList.add('active');
        quotesListBtn.classList.remove('active');
    });
    
    // Quotes list click handler
    quotesListBtn.addEventListener('click', (e) => {
        e.preventDefault();
        
        createQuoteSection.style.display = 'none';
        quotesListSection.style.display = 'block';
        quoteDetailsSection.style.display = 'none';
        
        createQuoteBtn.classList.remove('active');
        quotesListBtn.classList.add('active');
        
        // Refresh quotes list
        if (typeof loadQuotes === 'function') {
            loadQuotes();
        }
    });
}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);
