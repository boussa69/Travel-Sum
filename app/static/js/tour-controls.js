/**
 * Tour Controls - Handles city and segment adding functionality
 */

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Set up event listeners for city and segment controls
    setupCityControls();
});

/**
 * Set up the controls for adding cities to the tour
 */
function setupCityControls() {
    const addCityButton = document.getElementById('addCityButton');
    if (!addCityButton) return;
    
    // Get form elements
    const citySelect = document.getElementById('cityCodeSelect');
    const daysInput = document.getElementById('daysInput');
    const nightsInput = document.getElementById('nightsInput');
    const clientHotelCheck = document.getElementById('clientHotelCheck');
    
    // Add click event handler
    addCityButton.addEventListener('click', function() {
        // Validate inputs
        if (!citySelect.value) {
            alert('Please select a city');
            return;
        }
        
        const days = parseInt(daysInput.value);
        const nights = parseInt(nightsInput.value);
        
        if (isNaN(days) || days < 1) {
            alert('Days must be at least 1');
            return;
        }
        
        if (isNaN(nights) || nights < 0) {
            alert('Nights cannot be negative');
            return;
        }
        
        const clientHotel = clientHotelCheck.checked;
        
        // Get the tour ID
        const tourId = window.tourId;
        if (!tourId) {
            alert('Error: Tour ID not found');
            return;
        }
        
        // Make API call to add the city
        fetch(`/api/v1/tours/${tourId}/cities`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                city_code: citySelect.value,
                days: days,
                nights: nights,
                client_hotel: clientHotel
            })
        })
        .then(response => {
            if (!response.ok) {
                return response.text().then(text => {
                    throw new Error(`Server error: ${text}`);
                });
            }
            return response.json();
        })
        .then(data => {
            console.log('City added successfully:', data);
            
            // Dispatch a custom event for map updates
            document.dispatchEvent(new CustomEvent('citiesUpdated', {
                detail: {
                    cityCode: citySelect.value,
                    cityName: citySelect.options[citySelect.selectedIndex].text.split(',')[0].trim()
                }
            }));
            
            // Show success message and reload
            alert('City added successfully!');
            window.location.reload();
        })
        .catch(error => {
            console.error('Error adding city:', error);
            alert('Error adding city. Please try again.');
        });
    });
    
    // Handle the client hotel checkbox (auto-set nights to 0)
    clientHotelCheck.addEventListener('change', function() {
        if (this.checked) {
            nightsInput.value = 0;
            nightsInput.disabled = true;
        } else {
            nightsInput.disabled = false;
        }
    });
}
