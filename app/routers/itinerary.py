"""
Itinerary Builder API endpoints for the new Kanban-style interface
"""
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import select, Session
from pydantic import BaseModel

from ..models import Tour, CityStay, DaySegment, CostItem, City
from ..database import get_session

router = APIRouter(prefix="/api/v1/itinerary", tags=["itinerary"])

# Data models for API
class ServiceChip(BaseModel):
    id: int
    cityBlockId: int
    dayOffset: int
    type: str
    name: str
    price: float

class CityBlock(BaseModel):
    id: int
    name: str
    cityId: int
    nights: int
    daysCount: int
    startDay: int

class ItineraryData(BaseModel):
    cityBlocks: List[CityBlock]
    services: List[ServiceChip]
    totalDays: int

class CityBlockUpdate(BaseModel):
    cityId: int
    nights: int

class ServiceCreate(BaseModel):
    cityBlockId: int
    dayOffset: int
    type: str
    name: str
    price: float

class ServiceUpdate(BaseModel):
    name: str
    price: float

@router.get("/{tour_id}")
def get_itinerary_data(tour_id: int, session: Session = Depends(get_session)) -> ItineraryData:
    """Get all itinerary data for the Kanban interface"""
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")
    
    # Build city blocks from city stays
    city_blocks = []
    current_day = 1
    
    for i, stay in enumerate(tour.city_stays):
        city_blocks.append(CityBlock(
            id=stay.id or 0,
            name=stay.city.name_en if stay.city else f"City {stay.city_id}",
            cityId=stay.city_id or 0,
            nights=stay.nights,
            daysCount=stay.days,
            startDay=current_day
        ))
        current_day += stay.days
    
    # Build service chips from day segments
    services = []
    for stay in tour.city_stays:
        for segment in stay.day_segments:
            # Get the first cost item to determine name and price
            cost_item = segment.cost_items[0] if segment.cost_items else None
            if cost_item:
                # Calculate price per person
                if cost_item.basis == "per_group":
                    price_per_person = cost_item.net_cost / tour.pax_count
                else:
                    price_per_person = cost_item.net_cost
                
                services.append(ServiceChip(
                    id=segment.id or 0,
                    cityBlockId=stay.id or 0,
                    dayOffset=segment.date_offset,
                    type=segment.segment_type,
                    name=cost_item.name,
                    price=round(price_per_person, 2)
                ))
    
    total_days = sum(stay.days for stay in tour.city_stays)
    
    return ItineraryData(
        cityBlocks=city_blocks,
        services=services,
        totalDays=total_days
    )

@router.post("/{tour_id}/city-blocks")
def update_city_blocks(tour_id: int, blocks: List[CityBlockUpdate], session: Session = Depends(get_session)):
    """Update city blocks configuration"""
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")
    
    # Remove existing city stays
    for stay in tour.city_stays:
        # Remove associated segments first
        for segment in stay.day_segments:
            for cost_item in segment.cost_items:
                session.delete(cost_item)
            session.delete(segment)
        session.delete(stay)
    
    # Create new city stays
    for i, block in enumerate(blocks):
        city = session.get(City, block.cityId)
        if not city:
            raise HTTPException(400, f"City {block.cityId} not found")
        
        stay = CityStay(
            tour_id=tour_id,
            city_id=block.cityId,
            nights=block.nights,
            days=block.nights + 1,  # Usually days = nights + 1
            seq_no=i + 1
        )
        session.add(stay)
    
    session.commit()
    return {"detail": "City blocks updated successfully"}

@router.post("/{tour_id}/services")
def add_service(tour_id: int, service: ServiceCreate, session: Session = Depends(get_session)):
    """Add a new service to the itinerary"""
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")
    
    # Find the city stay (city block)
    stay = session.get(CityStay, service.cityBlockId)
    if not stay or stay.tour_id != tour_id:
        raise HTTPException(404, "City stay not found")
    
    # Create the segment
    segment = DaySegment(
        stay_id=stay.id,
        segment_type=service.type,
        date_offset=service.dayOffset
    )
    session.add(segment)
    session.flush()
    
    # Create the cost item
    basis = "per_group" if service.type in ["transport", "guide"] else "per_person"
    cost_item = CostItem(
        segment_id=segment.id or 0,
        name=service.name,
        basis=basis,
        net_cost=service.price if basis == "per_person" else service.price * tour.pax_count
    )
    session.add(cost_item)
    session.commit()
    session.refresh(segment)
    
    return {"detail": "Service added successfully", "segment_id": segment.id}

@router.put("/services/{service_id}")
def update_service(service_id: int, service: ServiceUpdate, session: Session = Depends(get_session)):
    """Update an existing service"""
    segment = session.get(DaySegment, service_id)
    if not segment:
        raise HTTPException(404, "Service not found")
    
    # Update the cost item
    if segment.cost_items:
        cost_item = segment.cost_items[0]
        cost_item.name = service.name
        if cost_item.basis == "per_person":
            cost_item.net_cost = service.price
        else:
            # For per_group items, multiply by pax count
            tour = segment.stay.tour if segment.stay else segment.tour
            if tour:
                cost_item.net_cost = service.price * tour.pax_count
        
        session.commit()
    
    return {"detail": "Service updated successfully"}

@router.delete("/services/{service_id}")
def delete_service(service_id: int, session: Session = Depends(get_session)):
    """Delete a service from the itinerary"""
    segment = session.get(DaySegment, service_id)
    if not segment:
        raise HTTPException(404, "Service not found")
    
    # Delete cost items first
    for cost_item in segment.cost_items:
        session.delete(cost_item)
    
    # Delete the segment
    session.delete(segment)
    session.commit()
    
    return {"detail": "Service deleted successfully"}

@router.patch("/services/{service_id}/move")
def move_service(service_id: int, cityBlockId: int, dayOffset: int, session: Session = Depends(get_session)):
    """Move a service to a different day/city"""
    segment = session.get(DaySegment, service_id)
    if not segment:
        raise HTTPException(404, "Service not found")
    
    # Update the segment
    segment.stay_id = cityBlockId
    segment.date_offset = dayOffset
    
    session.commit()
    return {"detail": "Service moved successfully"}