/**
 * Theme switcher functionality
 * Applies theme based on localStorage or system preference
 * Works with or without a theme switch element in the page
 */

// Global setTheme function that can be called from any page
function setTheme(darkMode) {
    if (darkMode) {
        document.documentElement.setAttribute('data-bs-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        const themeSwitch = document.getElementById('themeSwitch');
        if (themeSwitch) themeSwitch.checked = true;
    } else {
        document.documentElement.setAttribute('data-bs-theme', 'light');
        localStorage.setItem('theme', 'light');
        const themeSwitch = document.getElementById('themeSwitch');
        if (themeSwitch) themeSwitch.checked = false;
    }
    console.log('Theme.js: Theme set to', darkMode ? 'dark' : 'light');
}

// Global toggle function that can be called directly
function toggleTheme() {
    const currentTheme = localStorage.getItem('theme') || 'light';
    setTheme(currentTheme === 'light');
}

// Execute immediately when loaded
(function() {
    // Run when DOM content is loaded
    document.addEventListener('DOMContentLoaded', function() {
        console.log('Theme.js: Initializing theme switcher');
        initTheme();
    });

    function initTheme() {
        try {
            // Find theme switch in the page (may not exist in all pages)
            const themeSwitch = document.getElementById('themeSwitch');
            
            // Get saved theme or system preference
            const savedTheme = localStorage.getItem('theme');
            const prefersDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
            
            console.log('Theme.js: Saved theme:', savedTheme);
            console.log('Theme.js: System prefers dark mode:', prefersDarkMode);
            
            // Apply theme based on saved preference or system default
            if (savedTheme === 'dark') {
                setTheme(true);
            } else if (savedTheme === 'light') {
                setTheme(false);
            } else {
                setTheme(prefersDarkMode);
            }
            
            // If switch not present, we're done
            if (!themeSwitch) {
                console.log('Theme.js: Theme switch element not found, using saved theme only');
                return;
            }
    
            // If we get here, we have a theme switch element
            console.log('Theme.js: Found theme switch element');
            
            // Add event listener for changes
            themeSwitch.addEventListener('change', function() {
                console.log('Theme.js: Switch toggled to', this.checked ? 'dark' : 'light');
                setTheme(this.checked);
            });
            
            // Also add a direct click handler to ensure it works
            themeSwitch.addEventListener('click', function() {
                console.log('Theme.js: Switch clicked');
                // Will be handled by change event
            });
            
            // Add click handlers to the parent label as well to ensure it works
            const themeSwitchLabel = document.querySelector('label[for="themeSwitch"]');
            if (themeSwitchLabel) {
                themeSwitchLabel.addEventListener('click', function(e) {
                    // Don't propagate since the label already handles toggling the checkbox
                    e.stopPropagation();
                });
            }
            
            console.log('Theme.js: Theme switcher initialized');
        } catch (error) {
            console.log('Theme.js: Error initializing theme - ', error.message);
        }
    }
})();
