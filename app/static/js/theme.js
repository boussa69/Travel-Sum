/**
 * Dark theme initialization for the application
 */

// Initialize dark theme on page load
document.addEventListener('DOMContentLoaded', function() {
    // Always apply dark theme
    document.documentElement.setAttribute('data-bs-theme', 'dark');
    
    // Remove any saved theme preference since we're now dark-only
    localStorage.removeItem('theme');
});