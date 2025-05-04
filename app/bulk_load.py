import csv, sys
from sqlmodel import Session, select
from app.database import engine
from app.models import (
    City, VehicleType, SegmentTemplate, SegmentVehiclePrice,
    Attraction, ServiceFee, Meal, Accommodation
)

def city_lookup(session):
    """Return a dictionary mapping city codes to city IDs"""
    return {c.code: c.id for c in session.exec(select(City)).all()}

def vehicle_lookup(session):
    """Return a dictionary mapping vehicle names to vehicle IDs"""
    return {v.name: v.id for v in session.exec(select(VehicleType)).all()}

def load_csv(file, fn):
    """Load data from a CSV file using the provided function"""
    try:
        with open(file, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            with Session(engine) as s:
                fn(reader, s)
                s.commit()
        print(f"✓ {file}")
        return True
    except FileNotFoundError:
        print(f"· {file} not found — skipped")
        return False
    except Exception as e:
        print(f"✗ Error loading {file}: {str(e)}")
        return False

def import_cities(rows, s):
    """Import city data from CSV"""
    for r in rows:
        try:
            # Check if city with this code already exists
            existing = s.exec(select(City).where(City.code == r['code'].strip())).first()
            if existing:
                # Update existing city
                existing.name_en = r['name_en'].strip()
            else:
                # Create new city
                s.add(City(code=r['code'].strip(), name_en=r['name_en'].strip()))
        except Exception as e:
            print(f"  Error processing city {r.get('code', 'unknown')}: {str(e)}")

def import_vehicles(rows, s):
    """Import vehicle type data from CSV"""
    for r in rows:
        try:
            # Check if vehicle with this name already exists
            existing = s.exec(select(VehicleType).where(
                VehicleType.name == r['name'].strip())).first()
            if existing:
                # Update existing vehicle
                existing.pax_min = int(r['pax_min'])
                existing.pax_max = int(r['pax_max'])
            else:
                # Create new vehicle
                s.add(VehicleType(
                    name=r['name'].strip(),
                    pax_min=int(r['pax_min']),
                    pax_max=int(r['pax_max'])
                ))
        except Exception as e:
            print(f"  Error processing vehicle {r.get('name', 'unknown')}: {str(e)}")

def import_segments(rows, s):
    """Import segment template data from CSV"""
    city_id = city_lookup(s)
    for r in rows:
        try:
            origin_code = r['origin_code'].strip()
            dest_code = r['dest_code'].strip()
            
            if origin_code not in city_id or dest_code not in city_id:
                print(f"  City code not found: {origin_code} or {dest_code}")
                continue
                
            # Check if segment with these cities already exists
            existing = s.exec(select(SegmentTemplate).where(
                SegmentTemplate.origin_id == city_id[origin_code],
                SegmentTemplate.dest_id == city_id[dest_code]
            )).first()
            
            if existing:
                # Update existing segment
                existing.km_distance = int(r['km'])
                existing.default_duration = int(r['duration_min'])
            else:
                # Create new segment
                s.add(SegmentTemplate(
                    origin_id=city_id[origin_code],
                    dest_id=city_id[dest_code],
                    km_distance=int(r['km']),
                    default_duration=int(r['duration_min'])
                ))
        except Exception as e:
            print(f"  Error processing segment {r.get('origin_code', 'unknown')}→"
                  f"{r.get('dest_code', 'unknown')}: {str(e)}")

def import_segment_prices(rows, s):
    """Import segment vehicle price data from CSV"""
    city_id = city_lookup(s)
    veh_id = vehicle_lookup(s)
    for r in rows:
        try:
            origin_code = r['origin_code'].strip()
            dest_code = r['dest_code'].strip()
            vehicle_name = r['vehicle_name'].strip()
            
            if origin_code not in city_id or dest_code not in city_id:
                print(f"  City code not found: {origin_code} or {dest_code}")
                continue
                
            if vehicle_name not in veh_id:
                print(f"  Vehicle name not found: {vehicle_name}")
                continue
                
            # Find the template first
            tmpl = s.exec(
                select(SegmentTemplate).where(
                    SegmentTemplate.origin_id == city_id[origin_code],
                    SegmentTemplate.dest_id == city_id[dest_code]
                )
            ).first()
            
            if not tmpl:
                print(f"  Segment template not found for {origin_code}→{dest_code}")
                continue
                
            # Check if price for this template and vehicle already exists
            existing = s.exec(select(SegmentVehiclePrice).where(
                SegmentVehiclePrice.template_id == tmpl.id,
                SegmentVehiclePrice.vehicle_id == veh_id[vehicle_name]
            )).first()
            
            if existing:
                # Update existing price
                existing.net_cost = float(r['net_cost'])
            else:
                # Create new price
                s.add(SegmentVehiclePrice(
                    template_id=tmpl.id,
                    vehicle_id=veh_id[vehicle_name],
                    net_cost=float(r['net_cost'])
                ))
        except Exception as e:
            print(f"  Error processing segment price {r.get('origin_code', 'unknown')}→"
                  f"{r.get('dest_code', 'unknown')} with {r.get('vehicle_name', 'unknown')}: {str(e)}")

def import_attractions(rows, s):
    """Import attraction data from CSV"""
    city_id = city_lookup(s)
    for r in rows:
        try:
            city_code = r['city_code'].strip()
            
            if city_code not in city_id:
                print(f"  City code not found: {city_code}")
                continue
                
            # Check if attraction with this name in this city already exists
            existing = s.exec(select(Attraction).where(
                Attraction.city_id == city_id[city_code],
                Attraction.name_en == r['name_en'].strip()
            )).first()
            
            if existing:
                # Update existing attraction
                existing.default_net = float(r['net_pp'])
                if 'duration' in r and r['duration']:
                    existing.duration = int(r['duration'])
            else:
                # Create new attraction
                attraction = Attraction(
                    city_id=city_id[city_code],
                    name_en=r['name_en'].strip(),
                    default_net=float(r['net_pp'])
                )
                if 'duration' in r and r['duration']:
                    attraction.duration = int(r['duration'])
                s.add(attraction)
        except Exception as e:
            print(f"  Error processing attraction {r.get('name_en', 'unknown')}: {str(e)}")

def import_service_fees(rows, s):
    """Import service fee data from CSV"""
    for r in rows:
        try:
            # Check if fee with this name already exists
            existing = s.exec(select(ServiceFee).where(
                ServiceFee.name_en == r['name_en'].strip()
            )).first()
            
            if existing:
                # Update existing fee
                existing.basis = r['basis'].strip()
                existing.default_net = float(r['net_cost'])
            else:
                # Create new fee
                s.add(ServiceFee(
                    name_en=r['name_en'].strip(),
                    basis=r['basis'].strip(),
                    default_net=float(r['net_cost'])
                ))
        except Exception as e:
            print(f"  Error processing service fee {r.get('name_en', 'unknown')}: {str(e)}")

def import_meals(rows, s):
    """Import meal data from CSV"""
    city_id = city_lookup(s)
    for r in rows:
        try:
            city_code = r['city_code'].strip()
            
            if city_code not in city_id:
                print(f"  City code not found: {city_code}")
                continue
                
            # Check if meal with this name in this city already exists
            existing = s.exec(select(Meal).where(
                Meal.city_id == city_id[city_code],
                Meal.name_en == r['name_en'].strip()
            )).first()
            
            if existing:
                # Update existing meal
                existing.default_net = float(r['net_pp'])
                if 'meal_type' in r and r['meal_type']:
                    existing.meal_type = r['meal_type'].strip()
            else:
                # Create new meal
                meal = Meal(
                    city_id=city_id[city_code],
                    name_en=r['name_en'].strip(),
                    default_net=float(r['net_pp'])
                )
                if 'meal_type' in r and r['meal_type']:
                    meal.meal_type = r['meal_type'].strip()
                s.add(meal)
        except Exception as e:
            print(f"  Error processing meal {r.get('name_en', 'unknown')}: {str(e)}")

def import_accommodations(rows, s):
    """Import accommodation data from CSV"""
    city_id = city_lookup(s)
    for r in rows:
        try:
            city_code = r['city_code'].strip()
            
            if city_code not in city_id:
                print(f"  City code not found: {city_code}")
                continue
                
            # Convert breakfast_included to boolean
            breakfast_included = False
            if 'breakfast_included' in r and r['breakfast_included']:
                breakfast_str = r['breakfast_included'].strip().lower()
                breakfast_included = breakfast_str in ['true', 'yes', '1', 't', 'y']
                
            # Check if accommodation with this name in this city already exists
            existing = s.exec(select(Accommodation).where(
                Accommodation.city_id == city_id[city_code],
                Accommodation.name_en == r['name_en'].strip()
            )).first()
            
            if existing:
                # Update existing accommodation
                existing.category = r['category'].strip()
                existing.net_per_room = float(r['net_per_room'])
                existing.breakfast_included = breakfast_included
            else:
                # Create new accommodation
                s.add(Accommodation(
                    city_id=city_id[city_code],
                    name_en=r['name_en'].strip(),
                    category=r['category'].strip(),
                    net_per_room=float(r['net_per_room']),
                    breakfast_included=breakfast_included
                ))
        except Exception as e:
            print(f"  Error processing accommodation {r.get('name_en', 'unknown')}: {str(e)}")

def main():
    """Main function to load all CSV files"""
    print("Starting bulk data import...")
    
    loaders = {
        'cities.csv': import_cities,
        'vehicles.csv': import_vehicles,
        'segments.csv': import_segments,
        'segment_prices.csv': import_segment_prices,
        'attractions.csv': import_attractions,
        'service_fees.csv': import_service_fees,
        'meals.csv': import_meals,
        'accommodations.csv': import_accommodations,
    }
    
    success_count = 0
    for fn, loader in loaders.items():
        if load_csv(fn, loader):
            success_count += 1
    
    print(f"Import complete. Processed {success_count} of {len(loaders)} files.")

if __name__ == "__main__":
    main()
