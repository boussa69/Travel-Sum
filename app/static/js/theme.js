/**
 * Theme switcher functionality
 */

// Execute immediately when loaded
(function() {
    document.addEventListener('DOMContentLoaded', function() {
        console.log('Theme.js: Initializing theme switcher');
        initTheme();
    });

    function initTheme() {
        // Find theme switch in the page
        const themeSwitch = document.getElementById('themeSwitch');
        
        if (!themeSwitch) {
            console.error('Theme.js: Theme switch element not found');
            return;
        }

        console.log('Theme.js: Found theme switch element');
        
        // Function to toggle theme
        function setTheme(darkMode) {
            if (darkMode) {
                document.documentElement.setAttribute('data-bs-theme', 'dark');
                localStorage.setItem('theme', 'dark');
            } else {
                document.documentElement.setAttribute('data-bs-theme', 'light');
                localStorage.setItem('theme', 'light');
            }
            console.log('Theme.js: Theme set to', darkMode ? 'dark' : 'light');
        }

        // Set initial state
        const savedTheme = localStorage.getItem('theme');
        const prefersDarkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
        
        console.log('Theme.js: Saved theme:', savedTheme);
        console.log('Theme.js: System prefers dark mode:', prefersDarkMode);
        
        // Set checkbox state and theme
        if (savedTheme === 'dark') {
            themeSwitch.checked = true;
            setTheme(true);
        } else if (savedTheme === 'light') {
            themeSwitch.checked = false;
            setTheme(false);
        } else {
            // No preference saved, use system preference
            themeSwitch.checked = prefersDarkMode;
            setTheme(prefersDarkMode);
        }
        
        // Add event listener for changes
        themeSwitch.addEventListener('change', function() {
            console.log('Theme.js: Switch toggled to', this.checked ? 'dark' : 'light');
            setTheme(this.checked);
        });
        
        console.log('Theme.js: Theme switcher initialized');
    }
})();
