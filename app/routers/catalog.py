from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from typing import List, Dict, Any, Optional

from ..database import get_session
from ..models import City, VehicleType, SegmentTemplate, SegmentVehiclePrice, AppUser, Attraction, Meal, ServiceFee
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
        
        result.append({
            "template_id": template.id,
            "dest_id": dest_city.id,
            "dest_name": dest_city.name_en,
            "km": template.km_distance,
            "duration": template.default_duration,
            "price_by_vehicle": price_by_vehicle
        })
    
    return result

@router.get("/attractions")
def get_attractions(city_id: int, session: Session = Depends(get_session)):
    """
    Mock endpoint for retrieving attractions in a specific city.
    In a real implementation, this would query an attractions table.
    """
    # Check if the city exists
    city = session.get(City, city_id)
    if not city:
        raise HTTPException(404, "City not found")
    
    # Return some mock attractions based on the city
    attractions = [
        {"id": 1001, "name_en": f"Historical Tour of {city.name_en}", "net_pp": 35.0, "duration": 180},
        {"id": 1002, "name_en": f"Museum Visit in {city.name_en}", "net_pp": 25.0, "duration": 120},
        {"id": 1003, "name_en": f"{city.name_en} City Walking Tour", "net_pp": 20.0, "duration": 150},
        {"id": 1004, "name_en": f"Cultural Experience in {city.name_en}", "net_pp": 40.0, "duration": 240},
        {"id": 1005, "name_en": f"{city.name_en} Photography Tour", "net_pp": 30.0, "duration": 180}
    ]
    
    return attractions

@router.get("/meals")
def get_meals(city_id: int, session: Session = Depends(get_session)):
    """
    Mock endpoint for retrieving meal options in a specific city.
    In a real implementation, this would query a meals or restaurants table.
    """
    # Check if the city exists
    city = session.get(City, city_id)
    if not city:
        raise HTTPException(404, "City not found")
    
    # Return some mock meal options based on the city
    meals = [
        {"id": 2001, "name_en": f"Breakfast at Local Cafe in {city.name_en}", "meal_type": "Breakfast", "venue": "Local Cafe", "net_pp": 15.0},
        {"id": 2002, "name_en": f"Traditional Lunch in {city.name_en}", "meal_type": "Lunch", "venue": "Traditional Restaurant", "net_pp": 25.0},
        {"id": 2003, "name_en": f"Gourmet Dinner in {city.name_en}", "meal_type": "Dinner", "venue": "Fine Dining Restaurant", "net_pp": 45.0},
        {"id": 2004, "name_en": f"Street Food Tasting in {city.name_en}", "meal_type": "Lunch", "venue": "Local Market", "net_pp": 18.0},
        {"id": 2005, "name_en": f"Cafe Stop in {city.name_en}", "meal_type": "Snack", "venue": "Urban Cafe", "net_pp": 12.0}
    ]
    
    return meals