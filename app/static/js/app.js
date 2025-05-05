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

/**
 * Set up theme switcher functionality
 */
function setupThemeSwitcher() {
    const themeSwitch = document.getElementById('themeSwitch');
    const htmlElement = document.getElementById('htmlRoot');
    
    // Check if the elements exist
    if (!htmlElement) {
        console.warn('HTML root element with ID "htmlRoot" not found for theme switching');
        return;
    }
    
    // Check for saved theme preference or respect OS setting
    const savedTheme = localStorage.getItem('theme');
    const prefersDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    // Set initial theme based on saved preference or OS setting
    if (savedTheme === 'light') {
        htmlElement.setAttribute('data-bs-theme', 'light');
        if (themeSwitch) themeSwitch.checked = false;
    } else if (savedTheme === 'dark') {
        htmlElement.setAttribute('data-bs-theme', 'dark');
        if (themeSwitch) themeSwitch.checked = true;
    } else {
        // No saved preference, use OS setting
        htmlElement.setAttribute('data-bs-theme', prefersDarkMode ? 'dark' : 'light');
        if (themeSwitch) themeSwitch.checked = prefersDarkMode;
    }
    
    // Add theme switch event handler if the element exists
    if (themeSwitch) {
        themeSwitch.addEventListener('change', function() {
            if (this.checked) {
                // Switch to dark theme
                htmlElement.setAttribute('data-bs-theme', 'dark');
                localStorage.setItem('theme', 'dark');
            } else {
                // Switch to light theme
                htmlElement.setAttribute('data-bs-theme', 'light');
                localStorage.setItem('theme', 'light');
            }
        });
    }
}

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
