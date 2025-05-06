/**
 * Theme switcher functionality - Simple Direct Implementation
 */

// Clear any existing theme in localStorage
localStorage.removeItem('theme');
localStorage.setItem('theme', 'dark');

// Set initial dark theme directly
document.documentElement.setAttribute('data-bs-theme', 'dark');

// Set up the global toggle function
window.toggleTheme = function() {
    const html = document.documentElement;
    const currentTheme = html.getAttribute('data-bs-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    // Apply the new theme
    html.setAttribute('data-bs-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    
    // Update the switch state
    const themeSwitch = document.getElementById('themeSwitch');
    if (themeSwitch) {
        themeSwitch.checked = newTheme === 'dark';
    }
    
    console.log('Theme toggled to:', newTheme);
    return false; // Prevent default action
};

// Initialize the switch when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
    // Force dark theme on load
    document.documentElement.setAttribute('data-bs-theme', 'dark');
    
    // Initialize the switch
    const themeSwitch = document.getElementById('themeSwitch');
    if (themeSwitch) {
        // Set initial state to dark (checked)
        themeSwitch.checked = true;
        console.log('Theme switch initialized');
    }
});
