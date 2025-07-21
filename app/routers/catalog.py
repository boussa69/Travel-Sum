from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from typing import List, Dict, Any, Optional

from ..database import get_session
from ..models import City, VehicleType, SegmentTemplate, SegmentVehiclePrice, AppUser, Attraction, Meal, ServiceFee, Location
from ..auth import get_current_user

router = APIRouter(
    prefix="/catalog", 
    tags=["catalog"]
)

@router.get("/cities")
def get_cities(session: Session = Depends(get_session)):
    """
    Get a list of all available cities.
    Returns a list of city objects with id, code, and name_en.
    """
    cities = session.exec(select(City)).all()
    return [{"id": city.id, "code": city.code, "name_en": city.name_en} for city in cities]

@router.get("/transfers")
def get_transfers(origin_id: int, session: Session = Depends(get_session)):
    """
    Get a list of available transfers from a specific origin city.
    Returns transfer details including destination, distance, and pricing by vehicle type.
    """
    # Get all segment templates originating from the specified city
    templates = session.exec(
        select(SegmentTemplate).where(SegmentTemplate.origin_id == origin_id)
    ).all()
    
    if not templates:
        # If no templates found for this origin, check if this is a valid city
        city = session.get(City, origin_id)
        if not city:
            return []
            
        # Create a fallback city transfer option for this city (local transfer)
        return [{
            "template_id": 0,  # Special flag value for fallback template
            "dest_id": origin_id,
            "dest_name": city.name_en,
            "km": 30,  # Default local transfer distance
            "duration": 60,  # Default duration in minutes
            "price_by_vehicle": [
                {"vehicle": "Sedan", "vehicle_id": 1, "net_cost": 45.00},
                {"vehicle": "Minivan", "vehicle_id": 2, "net_cost": 60.00},
                {"vehicle": "Van", "vehicle_id": 3, "net_cost": 85.00},
                {"vehicle": "Bus", "vehicle_id": 4, "net_cost": 130.00},
            ]
        }]
    
    result = []
    for template in templates:
        # Get destination city name
        dest_city = session.get(City, template.dest_id)
        if not dest_city:
            continue
        
        # Get pricing by vehicle type
        prices = session.exec(
            select(SegmentVehiclePrice, VehicleType)
            .join(VehicleType, SegmentVehiclePrice.vehicle_id == VehicleType.id)
            .where(SegmentVehiclePrice.template_id == template.id)
        ).all()
        
        price_by_vehicle = []
        for price, vehicle in prices:
            price_by_vehicle.append({
                "vehicle": vehicle.name,
                "vehicle_id": vehicle.id,
                "net_cost": price.net_cost
            })
        
        # Use description for display name if available (especially for within-city routes)
        display_name = dest_city.name_en
        
        # Query description directly from database since model might not have it loaded
        try:
            desc_result = session.exec(
                select(SegmentTemplate).where(SegmentTemplate.id == template.id)
            ).first()
            
            # For within-city routes, try to use a more descriptive name
            if template.origin_id == template.dest_id:
                if hasattr(desc_result, 'description') and desc_result.description and desc_result.description.strip():
                    display_name = desc_result.description
                else:
                    # Fallback descriptive names for within-city routes
                    display_name = f"{dest_city.name_en} Local Transfer"
            else:
                display_name = dest_city.name_en
        except:
            # Fallback if query fails
            if template.origin_id == template.dest_id:
                display_name = f"{dest_city.name_en} Local Transfer"
            else:
                display_name = dest_city.name_en
        
        result.append({
            "template_id": template.id,
            "dest_id": dest_city.id,
            "dest_name": display_name,
            "km": template.km_distance,
            "duration": template.default_duration,
            "price_by_vehicle": price_by_vehicle
        })
    
    return result

