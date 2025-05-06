/**
 * Theme switching functionality for the application
 */

// Initialize theme on page load
document.addEventListener('DOMContentLoaded', function() {
    // Apply saved theme or default to dark
    const savedTheme = getCurrentTheme();
    applyTheme(savedTheme || 'dark');
    
    // Set initial toggle state
    const themeSwitch = document.getElementById('themeSwitch');
    if (themeSwitch) {
        themeSwitch.checked = savedTheme === 'light';
    }
});

/**
 * Toggle between light and dark themes
 */
function toggleTheme() {
    const currentTheme = getCurrentTheme();
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    applyTheme(newTheme);
    saveTheme(newTheme);
}

/**
 * Get the current theme from localStorage
 * @returns {string} The current theme ('light' or 'dark')
 */
function getCurrentTheme() {
    return localStorage.getItem('theme');
}

/**
 * Apply the specified theme to the document
 * @param {string} theme - The theme to apply ('light' or 'dark')
 */
function applyTheme(theme) {
    document.documentElement.setAttribute('data-bs-theme', theme);
    updateThemeIcons(theme);
}

/**
 * Save the theme preference to localStorage
 * @param {string} theme - The theme to save ('light' or 'dark')
 */
function saveTheme(theme) {
    localStorage.setItem('theme', theme);
}

/**
 * Update theme icons based on the current theme
 * @param {string} theme - The current theme ('light' or 'dark')
 */
function updateThemeIcons(theme) {
    const lightIcons = document.querySelectorAll('.theme-icon-light');
    const darkIcons = document.querySelectorAll('.theme-icon-dark');
    
    if (theme === 'light') {
        lightIcons.forEach(icon => icon.style.display = 'none');
        darkIcons.forEach(icon => icon.style.display = 'inline-block');
    } else {
        lightIcons.forEach(icon => icon.style.display = 'inline-block');
        darkIcons.forEach(icon => icon.style.display = 'none');
    }
}