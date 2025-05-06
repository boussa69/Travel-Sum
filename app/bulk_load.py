import csv, sys
import logging
from typing import Dict, List, Any, Optional, Type, Callable
from sqlmodel import Session, select, SQLModel
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.database import engine
from app.models import (
    City, VehicleType, SegmentTemplate, SegmentVehiclePrice,
    Attraction, ServiceFee, Meal, Accommodation
)
from app.validators import (
    ValidationError, ImportSummary, 
    create_city_validator, create_vehicle_validator, 
    create_segment_validator, create_segment_price_validator,
    create_attraction_validator, create_service_fee_validator,
    create_meal_validator, create_accommodation_validator
)

# Configure logging
logger = logging.getLogger(__name__)

def city_lookup(session):
    """Return a dictionary mapping city codes to city IDs"""
    return {c.code: c.id for c in session.exec(select(City)).all()}

def vehicle_lookup(session):
    """Return a dictionary mapping vehicle names to vehicle IDs"""
    return {v.name: v.id for v in session.exec(select(VehicleType)).all()}

def load_csv(file, fn, validator_factory=None, skip_validation=False):
    """
    Load data from a CSV file using the provided function
    
    Args:
        file: Path to the CSV file
        fn: Function to process the data
        validator_factory: Optional function to create a validator for the data
        skip_validation: If True, skip validation (not recommended)
        
    Returns:
        ImportSummary object with import statistics
    """
    summary = ImportSummary()
    
    try:
        with open(file, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            rows = list(reader)
            
            # Validate data if validator is provided and validation is not skipped
            validated_rows = rows
            if validator_factory and not skip_validation:
                try:
                    validator = validator_factory()
                    validated_rows = validator.validate(rows)
                    logger.info(f"Validated {len(validated_rows)} rows from {file}")
                except ValidationError as e:
                    logger.error(f"Validation error in {file}: {str(e)}")
                    print(f"✗ Validation error in {file}: {str(e)}")
                    summary.add_error(str(e))
                    return summary
            
            # Process the data in a transaction
            with Session(engine) as s:
                try:
                    # Start transaction
                    result_summary = fn(validated_rows, s, summary)
                    s.commit()
                    logger.info(f"Successfully imported {summary.successful_rows} rows from {file}")
                    print(f"✓ {file} - {summary}")
                except SQLAlchemyError as e:
                    s.rollback()
                    error_msg = f"Database error in {file}: {str(e)}"
                    logger.error(error_msg)
                    print(f"✗ {error_msg}")
                    summary.add_error(error_msg)
                except Exception as e:
                    s.rollback()
                    error_msg = f"Error processing {file}: {str(e)}"
                    logger.error(error_msg)
                    print(f"✗ {error_msg}")
                    summary.add_error(error_msg)
    except FileNotFoundError:
        logger.warning(f"File not found: {file}")
        print(f"· {file} not found — skipped")
        summary.add_warning(f"File not found: {file}")
    except Exception as e:
        error_msg = f"Error loading {file}: {str(e)}"
        logger.error(error_msg)
        print(f"✗ {error_msg}")
        summary.add_error(error_msg)
        
    return summary

def import_cities(rows, s, summary):
    """
    Import city data from CSV
    
    Args:
        rows: List of validated row dictionaries
        s: SQLModel session
        summary: ImportSummary object to track progress
        
    Returns:
        Updated ImportSummary
    """
    for i, r in enumerate(rows, 1):
        try:
            # Check if city with this code already exists
            existing = s.exec(select(City).where(City.code == r['code'])).first()
            
            if existing:
                # Update existing city
                existing.name_en = r['name_en']
                summary.record_success(is_update=True)
                logger.debug(f"Updated city: {r['code']}")
            else:
                # Create new city
                s.add(City(code=r['code'], name_en=r['name_en']))
                summary.record_success()
                logger.debug(f"Added new city: {r['code']}")
        except Exception as e:
            error_msg = f"Error processing city {r.get('code', 'unknown')}: {str(e)}"
            logger.error(error_msg)
            summary.add_error(error_msg, i, None, r)
    
    return summary

def import_vehicles(rows, s, summary):
    """
    Import vehicle type data from CSV
    
    Args:
        rows: List of validated row dictionaries
        s: SQLModel session
        summary: ImportSummary object to track progress
        
    Returns:
        Updated ImportSummary
    """
    for i, r in enumerate(rows, 1):
        try:
            # Check if vehicle with this name already exists
            existing = s.exec(select(VehicleType).where(
                VehicleType.name == r['name'])).first()
            
            if existing:
                # Update existing vehicle
                existing.pax_min = r['pax_min']
                existing.pax_max = r['pax_max']
                summary.record_success(is_update=True)
                logger.debug(f"Updated vehicle: {r['name']}")
            else:
                # Create new vehicle
                s.add(VehicleType(
                    name=r['name'],
                    pax_min=r['pax_min'],
                    pax_max=r['pax_max']
                ))
                summary.record_success()
                logger.debug(f"Added new vehicle: {r['name']}")
        except Exception as e:
            error_msg = f"Error processing vehicle {r.get('name', 'unknown')}: {str(e)}"
            logger.error(error_msg)
            summary.add_error(error_msg, i, None, r)
    
    return summary

def import_segments(rows, s, summary):
    """
    Import segment template data from CSV
    
    Args:
        rows: List of validated row dictionaries
        s: SQLModel session
        summary: ImportSummary object to track progress
        
    Returns:
        Updated ImportSummary
    """
    city_id = city_lookup(s)
    
    for i, r in enumerate(rows, 1):
        try:
            origin_code = r['origin_code']
            dest_code = r['dest_code']
            
            if origin_code not in city_id:
                summary.add_error(f"Origin city code not found: {origin_code}", i, 'origin_code', r)
                continue
                
            if dest_code not in city_id:
                summary.add_error(f"Destination city code not found: {dest_code}", i, 'dest_code', r)
                continue
                
            # Check if segment with these cities already exists
            existing = s.exec(select(SegmentTemplate).where(
                SegmentTemplate.origin_id == city_id[origin_code],
                SegmentTemplate.dest_id == city_id[dest_code]
            )).first()
            
            if existing:
                # Update existing segment
                existing.km_distance = r['km']
                existing.default_duration = r['duration_min']
                summary.record_success(is_update=True)
                logger.debug(f"Updated segment: {origin_code}→{dest_code}")
            else:
                # Create new segment
                s.add(SegmentTemplate(
                    origin_id=city_id[origin_code],
                    dest_id=city_id[dest_code],
                    km_distance=r['km'],
                    default_duration=r['duration_min']
                ))
                summary.record_success()
                logger.debug(f"Added new segment: {origin_code}→{dest_code}")
        except Exception as e:
            error_msg = f"Error processing segment {r.get('origin_code', 'unknown')}→{r.get('dest_code', 'unknown')}: {str(e)}"
            logger.error(error_msg)
            summary.add_error(error_msg, i, None, r)
    
    return summary

def import_segment_prices(rows, s, summary):
    """
    Import segment vehicle price data from CSV
    
    Args:
        rows: List of validated row dictionaries
        s: SQLModel session
        summary: ImportSummary object to track progress
        
    Returns:
        Updated ImportSummary
    """
    city_id = city_lookup(s)
    veh_id = vehicle_lookup(s)
    
    for i, r in enumerate(rows, 1):
        try:
            origin_code = r['origin_code']
            dest_code = r['dest_code']
            vehicle_name = r['vehicle_name']
            
            if origin_code not in city_id:
                summary.add_error(f"Origin city code not found: {origin_code}", i, 'origin_code', r)
                continue
                
            if dest_code not in city_id:
                summary.add_error(f"Destination city code not found: {dest_code}", i, 'dest_code', r)
                continue
                
            if vehicle_name not in veh_id:
                summary.add_error(f"Vehicle name not found: {vehicle_name}", i, 'vehicle_name', r)
                continue
                
            # Find the template first
            tmpl = s.exec(
                select(SegmentTemplate).where(
                    SegmentTemplate.origin_id == city_id[origin_code],
                    SegmentTemplate.dest_id == city_id[dest_code]
                )
            ).first()
            
            if not tmpl:
                summary.add_error(f"Segment template not found for {origin_code}→{dest_code}", i, None, r)
                continue
                
            # Check if price for this template and vehicle already exists
            existing = s.exec(select(SegmentVehiclePrice).where(
                SegmentVehiclePrice.template_id == tmpl.id,
                SegmentVehiclePrice.vehicle_id == veh_id[vehicle_name]
            )).first()
            
            if existing:
                # Update existing price
                existing.net_cost = r['net_cost']
                summary.record_success(is_update=True)
                logger.debug(f"Updated segment price: {origin_code}→{dest_code} with {vehicle_name}")
            else:
                # Create new price
                s.add(SegmentVehiclePrice(
                    template_id=tmpl.id,
                    vehicle_id=veh_id[vehicle_name],
                    net_cost=r['net_cost']
                ))
                summary.record_success()
                logger.debug(f"Added new segment price: {origin_code}→{dest_code} with {vehicle_name}")
        except Exception as e:
            error_msg = f"Error processing segment price {r.get('origin_code', 'unknown')}→{r.get('dest_code', 'unknown')} with {r.get('vehicle_name', 'unknown')}: {str(e)}"
            logger.error(error_msg)
            summary.add_error(error_msg, i, None, r)
    
    return summary

def import_attractions(rows, s, summary):
    """
    Import attraction data from CSV
    
    Args:
        rows: List of validated row dictionaries
        s: SQLModel session
        summary: ImportSummary object to track progress
        
    Returns:
        Updated ImportSummary
    """
    city_id = city_lookup(s)
    
    for i, r in enumerate(rows, 1):
        try:
            city_code = r['city_code']
            
            if city_code not in city_id:
                summary.add_error(f"City code not found: {city_code}", i, 'city_code', r)
                continue
                
            # Check if attraction with this name in this city already exists
            existing = s.exec(select(Attraction).where(
                Attraction.city_id == city_id[city_code],
                Attraction.name_en == r['name_en']
            )).first()
            
            if existing:
                # Update existing attraction
                existing.default_net = r['net_pp']
                if 'duration' in r and r['duration']:
                    existing.duration = r['duration']
                summary.record_success(is_update=True)
                logger.debug(f"Updated attraction: {r['name_en']} in {city_code}")
            else:
                # Create new attraction
                attraction = Attraction(
                    city_id=city_id[city_code],
                    name_en=r['name_en'],
                    default_net=r['net_pp']
                )
                if 'duration' in r and r['duration']:
                    attraction.duration = r['duration']
                s.add(attraction)
                summary.record_success()
                logger.debug(f"Added new attraction: {r['name_en']} in {city_code}")
        except Exception as e:
            error_msg = f"Error processing attraction {r.get('name_en', 'unknown')}: {str(e)}"
            logger.error(error_msg)
            summary.add_error(error_msg, i, None, r)
    
    return summary

def import_service_fees(rows, s, summary):
    """
    Import service fee data from CSV
    
    Args:
        rows: List of validated row dictionaries
        s: SQLModel session
        summary: ImportSummary object to track progress
        
    Returns:
        Updated ImportSummary
    """
    for i, r in enumerate(rows, 1):
        try:
            # Check if fee with this name already exists
            existing = s.exec(select(ServiceFee).where(
                ServiceFee.name_en == r['name_en']
            )).first()
            
            if existing:
                # Update existing fee
                existing.basis = r['basis']
                existing.default_net = r['net_cost']
                summary.record_success(is_update=True)
                logger.debug(f"Updated service fee: {r['name_en']}")
            else:
                # Create new fee
                s.add(ServiceFee(
                    name_en=r['name_en'],
                    basis=r['basis'],
                    default_net=r['net_cost']
                ))
                summary.record_success()
                logger.debug(f"Added new service fee: {r['name_en']}")
        except Exception as e:
            error_msg = f"Error processing service fee {r.get('name_en', 'unknown')}: {str(e)}"
            logger.error(error_msg)
            summary.add_error(error_msg, i, None, r)
    
    return summary

def import_meals(rows, s, summary):
    """
    Import meal data from CSV
    
    Args:
        rows: List of validated row dictionaries
        s: SQLModel session
        summary: ImportSummary object to track progress
        
    Returns:
        Updated ImportSummary
    """
    city_id = city_lookup(s)
    
    for i, r in enumerate(rows, 1):
        try:
            city_code = r['city_code']
            
            if city_code not in city_id:
                summary.add_error(f"City code not found: {city_code}", i, 'city_code', r)
                continue
                
            # Check if meal with this name in this city already exists
            existing = s.exec(select(Meal).where(
                Meal.city_id == city_id[city_code],
                Meal.name_en == r['name_en']
            )).first()
            
            if existing:
                # Update existing meal
                existing.default_net = r['net_pp']
                if 'meal_type' in r and r['meal_type']:
                    existing.meal_type = r['meal_type']
                summary.record_success(is_update=True)
                logger.debug(f"Updated meal: {r['name_en']} in {city_code}")
            else:
                # Create new meal
                meal = Meal(
                    city_id=city_id[city_code],
                    name_en=r['name_en'],
                    default_net=r['net_pp']
                )
                if 'meal_type' in r and r['meal_type']:
                    meal.meal_type = r['meal_type']
                s.add(meal)
                summary.record_success()
                logger.debug(f"Added new meal: {r['name_en']} in {city_code}")
        except Exception as e:
            error_msg = f"Error processing meal {r.get('name_en', 'unknown')}: {str(e)}"
            logger.error(error_msg)
            summary.add_error(error_msg, i, None, r)
    
    return summary

def import_accommodations(rows, s, summary):
    """
    Import accommodation data from CSV
    
    Args:
        rows: List of validated row dictionaries
        s: SQLModel session
        summary: ImportSummary object to track progress
        
    Returns:
        Updated ImportSummary
    """
    city_id = city_lookup(s)
    
    for i, r in enumerate(rows, 1):
        try:
            city_code = r['city_code']
            
            if city_code not in city_id:
                summary.add_error(f"City code not found: {city_code}", i, 'city_code', r)
                continue
                
            # Check if accommodation with this name in this city already exists
            existing = s.exec(select(Accommodation).where(
                Accommodation.city_id == city_id[city_code],
                Accommodation.name_en == r['name_en']
            )).first()
            
            if existing:
                # Update existing accommodation
                existing.category = r['category']
                existing.net_per_room = r['net_per_room']
                existing.breakfast_included = r.get('breakfast_included', False)
                summary.record_success(is_update=True)
                logger.debug(f"Updated accommodation: {r['name_en']} in {city_code}")
            else:
                # Create new accommodation
                s.add(Accommodation(
                    city_id=city_id[city_code],
                    name_en=r['name_en'],
                    category=r['category'],
                    net_per_room=r['net_per_room'],
                    breakfast_included=r.get('breakfast_included', False)
                ))
                summary.record_success()
                logger.debug(f"Added new accommodation: {r['name_en']} in {city_code}")
        except Exception as e:
            error_msg = f"Error processing accommodation {r.get('name_en', 'unknown')}: {str(e)}"
            logger.error(error_msg)
            summary.add_error(error_msg, i, None, r)
    
    return summary

def main():
    """Main function to load all CSV files"""
    logger.info("Starting bulk data import...")
    print("Starting bulk data import...")
    
    # Define loaders with their validator factories
    loaders = [
        ('cities.csv', import_cities, create_city_validator),
        ('vehicles.csv', import_vehicles, create_vehicle_validator),
        ('segments.csv', import_segments, create_segment_validator),
        ('segment_prices.csv', import_segment_prices, create_segment_price_validator),
        ('attractions.csv', import_attractions, create_attraction_validator),
        ('service_fees.csv', import_service_fees, create_service_fee_validator),
        ('meals.csv', import_meals, create_meal_validator),
        ('accommodations.csv', import_accommodations, create_accommodation_validator),
    ]
    
    success_count = 0
    total_count = len(loaders)
    global_summary = ImportSummary()
    
    # Process each file
    for filename, import_fn, validator_factory in loaders:
        print(f"\nProcessing {filename}...")
        summary = load_csv(filename, import_fn, validator_factory)
        
        if summary.successful_rows > 0:
            success_count += 1
            
        # Add to global summary
        global_summary.total_rows += summary.total_rows
        global_summary.successful_rows += summary.successful_rows
        global_summary.updated_rows += summary.updated_rows
        global_summary.failed_rows += summary.failed_rows
        global_summary.errors.extend(summary.errors)
        global_summary.warnings.extend(summary.warnings)
    
    # Print final summary
    success_rate = 0 if total_count == 0 else (success_count / total_count * 100)
    print(f"\nImport complete.")
    print(f"Files: {success_count}/{total_count} files processed successfully ({success_rate:.1f}%)")
    print(f"Rows: {global_summary.successful_rows} rows imported/updated successfully")
    print(f"      {global_summary.updated_rows} existing records updated")
    print(f"      {global_summary.failed_rows} rows failed")
    
    if global_summary.errors:
        print(f"\nErrors ({len(global_summary.errors)}):")
        for i, error in enumerate(global_summary.errors[:10], 1):  # Show first 10 errors
            row_info = f" (Row {error['row_number']})" if error['row_number'] else ""
            field_info = f" (Field: {error['field']})" if error['field'] else ""
            print(f"  {i}. {error['message']}{row_info}{field_info}")
        
        if len(global_summary.errors) > 10:
            print(f"  ... and {len(global_summary.errors) - 10} more errors")
    
    if global_summary.warnings:
        print(f"\nWarnings ({len(global_summary.warnings)}):")
        for i, warning in enumerate(global_summary.warnings[:5], 1):  # Show first 5 warnings
            print(f"  {i}. {warning['message']}")
        
        if len(global_summary.warnings) > 5:
            print(f"  ... and {len(global_summary.warnings) - 5} more warnings")
    
    logger.info(f"Import complete. Processed {success_count} of {total_count} files.")
    return global_summary

if __name__ == "__main__":
    main()
