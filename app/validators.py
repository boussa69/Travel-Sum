"""
Data validation utilities for CSV import and export operations.

This module provides validation classes and functions to ensure data integrity
during import and export operations.
"""
from typing import Dict, List, Type, Any, Callable, Optional, Union
from datetime import date, datetime
import re


class ValidationError(Exception):
    """Exception raised for validation errors during data import/export."""
    def __init__(self, message: str, row_number: Optional[int] = None, field: Optional[str] = None):
        self.message = message
        self.row_number = row_number
        self.field = field
        
        formatted_msg = message
        if row_number is not None:
            formatted_msg = f"Row {row_number}: {formatted_msg}"
        if field is not None:
            formatted_msg = f"{formatted_msg} (Field: {field})"
            
        super().__init__(formatted_msg)


class ImportSummary:
    """Summary of an import operation with statistics and error information."""
    def __init__(self):
        self.total_rows = 0
        self.successful_rows = 0
        self.updated_rows = 0
        self.failed_rows = 0
        self.errors: List[Dict[str, Any]] = []
        self.warnings: List[Dict[str, Any]] = []
    
    def add_error(self, message: str, row_number: Optional[int] = None, field: Optional[str] = None, 
                  row_data: Optional[Dict[str, Any]] = None):
        """Add an error to the summary."""
        self.errors.append({
            "message": message,
            "row_number": row_number,
            "field": field,
            "row_data": row_data
        })
        if row_number is not None:
            self.failed_rows += 1
    
    def add_warning(self, message: str, row_number: Optional[int] = None, field: Optional[str] = None,
                    row_data: Optional[Dict[str, Any]] = None):
        """Add a warning to the summary."""
        self.warnings.append({
            "message": message,
            "row_number": row_number,
            "field": field,
            "row_data": row_data
        })
    
    def record_success(self, is_update: bool = False):
        """Record a successful row import."""
        self.total_rows += 1
        self.successful_rows += 1
        if is_update:
            self.updated_rows += 1
    
    def record_failure(self):
        """Record a failed row import."""
        self.total_rows += 1
        self.failed_rows += 1
    
    @property
    def success_rate(self) -> float:
        """Calculate the success rate of the import operation."""
        if self.total_rows == 0:
            return 0.0
        return float(self.successful_rows) / self.total_rows
    
    def __str__(self) -> str:
        """String representation of the import summary."""
        return (
            f"Import Summary: {self.successful_rows}/{self.total_rows} rows successful "
            f"({self.success_rate:.1%}), {self.updated_rows} updated, {self.failed_rows} failed, "
            f"{len(self.errors)} errors, {len(self.warnings)} warnings"
        )


class FieldValidator:
    """Validator for a single field in a CSV row."""
    def __init__(self, field_name: str, required: bool = True, 
                 default: Any = None, validators: List[Callable[[str], Any]] = None):
        self.field_name = field_name
        self.required = required
        self.default = default
        self.validators = validators or []
    
    def validate(self, value: Optional[str], row_number: int) -> Any:
        """
        Validate a field value.
        
        Args:
            value: The value to validate
            row_number: The row number for error reporting
            
        Returns:
            The validated and possibly converted value
            
        Raises:
            ValidationError: If validation fails
        """
        # Handle empty values
        if value is None or value.strip() == "":
            if self.required:
                raise ValidationError(f"Required field '{self.field_name}' is missing or empty", 
                                     row_number, self.field_name)
            return self.default
        
        # Apply all validators
        result = value.strip()
        for validator in self.validators:
            try:
                result = validator(result)
            except Exception as e:
                raise ValidationError(f"Validation failed: {str(e)}", 
                                     row_number, self.field_name)
        
        return result


class RowValidator:
    """Validator for an entire row in a CSV file."""
    def __init__(self, field_validators: Dict[str, FieldValidator]):
        self.field_validators = field_validators
    
    def validate(self, row: Dict[str, str], row_number: int) -> Dict[str, Any]:
        """
        Validate an entire row of data.
        
        Args:
            row: The row data as a dictionary
            row_number: The row number for error reporting
            
        Returns:
            A dictionary of validated and converted values
            
        Raises:
            ValidationError: If validation fails for any field
        """
        validated_row = {}
        
        # Check for required fields
        for field_name, validator in self.field_validators.items():
            value = row.get(field_name, "")
            validated_row[field_name] = validator.validate(value, row_number)
        
        return validated_row


