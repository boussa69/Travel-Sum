# Enhanced validation utilities for production readiness
from typing import Dict, Any, List, Optional
from datetime import datetime, date
import re

def validate_quote_data(data: Dict[str, Any]) -> tuple[bool, List[str]]:
    """Comprehensive quote validation with detailed error messages"""
    errors = []
    
    # Customer validation
    if not data.get('customer_name', '').strip():
        errors.append("Customer name is required")
    elif len(data['customer_name']) < 2:
        errors.append("Customer name must be at least 2 characters")
    
    # Passenger count validation
    pax_count = data.get('pax_count', 0)
    if not isinstance(pax_count, int) or pax_count < 1:
        errors.append("Passenger count must be at least 1")
    elif pax_count > 50:
        errors.append("Passenger count cannot exceed 50")
    
    # Date validation
    travel_date = data.get('travel_date')
    if not travel_date:
        errors.append("Travel date is required")
    else:
        try:
            if isinstance(travel_date, str):
                travel_date = datetime.strptime(travel_date, '%Y-%m-%d').date()
            
            if travel_date < date.today():
                errors.append("Travel date cannot be in the past")
            elif travel_date > date(date.today().year + 2, 12, 31):
                errors.append("Travel date cannot be more than 2 years in advance")
        except ValueError:
            errors.append("Invalid travel date format")
    
    # Location validation
    pickup_city = data.get('pickup_city_id')
    dropoff_city = data.get('dropoff_city_id')
    
    if not pickup_city:
        errors.append("Pickup city is required")
    if not dropoff_city:
        errors.append("Drop-off city is required")
    
    pickup_location = data.get('pickup_location', '').strip()
    dropoff_location = data.get('dropoff_location', '').strip()
    
    if not pickup_location:
        errors.append("Pickup location is required")
    elif len(pickup_location) < 3:
        errors.append("Pickup location must be at least 3 characters")
    
    if not dropoff_location:
        errors.append("Drop-off location is required")
    elif len(dropoff_location) < 3:
        errors.append("Drop-off location must be at least 3 characters")
    
    # Vehicle validation
    vehicle_type_id = data.get('vehicle_type_id')
    if not vehicle_type_id:
        errors.append("Vehicle type is required")
    
    return len(errors) == 0, errors

def validate_email(email: str) -> bool:
    """Validate email format"""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None

def validate_phone(phone: str) -> bool:
    """Validate phone number (international format)"""
    # Remove spaces, dashes, parentheses
    cleaned = re.sub(r'[^\d+]', '', phone)
    
    # Must start with + and have 7-15 digits
    pattern = r'^\+[1-9]\d{6,14}$'
    return re.match(pattern, cleaned) is not None

def validate_currency_amount(amount: Any) -> tuple[bool, Optional[float]]:
    """Validate and convert currency amount"""
    try:
        if isinstance(amount, str):
            # Remove currency symbols and whitespace
            cleaned = re.sub(r'[€$£¥,\s]', '', amount)
            amount = float(cleaned)
        
        if amount < 0:
            return False, None
        
        if amount > 1_000_000:  # Max quote value
            return False, None
        
        return True, round(amount, 2)
    except (ValueError, TypeError):
        return False, None

def sanitize_text_input(text: str, max_length: int = 1000) -> str:
    """Sanitize text input for security"""
    if not text:
        return ""
    
    # Remove potentially dangerous characters
    sanitized = re.sub(r'[<>"\'\`]', '', str(text))
    
    # Limit length
    return sanitized[:max_length].strip()