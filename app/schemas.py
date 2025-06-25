from pydantic import BaseModel, Field, validator
from typing import Optional, List, Union
import re

# Base import model with common validation methods
class CSVImportModel(BaseModel):
    """
    Base model for CSV imports with common validation methods
    """
    @classmethod
    def validate_code(cls, value: str) -> str:
        """Validate a location code (e.g., CAI, LXR)"""
        if not value:
            raise ValueError("Code cannot be empty")
        if not re.match(r'^[A-Z]{3}$', value):
            raise ValueError("Code must be exactly 3 uppercase letters (e.g., CAI, LXR, ASW)")
        return value

    @classmethod
    def validate_numeric(cls, value: Union[str, int, float], field_name: str) -> Union[int, float]:
        """Validate that a value is numeric and positive"""
        try:
            num = float(value)
            if num < 0:
                raise ValueError(f"{field_name} must be positive")
            return num
        except ValueError:
            raise ValueError(f"{field_name} must be a number")

# City import model
class CityImport(CSVImportModel):
    code: str
    name_en: str
    
    @validator('code')
    def validate_city_code(cls, v):
        return cls.validate_code(v)
    
    @validator('name_en')
    def validate_city_name(cls, v):
        if not v or len(v.strip()) == 0:
            raise ValueError("City name cannot be empty")
        return v

# Vehicle import model
class VehicleImport(CSVImportModel):
    name: str
    pax_min: int
    pax_max: int
    
    @validator('name')
    def validate_vehicle_name(cls, v):
        if not v or len(v.strip()) == 0:
            raise ValueError("Vehicle name cannot be empty")
        return v
    
    @validator('pax_min')
    def validate_pax_min(cls, v):
        result = cls.validate_numeric(v, "Minimum passengers")
        return int(result)
    
    @validator('pax_max')
    def validate_pax_max(cls, v, values):
        result = cls.validate_numeric(v, "Maximum passengers")
        pax_max = int(result)
        
        # Check that pax_max is greater than or equal to pax_min
        if 'pax_min' in values and pax_max < values['pax_min']:
            raise ValueError("Maximum passengers must be greater than or equal to minimum passengers")
        
        return pax_max

# Segment template import model
class SegmentImport(CSVImportModel):
    origin_code: str
    dest_code: str
    km: int
    duration_min: int
    
    @validator('origin_code')
    def validate_origin_code(cls, v):
        return cls.validate_code(v)
    
    @validator('dest_code')
    def validate_dest_code(cls, v, values):
        dest_code = cls.validate_code(v)
        
        # Check that origin and destination are different
        if 'origin_code' in values and dest_code == values['origin_code']:
            raise ValueError("Origin and destination cannot be the same")
        
        return dest_code
    
    @validator('km')
    def validate_km(cls, v):
        result = cls.validate_numeric(v, "Distance in kilometers")
        return int(result)
    
    @validator('duration_min')
    def validate_duration(cls, v):
        result = cls.validate_numeric(v, "Duration in minutes")
        return int(result)

# Segment pricing import model
class SegmentPriceImport(CSVImportModel):
    origin_code: str
    dest_code: str
    vehicle_name: str
    net_cost: float
    
    @validator('origin_code')
    def validate_origin_code(cls, v):
        return cls.validate_code(v)
    
    @validator('dest_code')
    def validate_dest_code(cls, v, values):
        dest_code = cls.validate_code(v)
        
        # Check that origin and destination are different
        if 'origin_code' in values and dest_code == values['origin_code']:
            raise ValueError("Origin and destination cannot be the same")
        
        return dest_code
    
    @validator('vehicle_name')
    def validate_vehicle_name(cls, v):
        if not v or len(v.strip()) == 0:
            raise ValueError("Vehicle name cannot be empty")
        return v
    
    @validator('net_cost')
    def validate_net_cost(cls, v):
        return cls.validate_numeric(v, "Net cost")

