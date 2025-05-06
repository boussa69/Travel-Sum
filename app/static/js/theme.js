/**
 * Theme switcher functionality - COMPLETELY REWRITTEN
 * 
 * A simple and direct implementation of theme switching
 */

// Simple theme switcher module
window.ThemeSwitcher = (function() {
    console.log('Theme.js: Initializing theme switcher');
    
    // Read current theme or use default
    let currentTheme = localStorage.getItem('theme') || 'dark';
    console.log('Theme.js: Saved theme:', currentTheme);
    
    // Check system preference
    const prefersDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    console.log('Theme.js: System prefers dark mode:', prefersDarkMode);
    
    // If no saved preference, use system preference
    if (!localStorage.getItem('theme')) {
        currentTheme = prefersDarkMode ? 'dark' : 'light';
    }
    
    // Apply theme immediately
    console.log('Theme.js: Theme set to', currentTheme);
    document.documentElement.setAttribute('data-bs-theme', currentTheme);
    
    // Initialize the switch when DOM is ready
    document.addEventListener('DOMContentLoaded', initThemeSwitch);
    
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