class ImportValidator:
    """Validator for an entire CSV import operation."""
    def __init__(self, row_validator: RowValidator, 
                 cross_row_validators: List[Callable[[List[Dict[str, Any]]], None]] = None):
        self.row_validator = row_validator
        self.cross_row_validators = cross_row_validators or []
    
    def validate_rows(self, rows: List[Dict[str, str]]) -> List[Dict[str, Any]]:
        """
        Validate all rows in a CSV file.
        
        Args:
            rows: List of row dictionaries from the CSV
            
        Returns:
            List of validated and converted row dictionaries
            
        Raises:
            ValidationError: If validation fails
        """
        validated_rows = []
        import_summary = ImportSummary()
        
        # Validate each row
        for i, row in enumerate(rows, 1):  # Start from 1 for human-readable row numbers
            try:
                validated_row = self.row_validator.validate(row, i)
                validated_rows.append(validated_row)
                import_summary.record_success()
            except ValidationError as e:
                import_summary.add_error(e.message, i, e.field, row)
                import_summary.record_failure()
        
        # Apply cross-row validations
        for validator in self.cross_row_validators:
            try:
                validator(validated_rows)
            except ValidationError as e:
                import_summary.add_error(e.message)
        
        # If there are any errors, we should not proceed
        if import_summary.failed_rows > 0:
            error_summary = "\n".join([f"  - {e['message']}" for e in import_summary.errors[:5]])
            if len(import_summary.errors) > 5:
                error_summary += f"\n  - ... and {len(import_summary.errors) - 5} more errors"
            
            raise ValidationError(
                f"Import validation failed with {import_summary.failed_rows} errors:\n{error_summary}"
            )
        
        return validated_rows


# Helper functions for validators
def to_int(value: str) -> int:
    """Convert a string to an integer."""
    return int(value)

def to_float(value: str) -> float:
    """Convert a string to a float."""
    return float(value)

def to_bool(value: str) -> bool:
    """Convert various string representations to boolean."""
    lower_value = value.lower()
    if lower_value in ('true', 'yes', 'y', '1', 't'):
        return True
    elif lower_value in ('false', 'no', 'n', '0', 'f'):
        return False
    raise ValueError(f"Cannot convert '{value}' to boolean")

def to_date(format_str: str = "%Y-%m-%d") -> Callable[[str], date]:
    """Create a validator that parses dates in the specified format."""
    def _validate(value: str) -> date:
        return datetime.strptime(value, format_str).date()
    return _validate

def is_email(value: str) -> str:
    """Validate that a string is an email address."""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    if not re.match(pattern, value):
        raise ValueError(f"'{value}' is not a valid email address")
    return value

def min_length(length: int) -> Callable[[str], str]:
    """Create a validator that checks minimum string length."""
    def _validate(value: str) -> str:
        if len(value) < length:
            raise ValueError(f"Value must be at least {length} characters long")
        return value
    return _validate

def max_length(length: int) -> Callable[[str], str]:
    """Create a validator that checks maximum string length."""
    def _validate(value: str) -> str:
        if len(value) > length:
            raise ValueError(f"Value must be at most {length} characters long")
        return value
    return _validate

def range_check(min_val: Union[int, float], max_val: Union[int, float]) -> Callable[[Union[int, float]], Union[int, float]]:
    """Create a validator that checks if a number is within a range."""
    def _validate(value: Union[int, float]) -> Union[int, float]:
        if value < min_val or value > max_val:
            raise ValueError(f"Value must be between {min_val} and {max_val}")
        return value
    return _validate

def in_list(valid_values: List[Any]) -> Callable[[Any], Any]:
    """Create a validator that checks if a value is in a list of valid values."""
    def _validate(value: Any) -> Any:
        if value not in valid_values:
            raise ValueError(f"Value must be one of: {', '.join(str(v) for v in valid_values)}")
        return value
    return _validate

def matches_pattern(pattern: str) -> Callable[[str], str]:
    """Create a validator that checks if a string matches a regex pattern."""
    compiled_pattern = re.compile(pattern)
    def _validate(value: str) -> str:
        if not compiled_pattern.match(value):
            raise ValueError(f"Value does not match required pattern")
        return value
    return _validate


# Create specific validators for each data type
def create_city_validator() -> RowValidator:
    """Create a validator for city data."""
    return RowValidator({
        'code': FieldValidator('code', required=True, validators=[
            min_length(2), max_length(6), matches_pattern(r'^[A-Z]{3,6}$')
        ]),
        'name_en': FieldValidator('name_en', required=True, validators=[
            min_length(2), max_length(100)
        ])
    })

