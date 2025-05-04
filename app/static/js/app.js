// Main application initialization

/**
 * Initialize the application
 */
function initApp() {
    // Set up navigation
    setupNavigation();
    
    // Initialize theme switcher
    setupThemeSwitcher();
    
    // Initialize Bootstrap tooltips
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
    });
}

/**
 * Set up theme switcher functionality
 */
function setupThemeSwitcher() {
    const themeSwitch = document.getElementById('themeSwitch');
    const htmlElement = document.getElementById('htmlRoot');
    
    // Check for saved theme preference or respect OS setting
    const savedTheme = localStorage.getItem('theme');
    const prefersDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    
    // Set initial theme based on saved preference or OS setting
    if (savedTheme === 'light') {
        htmlElement.setAttribute('data-bs-theme', 'light');
        themeSwitch.checked = false;
    } else if (savedTheme === 'dark') {
        htmlElement.setAttribute('data-bs-theme', 'dark');
        themeSwitch.checked = true;
    } else {
        // No saved preference, use OS setting
        htmlElement.setAttribute('data-bs-theme', prefersDarkMode ? 'dark' : 'light');
        themeSwitch.checked = prefersDarkMode;
    }
    
    // Theme switch event handler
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
