import csv, sys, json, hashlib
import logging
from typing import Dict, List, Any, Optional, Type, Callable
from sqlmodel import Session, select, SQLModel
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from datetime import datetime

from app.database import engine
from app.models import (
    City, VehicleType, SegmentTemplate, SegmentVehiclePrice,
    Attraction, ServiceFee, Meal, Accommodation,
    ImportHistory, ImportErrorRecord, ImportStatus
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

def create_import_record(file_name, data_type, user=None):
    """
    Create a new import history record
    
    Args:
        file_name: Name of the file being imported
        data_type: Type of data (cities, vehicles, etc.)
        user: Username of the user performing the import (optional)
        
    Returns:
        The created ImportHistory record
    """
    with Session(engine) as s:
        import_record = ImportHistory(
            file_name=file_name,
            data_type=data_type,
            imported_by=user,
            status=ImportStatus.PENDING
        )
        s.add(import_record)
        s.commit()
        s.refresh(import_record)
        return import_record

def update_import_record(import_id, summary):
    """
    Update an import history record with results
    
    Args:
        import_id: ID of the ImportHistory record to update
        summary: ImportSummary object with import results
    """
    status = ImportStatus.COMPLETED
    if summary.total_rows == 0:
        status = ImportStatus.FAILED
    elif summary.failed_rows > 0:
        status = ImportStatus.PARTIAL
    
    with Session(engine) as s:
        import_record = s.get(ImportHistory, import_id)
        if import_record:
            import_record.status = status
            import_record.rows_processed = summary.total_rows
            import_record.rows_imported = summary.successful_rows - summary.updated_rows
            import_record.rows_updated = summary.updated_rows
            import_record.rows_failed = summary.failed_rows
            import_record.summary = str(summary)
            
            # Store errors and warnings using property methods
            if summary.errors:
                import_record.errors = {"errors": summary.errors[:100]}  # Limit to 100 errors
            
            if summary.warnings:
                import_record.warnings = {"warnings": summary.warnings[:100]}  # Limit to 100 warnings
            
            # Record individual errors for more detailed tracking
            for error in summary.errors[:100]:  # Limit to 100 detailed errors
                # Create error record object and set properties
                error_record = ImportErrorRecord(
                    import_id=import_record.id,
                    row_number=error.get("row_number"),
                    field_name=error.get("field"),
                    error_message=error.get("message", "Unknown error"),
                    error_type="validation" if error.get("field") else "processing"
                )
                # Set the row_data property, which will handle JSON serialization
                if "row_data" in error:
                    error_record.row_data = error.get("row_data")
                s.add(error_record)
                
            s.commit()
            
def calculate_file_hash(file_path):
    """
    Calculate a hash for a file to track changes
    
    Args:
        file_path: Path to the file
        
    Returns:
        A hash string for the file content
    """
    try:
        with open(file_path, 'rb') as f:
            file_hash = hashlib.md5(f.read()).hexdigest()
        return file_hash
    except:
        return None

def retry_import(import_id, user=None):
    """
    Retry a previously failed import
    
    Args:
        import_id: ID of the import record to retry
        user: Username of the user performing the retry (optional)
        
    Returns:
        ImportSummary with the results of the retry
    """
    with Session(engine) as s:
        import_record = s.get(ImportHistory, import_id)
        if not import_record:
            raise ValueError(f"Import record with ID {import_id} not found")
        
        # Get the file and data type
        file_name = import_record.file_name
        data_type = import_record.data_type
        
        # Update the retry information
        import_record.retry_count += 1
        import_record.last_retry = datetime.now()
        import_record.status = ImportStatus.PENDING
        s.commit()
    
    # Map data types to their validators and import functions
    data_type_map = {
        'cities': (create_city_validator, import_cities),
        'vehicles': (create_vehicle_validator, import_vehicles),
        'segments': (create_segment_validator, import_segments),
        'segment_prices': (create_segment_price_validator, import_segment_prices),
        'attractions': (create_attraction_validator, import_attractions),
        'service_fees': (create_service_fee_validator, import_service_fees),
        'meals': (create_meal_validator, import_meals),
        'accommodations': (create_accommodation_validator, import_accommodations)
    }
    
    if data_type not in data_type_map:
        raise ValueError(f"Unknown data type: {data_type}")
    
    validator_factory, import_fn = data_type_map[data_type]
    
    # Run the import
    summary = load_csv(file_name, import_fn, validator_factory)
    
    # Update the import record with the results
    update_import_record(import_id, summary)
    
    return summary

def load_csv(file, fn, validator_factory=None, skip_validation=False, user=None):
    """
    Load data from a CSV file using the provided function
    
    Args:
        file: Path to the CSV file
        fn: Function to process the data
        validator_factory: Optional function to create a validator for the data
        skip_validation: If True, skip validation (not recommended)
        user: Username of the user performing the import (optional)
        
    Returns:
        ImportSummary object with import statistics
    """
    summary = ImportSummary()
    
    # Extract data type from file name
    data_type = file.split('.')[0]  # e.g., 'cities.csv' -> 'cities'
    
    # Create an import history record
    import_record = create_import_record(file, data_type, user)
    
    try:
        # Calculate file hash for tracking changes
        file_hash = calculate_file_hash(file)
        if file_hash:
            with Session(engine) as s:
                record = s.get(ImportHistory, import_record.id)
                record.data_hash = file_hash
                s.commit()
        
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
                    update_import_record(import_record.id, summary)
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
    
    # Update the import record with the results
    update_import_record(import_record.id, summary)
    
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
                
            # Find or create the template
            tmpl = s.exec(
                select(SegmentTemplate).where(
                    SegmentTemplate.origin_id == city_id[origin_code],
                    SegmentTemplate.dest_id == city_id[dest_code]
                )
            ).first()
            
            if not tmpl:
                # Create a new template for this route
                # For intra-city routes, use minimal distance/duration defaults
                if origin_code == dest_code:
                    # Intra-city route defaults
                    default_km = 15  # Default 15km for intra-city
                    default_duration = 30  # Default 30 minutes
                else:
                    # Intercity route - you may want to set these manually later
                    default_km = 100  # Placeholder for intercity
                    default_duration = 120  # Placeholder 2 hours
                
                tmpl = SegmentTemplate(
                    origin_id=city_id[origin_code],
                    dest_id=city_id[dest_code],
                    km_distance=default_km,
                    default_duration=default_duration
                )
                s.add(tmpl)
                s.flush()  # Get the ID
                logger.debug(f"Created new segment template: {origin_code}→{dest_code}")
                
            # Check if price for this template and vehicle already exists
            existing = s.exec(select(SegmentVehiclePrice).where(
                SegmentVehiclePrice.template_id == tmpl.id,
                SegmentVehiclePrice.vehicle_id == veh_id[vehicle_name]
            )).first()
            
            if existing:
                # Update existing price
                existing.net_cost = r['net_cost']
                existing.description = r.get('description', None)
                summary.record_success(is_update=True)
                logger.debug(f"Updated segment price: {origin_code}→{dest_code} with {vehicle_name}")
            else:
                # Create new price
                s.add(SegmentVehiclePrice(
                    template_id=tmpl.id,
                    vehicle_id=veh_id[vehicle_name],
                    net_cost=r['net_cost'],
                    description=r.get('description', None)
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
