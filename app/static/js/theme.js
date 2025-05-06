// Theme switcher functionality

const THEME_STORAGE_KEY = 'travelsum-theme';
const DEFAULT_THEME = 'dark';

// Function to toggle between light and dark themes
function toggleTheme() {
    const currentTheme = getCurrentTheme();
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    applyTheme(newTheme);
    saveTheme(newTheme);
    
    return newTheme;
}

// Function to get the current theme
function getCurrentTheme() {
    return localStorage.getItem(THEME_STORAGE_KEY) || DEFAULT_THEME;
}

// Function to apply the theme to the document
function applyTheme(theme) {
    document.documentElement.setAttribute('data-bs-theme', theme);
    
    // Update the theme switch if it exists
    const themeSwitch = document.getElementById('themeSwitch');
    if (themeSwitch) {
        themeSwitch.checked = theme === 'light';
    }
    
    // Update icon visibility
    updateThemeIcons(theme);
}

// Function to save the theme preference
function saveTheme(theme) {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
}

// Function to update theme icons visibility
function updateThemeIcons(theme) {
    const lightIcons = document.querySelectorAll('.theme-icon-light');
    const darkIcons = document.querySelectorAll('.theme-icon-dark');
    
    if (theme === 'dark') {
        lightIcons.forEach(icon => icon.style.display = 'inline-block');
        darkIcons.forEach(icon => icon.style.display = 'none');
    } else {
        lightIcons.forEach(icon => icon.style.display = 'none');
        darkIcons.forEach(icon => icon.style.display = 'inline-block');
    }
}

// Initialize theme on page load
document.addEventListener('DOMContentLoaded', function() {
    const savedTheme = getCurrentTheme();
    applyTheme(savedTheme);
    
    // Initialize feather icons if available
    if (typeof feather !== 'undefined') {
        feather.replace();
    }
});

// Expose the toggle function to the window object
window.toggleTheme = toggleTheme;