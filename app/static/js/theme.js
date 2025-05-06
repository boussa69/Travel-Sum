/**
 * Theme switcher functionality - COMPLETELY REWRITTEN
 * 
 * This version uses a much simpler approach with direct click handlers
 * and debugging logs to troubleshoot theme switching issues.
 */

// Immediately execute to setup theme
(function() {
    console.log('Theme.js: Script loaded');
    
    // Apply initial theme on page load
    document.addEventListener('DOMContentLoaded', function() {
        console.log('Theme.js: DOM loaded');
        applyTheme();
        setupThemeSwitch();
    });
    
    // Function to determine and apply the current theme
    function applyTheme() {
        try {
            // Get saved theme or system preference
            const savedTheme = localStorage.getItem('theme');
            const prefersDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
            
            console.log('Theme.js: Current saved theme:', savedTheme);
            console.log('Theme.js: System prefers dark mode:', prefersDarkMode);
            
            // Determine which theme to use
            let currentTheme;
            if (savedTheme === 'dark' || (savedTheme === null && prefersDarkMode)) {
                currentTheme = 'dark';
            } else {
                currentTheme = 'light';
            }
            
            // Apply theme to document
            document.documentElement.setAttribute('data-bs-theme', currentTheme);
            localStorage.setItem('theme', currentTheme);
            
            // Update theme switch if it exists
            const themeSwitch = document.getElementById('themeSwitch');
            if (themeSwitch) {
                themeSwitch.checked = (currentTheme === 'dark');
            }
            
            console.log('Theme.js: Applied theme:', currentTheme);
        } catch (error) {
            console.error('Theme.js: Error applying theme -', error.message);
        }
    }
    
    // Function to set up the theme switch
    function setupThemeSwitch() {
        try {
            const themeSwitch = document.getElementById('themeSwitch');
            if (!themeSwitch) {
                console.log('Theme.js: No theme switch found on this page');
                return;
            }
            
            console.log('Theme.js: Found theme switch, setting up listeners');
            
            // Initialize switch state based on current theme
            const currentTheme = localStorage.getItem('theme') || 'light';
            themeSwitch.checked = (currentTheme === 'dark');
            
            // Remove any existing handlers to avoid duplicates
            themeSwitch.removeEventListener('change', handleSwitchChange);
            themeSwitch.removeEventListener('click', handleSwitchClick);
            
            // Add click and change handlers
            themeSwitch.addEventListener('change', handleSwitchChange);
            themeSwitch.addEventListener('click', handleSwitchClick);
            
            console.log('Theme.js: Theme switch initialized');
        } catch (error) {
            console.error('Theme.js: Error setting up theme switch -', error.message);
        }
    }

    // Handlers for theme switch events
    function handleSwitchChange(e) {
        console.log('Theme.js: Switch change event detected, new state:', e.target.checked);
        toggleTheme();
    }
    
    function handleSwitchClick(e) {
        console.log('Theme.js: Switch click event detected');
        // The change event will handle the actual toggle
    }
    
    // Public functions that can be called from anywhere
    window.toggleTheme = function() {
        try {
            const currentTheme = localStorage.getItem('theme') || 'light';
            const newTheme = (currentTheme === 'light') ? 'dark' : 'light';
            
            console.log('Theme.js: Toggling theme from', currentTheme, 'to', newTheme);
            
            // Set the new theme
            document.documentElement.setAttribute('data-bs-theme', newTheme);
            localStorage.setItem('theme', newTheme);
            
            // Update any theme switch on the page
            const themeSwitch = document.getElementById('themeSwitch');
            if (themeSwitch) {
                themeSwitch.checked = (newTheme === 'dark');
            }
            
            console.log('Theme.js: Theme toggled to', newTheme);
            return newTheme;
        } catch (error) {
            console.error('Theme.js: Error toggling theme -', error.message);
        }
    };
    
    window.setThemeDark = function() {
        document.documentElement.setAttribute('data-bs-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        const themeSwitch = document.getElementById('themeSwitch');
        if (themeSwitch) themeSwitch.checked = true;
        console.log('Theme.js: Explicitly set to dark theme');
    };
    
    window.setThemeLight = function() {
        document.documentElement.setAttribute('data-bs-theme', 'light');
        localStorage.setItem('theme', 'light');
        const themeSwitch = document.getElementById('themeSwitch');
        if (themeSwitch) themeSwitch.checked = false;
        console.log('Theme.js: Explicitly set to light theme');
    };
})();
