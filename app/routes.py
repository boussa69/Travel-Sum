# app/routes.py
from fastapi import Depends, HTTPException, APIRouter
from sqlmodel import Session, select
from datetime import datetime
from typing import List, Optional

from .database import get_session
from .models import (
    City, VehicleType, SegmentTemplate, SegmentVehiclePrice,
    Quote, QuoteSegment, CityRead, VehicleTypeRead,
    SegmentTemplateRead, SegmentVehiclePriceRead,
    QuoteCreate, QuoteRead, QuoteUpdate, QuoteSegmentCreate
)

router = APIRouter()

# City endpoints
@router.get("/cities/", response_model=List[CityRead])
def get_cities(session: Session = Depends(get_session)):
    cities = session.exec(select(City)).all()
    return cities

@router.get("/cities/{city_id}", response_model=CityRead)
def get_city(city_id: int, session: Session = Depends(get_session)):
    city = session.get(City, city_id)
    if not city:
        raise HTTPException(status_code=404, detail="City not found")
    return city

# Vehicle endpoints
@router.get("/vehicles/", response_model=List[VehicleTypeRead])
def get_vehicles(session: Session = Depends(get_session)):
    vehicles = session.exec(select(VehicleType)).all()
    return vehicles

@router.get("/vehicles/{vehicle_id}", response_model=VehicleTypeRead)
def get_vehicle(vehicle_id: int, session: Session = Depends(get_session)):
    vehicle = session.get(VehicleType, vehicle_id)
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle type not found")
    return vehicle

# Segment Template endpoints
@router.get("/segment-templates/", response_model=List[SegmentTemplateRead])
def get_segment_templates(
    origin_id: Optional[int] = None,
    dest_id: Optional[int] = None,
    session: Session = Depends(get_session)
):
    query = select(SegmentTemplate)
    if origin_id:
        query = query.where(SegmentTemplate.origin_id == origin_id)
    if dest_id:
        query = query.where(SegmentTemplate.dest_id == dest_id)
    
    templates = session.exec(query).all()
    return templates

@router.get("/segment-templates/{template_id}", response_model=SegmentTemplateRead)
def get_segment_template(template_id: int, session: Session = Depends(get_session)):
    template = session.get(SegmentTemplate, template_id)
    if not template:
        raise HTTPException(status_code=404, detail="Segment template not found")
    return template

# Segment Vehicle Price endpoints
@router.get("/segment-prices/", response_model=List[SegmentVehiclePriceRead])
def get_segment_prices(
    template_id: Optional[int] = None,
    vehicle_id: Optional[int] = None,
    session: Session = Depends(get_session)
):
    query = select(SegmentVehiclePrice)
    if template_id:
        query = query.where(SegmentVehiclePrice.template_id == template_id)
    if vehicle_id:
        query = query.where(SegmentVehiclePrice.vehicle_id == vehicle_id)
    
    prices = session.exec(query).all()
    return prices

# Quote endpoints
@router.post("/quotes/", response_model=QuoteRead)
def create_quote(quote: QuoteCreate, session: Session = Depends(get_session)):
    # Create the quote
    new_quote = Quote(
        customer_name=quote.customer_name,
        pax_count=quote.pax_count,
        travel_date=quote.travel_date,
        notes=quote.notes,
        created_at=datetime.now(),
        updated_at=datetime.now(),
        status="pending"
    )
    
    session.add(new_quote)
    session.flush()  # To get the ID
    
    total_price = 0.0
    
    # Create the segments for the quote
    for segment_data in quote.segments:
        # Find the template matching origin and dest
        template_query = select(SegmentTemplate).where(
            SegmentTemplate.origin_id == segment_data.origin_id,
            SegmentTemplate.dest_id == segment_data.dest_id
        )
        template = session.exec(template_query).first()
        
        if not template:
            raise HTTPException(
                status_code=404, 
                detail=f"No segment template found for origin_id={segment_data.origin_id} and dest_id={segment_data.dest_id}"
            )
        
        # Find the price for the template and vehicle
        price_query = select(SegmentVehiclePrice).where(
            SegmentVehiclePrice.template_id == template.id,
            SegmentVehiclePrice.vehicle_id == segment_data.vehicle_id
        )
        price_item = session.exec(price_query).first()
        
        if not price_item:
            raise HTTPException(
                status_code=404, 
                detail=f"No price found for template_id={template.id} and vehicle_id={segment_data.vehicle_id}"
            )
        
        # Create the quote segment
        new_segment = QuoteSegment(
            quote_id=new_quote.id,
            origin_id=segment_data.origin_id,
            dest_id=segment_data.dest_id,
            vehicle_id=segment_data.vehicle_id,
            price=price_item.net_cost,
            km_distance=template.km_distance,
            duration=template.default_duration,
            sequence=segment_data.sequence
        )
        
        session.add(new_segment)
        total_price += price_item.net_cost
    
    # Update the total price
    new_quote.total_price = total_price
    session.commit()
    
    # Refresh to get the segments
    session.refresh(new_quote)
    return new_quote