def create_vehicle_validator() -> RowValidator:
    """Create a validator for vehicle data."""
    return RowValidator({
        'name': FieldValidator('name', required=True, validators=[
            min_length(2), max_length(100)
        ]),
        'pax_min': FieldValidator('pax_min', required=True, validators=[
            to_int, range_check(1, 100)
        ]),
        'pax_max': FieldValidator('pax_max', required=True, validators=[
            to_int, range_check(1, 100)
        ])
    })

def create_segment_validator() -> RowValidator:
    """Create a validator for segment data."""
    return RowValidator({
        'origin_code': FieldValidator('origin_code', required=True, validators=[
            min_length(2), max_length(6), matches_pattern(r'^[A-Z]{3,6}$')
        ]),
        'dest_code': FieldValidator('dest_code', required=True, validators=[
            min_length(2), max_length(6), matches_pattern(r'^[A-Z]{3,6}$')
        ]),
        'km': FieldValidator('km', required=True, validators=[
            to_int, range_check(0, 10000)
        ]),
        'duration_min': FieldValidator('duration_min', required=True, validators=[
            to_int, range_check(1, 1440)  # Max 24 hours
        ])
    })

def create_segment_price_validator() -> RowValidator:
    """Create a validator for segment price data."""
    return RowValidator({
        'origin_code': FieldValidator('origin_code', required=True, validators=[
            min_length(2), max_length(6), matches_pattern(r'^[A-Z]{3,6}$')
        ]),
        'dest_code': FieldValidator('dest_code', required=True, validators=[
            min_length(2), max_length(6), matches_pattern(r'^[A-Z]{3,6}$')
        ]),
        'vehicle_name': FieldValidator('vehicle_name', required=True, validators=[
            min_length(2), max_length(100)
        ]),
        'net_cost': FieldValidator('net_cost', required=True, validators=[
            to_float, range_check(0.01, 100000)
        ])
    })

def create_attraction_validator() -> RowValidator:
    """Create a validator for attraction data."""
    return RowValidator({
        'city_code': FieldValidator('city_code', required=True, validators=[
            min_length(2), max_length(6), matches_pattern(r'^[A-Z]{3,6}$')
        ]),
        'name_en': FieldValidator('name_en', required=True, validators=[
            min_length(2), max_length(100)
        ]),
        'net_pp': FieldValidator('net_pp', required=True, validators=[
            to_float, range_check(0.01, 10000)
        ]),
        'duration': FieldValidator('duration', required=False, default=120, validators=[
            to_int, range_check(1, 1440)  # Max 24 hours
        ])
    })

def create_service_fee_validator() -> RowValidator:
    """Create a validator for service fee data."""
    return RowValidator({
        'name_en': FieldValidator('name_en', required=True, validators=[
            min_length(2), max_length(100)
        ]),
        'basis': FieldValidator('basis', required=True, validators=[
            in_list(['per_person', 'per_group'])
        ]),
        'net_cost': FieldValidator('net_cost', required=True, validators=[
            to_float, range_check(0.01, 10000)
        ])
    })

def create_meal_validator() -> RowValidator:
    """Create a validator for meal data."""
    return RowValidator({
        'city_code': FieldValidator('city_code', required=True, validators=[
            min_length(2), max_length(6), matches_pattern(r'^[A-Z]{3,6}$')
        ]),
        'name_en': FieldValidator('name_en', required=True, validators=[
            min_length(2), max_length(100)
        ]),
        'net_pp': FieldValidator('net_pp', required=True, validators=[
            to_float, range_check(0.01, 1000)
        ]),
        'meal_type': FieldValidator('meal_type', required=False, default=None, validators=[
            lambda x: in_list(['Breakfast', 'Lunch', 'Dinner', 'Snack'])(x) if x else None
        ])
    })

def create_accommodation_validator() -> RowValidator:
    """Create a validator for accommodation data."""
    return RowValidator({
        'city_code': FieldValidator('city_code', required=True, validators=[
            min_length(2), max_length(6), matches_pattern(r'^[A-Z]{3,6}$')
        ]),
        'name_en': FieldValidator('name_en', required=True, validators=[
            min_length(2), max_length(100)
        ]),
        'category': FieldValidator('category', required=True, validators=[
            min_length(2), max_length(50)
        ]),
        'net_per_room': FieldValidator('net_per_room', required=True, validators=[
            to_float, range_check(0.01, 10000)
        ]),
        'breakfast_included': FieldValidator('breakfast_included', required=False, default=False, validators=[
            to_bool
        ])
    })