@router.get("/attractions")
def get_attractions(city_id: int, session: Session = Depends(get_session)):
    """
    Get a list of attractions in a specific city.
    Returns attraction details including name, price, and duration.
    """
    # Check if the city exists
    city = session.get(City, city_id)
    if not city:
        raise HTTPException(404, "City not found")
    
    # Get all attractions for this city
    attractions_db = session.exec(
        select(Attraction).where(Attraction.city_id == city_id)
    ).all()
    
    # If no attractions found in database, return fallback attractions
    if not attractions_db:
        return [
            {"id": 0, "name_en": f"Sightseeing in {city.name_en}", "net_pp": 25.0, "duration": 120}
        ]
    
    # Format the attractions for the API response
    attractions = []
    for attraction in attractions_db:
        attractions.append({
            "id": attraction.id,
            "name_en": attraction.name_en,
            "net_pp": attraction.default_net,
            "duration": attraction.duration
        })
    
    return attractions

@router.get("/meals")
def get_meals(city_id: int, session: Session = Depends(get_session)):
    """
    Get a list of meal options in a specific city.
    Returns meal details including name, type, and price.
    """
    # Check if the city exists
    city = session.get(City, city_id)
    if not city:
        raise HTTPException(404, "City not found")
    
    # Get all meals for this city
    meals_db = session.exec(
        select(Meal).where(Meal.city_id == city_id)
    ).all()
    
    # If no meals found in database, return fallback meals
    if not meals_db:
        return [
            {"id": 0, "name_en": f"Lunch at Local Restaurant in {city.name_en}", "meal_type": "Lunch", "venue": "Local Restaurant", "net_pp": 20.0}
        ]
    
    # Format the meals for the API response
    meals = []
    for meal in meals_db:
        # Extract venue from name if meal_type is present
        venue = "Local Restaurant"
        meal_type = meal.meal_type or "Meal"
        
        if " at " in meal.name_en:
            parts = meal.name_en.split(" at ")
            if len(parts) >= 2:
                venue = parts[1]
        
        meals.append({
            "id": meal.id,
            "name_en": meal.name_en,
            "meal_type": meal_type,
            "venue": venue,
            "net_pp": meal.default_net
        })
    
    return meals


@router.get("/locations")
def get_locations(city_id: int, type: Optional[str] = None, session: Session = Depends(get_session)):
    """
    Get locations by city and type for pickup/dropoff selection.
    Returns location details including name, type, and coordinates.
    """
    # Check if the city exists
    city = session.get(City, city_id)
    if not city:
        raise HTTPException(404, "City not found")
    
    # Build query
    query = select(Location).where(Location.city_id == city_id)
    if type:
        query = query.where(Location.type == type)
    
    locations_db = session.exec(query).all()
    
    # If no locations found, return some fallback locations based on type
    if not locations_db:
        fallback_locations = []
        if not type or type == "airport":
            fallback_locations.append({
                "id": None,
                "name": f"{city.name_en} Airport",
                "type": "airport",
                "lat": None,
                "lon": None
            })
        if not type or type == "hotel":
            fallback_locations.append({
                "id": None,
                "name": f"Hotel in {city.name_en}",
                "type": "hotel", 
                "lat": None,
                "lon": None
            })
        if not type or type == "attraction":
            fallback_locations.append({
                "id": None,
                "name": f"City Center - {city.name_en}",
                "type": "attraction",
                "lat": None,
                "lon": None
            })
        return fallback_locations
    
    # Format the locations for the API response
    locations = []
    for location in locations_db:
        locations.append({
            "id": location.id,
            "name": location.name,
            "type": location.type,
            "lat": location.lat,
            "lon": location.lon
        })
    
    return locations


@router.get("/fees")
def get_fees(session: Session = Depends(get_session)):
    """
    Get a list of available service fees.
    Returns fee details including name, basis (per_person or per_group), and price.
    """
    # Get all service fees
    fees_db = session.exec(select(ServiceFee)).all()
    
    # If no fees found in database, return fallback fees
    if not fees_db:
        return [
            {"id": 0, "name_en": "Guide Service", "basis": "per_group", "net_cost": 150.0},
            {"id": 0, "name_en": "Tourist Tax", "basis": "per_person", "net_cost": 5.0}
        ]
    
    # Format the fees for the API response
    fees = []
    for fee in fees_db:
        fees.append({
            "id": fee.id,
            "name_en": fee.name_en,
            "basis": fee.basis,
            "net_cost": fee.default_net
        })
    
    return fees