# Attraction import model
class AttractionImport(CSVImportModel):
    city_code: str
    name_en: str
    net_pp: float
    duration: Optional[int] = 120  # Default 2 hours (120 minutes)
    
    @validator('city_code')
    def validate_city_code(cls, v):
        return cls.validate_code(v)
    
    @validator('name_en')
    def validate_attraction_name(cls, v):
        if not v or len(v.strip()) == 0:
            raise ValueError("Attraction name cannot be empty")
        return v
    
    @validator('net_pp')
    def validate_net_pp(cls, v):
        return cls.validate_numeric(v, "Net cost per person")
    
    @validator('duration')
    def validate_duration(cls, v):
        if v is None:  # Allow None for default value
            return 120
        result = cls.validate_numeric(v, "Duration in minutes")
        return int(result)

# Meal import model
class MealImport(CSVImportModel):
    city_code: str
    name_en: str
    meal_type: Optional[str] = None
    net_pp: float
    
    @validator('city_code')
    def validate_city_code(cls, v):
        return cls.validate_code(v)
    
    @validator('name_en')
    def validate_meal_name(cls, v):
        if not v or len(v.strip()) == 0:
            raise ValueError("Meal name cannot be empty")
        return v
    
    @validator('meal_type')
    def validate_meal_type(cls, v):
        if not v or v.strip() == '':
            return None
        # Convert to title case for consistency
        v_clean = v.strip().title()
        valid_types = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
        if v_clean not in valid_types:
            raise ValueError(f"Meal type must be one of: {', '.join(valid_types)} (case insensitive)")
        return v_clean
    
    @validator('net_pp')
    def validate_net_pp(cls, v):
        return cls.validate_numeric(v, "Net cost per person")

# Service fee import model
class ServiceFeeImport(CSVImportModel):
    name_en: str
    basis: str
    net_cost: float
    
    @validator('name_en')
    def validate_fee_name(cls, v):
        if not v or len(v.strip()) == 0:
            raise ValueError("Service fee name cannot be empty")
        return v
    
    @validator('basis')
    def validate_basis(cls, v):
        # Convert to lowercase and replace spaces with underscores
        v_clean = v.strip().lower().replace(' ', '_')
        valid_bases = ['per_person', 'per_group', 'per_day', 'per_trip', 'fixed']
        if v_clean not in valid_bases:
            raise ValueError(f"Basis must be one of: {', '.join(valid_bases)} (spaces will be converted to underscores)")
        return v_clean
    
    @validator('net_cost')
    def validate_net_cost(cls, v):
        return cls.validate_numeric(v, "Net cost")

# Accommodation import model
class AccommodationImport(CSVImportModel):
    city_code: str
    name_en: str
    category: str  # e.g., 3-star, 4-star, 5-star, Boutique
    net_per_room: float
    breakfast_included: bool = False  # Default to False if not specified
    
    @validator('city_code')
    def validate_city_code(cls, v):
        return cls.validate_code(v)
    
    @validator('name_en')
    def validate_accommodation_name(cls, v):
        if not v or len(v.strip()) == 0:
            raise ValueError("Accommodation name cannot be empty")
        return v
    
    @validator('category')
    def validate_category(cls, v):
        if not v or v.strip() == "":
            raise ValueError("Category cannot be empty")
        # Allow any non-empty category for flexibility
        return v.strip()
    
    @validator('net_per_room')
    def validate_net_per_room(cls, v):
        return cls.validate_numeric(v, "Net cost per room")
    
    @validator('breakfast_included')
    def validate_breakfast_included(cls, v):
        if isinstance(v, str):
            # Convert string values to boolean
            if v.lower() in ('true', 'yes', '1', 't', 'y'):
                return True
            elif v.lower() in ('false', 'no', '0', 'f', 'n'):
                return False
            else:
                raise ValueError("Breakfast included must be a boolean value (true/false, yes/no)")
        return bool(v)  # Convert other types directly

# Response models for validation errors
class ValidationError(BaseModel):
    row: int
    field: str
    message: str

class ValidationResponse(BaseModel):
    is_valid: bool
    errors: List[ValidationError] = []
