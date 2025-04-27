// Main application initialization

/**
 * Initialize the application
 */
function initApp() {
    // Set up navigation
    setupNavigation();
    
    // Initialize Bootstrap tooltips
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
    });
}

/**
 * Set up navigation handlers
 */
function setupNavigation() {
    // Get navigation buttons
    const createQuoteBtn = document.getElementById('navCreateQuote');
    const quotesListBtn = document.getElementById('navQuotesList');
    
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
        loadQuotes();
    });
}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);
