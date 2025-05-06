/**
 * Theme switcher functionality - COMPLETELY REWRITTEN
 * 
 * A simple and direct implementation of theme switching
 */

// Simple theme switcher module
window.ThemeSwitcher = (function() {
    console.log('Theme.js: Initializing theme switcher');
    
    // Force dark theme as default and check for saved preference
    let currentTheme = 'dark';
    if (localStorage.getItem('theme')) {
        // Only use localStorage value if explicitly set
        currentTheme = localStorage.getItem('theme');
    } else {
        // Set dark as default
        localStorage.setItem('theme', 'dark');
    }
    
    console.log('Theme.js: Using theme:', currentTheme);
    
    // Apply theme immediately and force it to be honored
    document.documentElement.setAttribute('data-bs-theme', currentTheme);
    
    // Initialize the switch when DOM is ready
    document.addEventListener('DOMContentLoaded', function() {
        // Make sure the HTML element has the right theme
        document.documentElement.setAttribute('data-bs-theme', currentTheme);
        initThemeSwitch();
    });
    
    // Public methods
    return {
        toggle: toggleTheme,
        setDark: () => setTheme('dark'),
        setLight: () => setTheme('light')
    };
    
    // Initialize theme switch element
    function initThemeSwitch() {
        const themeSwitch = document.getElementById('themeSwitch');
        if (!themeSwitch) return;
        
        console.log('Theme.js: Found theme switch element');
        
        // Set initial state
        themeSwitch.checked = currentTheme === 'dark';
        
        // The click handler is set directly in HTML via onclick="window.toggleTheme(); return false;"
        console.log('Theme.js: Theme switcher initialized');
    }
    
    // Set specific theme
    function setTheme(theme) {
        currentTheme = theme;
        document.documentElement.setAttribute('data-bs-theme', theme);
        localStorage.setItem('theme', theme);
        
        // Update switch if it exists
        const themeSwitch = document.getElementById('themeSwitch');
        if (themeSwitch) {
            themeSwitch.checked = theme === 'dark';
        }
        
        console.log('Theme.js: Theme set to', theme);
    }
    
    // Toggle between themes
    function toggleTheme() {
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        setTheme(newTheme);
        return newTheme;
    }
})();

// Expose toggle function globally for onclick handlers
window.toggleTheme = function() {
    return window.ThemeSwitcher.toggle();
};