@router.get("/quotes/", response_model=List[QuoteRead])
def get_quotes(session: Session = Depends(get_session)):
    quotes = session.exec(select(Quote)).all()
    return quotes

@router.get("/quotes/{quote_id}", response_model=QuoteRead)
def get_quote(quote_id: int, session: Session = Depends(get_session)):
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(status_code=404, detail="Quote not found")
    return quote

@router.patch("/quotes/{quote_id}", response_model=QuoteRead)
def update_quote(quote_id: int, quote_update: QuoteUpdate, session: Session = Depends(get_session)):
    db_quote = session.get(Quote, quote_id)
    if not db_quote:
        raise HTTPException(status_code=404, detail="Quote not found")
    
    # Update the quote with the provided fields
    quote_data = quote_update.dict(exclude_unset=True)
    for key, value in quote_data.items():
        setattr(db_quote, key, value)
    
    db_quote.updated_at = datetime.now()
    session.commit()
    session.refresh(db_quote)
    return db_quote

@router.delete("/quotes/{quote_id}", response_model=dict)
def delete_quote(quote_id: int, session: Session = Depends(get_session)):
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(status_code=404, detail="Quote not found")
    
    # Delete all segments
    session.exec(select(QuoteSegment).where(QuoteSegment.quote_id == quote_id)).delete()
    # Delete the quote
    session.delete(quote)
    session.commit()
    
    return {"ok": True, "message": "Quote deleted successfully"}

@router.post("/quotes/{quote_id}/segments/", response_model=QuoteRead)
def add_quote_segment(quote_id: int, segment: QuoteSegmentCreate, session: Session = Depends(get_session)):
    # Check if quote exists
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(status_code=404, detail="Quote not found")
    
    # Find the segment template
    template_query = select(SegmentTemplate).where(
        SegmentTemplate.origin_id == segment.origin_id,
        SegmentTemplate.dest_id == segment.dest_id
    )
    template = session.exec(template_query).first()
    
    if not template:
        raise HTTPException(
            status_code=404,
            detail=f"No segment template found for origin_id={segment.origin_id} and dest_id={segment.dest_id}"
        )
    
    # Find the price for the template and vehicle
    price_query = select(SegmentVehiclePrice).where(
        SegmentVehiclePrice.template_id == template.id,
        SegmentVehiclePrice.vehicle_id == segment.vehicle_id
    )
    price_item = session.exec(price_query).first()
    
    if not price_item:
        raise HTTPException(
            status_code=404,
            detail=f"No price found for template_id={template.id} and vehicle_id={segment.vehicle_id}"
        )
    
    # Create the new segment
    new_segment = QuoteSegment(
        quote_id=quote_id,
        origin_id=segment.origin_id,
        dest_id=segment.dest_id,
        vehicle_id=segment.vehicle_id,
        price=price_item.net_cost,
        km_distance=template.km_distance,
        duration=template.default_duration,
        sequence=segment.sequence
    )
    
    session.add(new_segment)
    
    # Update total price
    quote.total_price += price_item.net_cost
    quote.updated_at = datetime.now()
    
    session.commit()
    session.refresh(quote)
    
    return quote
