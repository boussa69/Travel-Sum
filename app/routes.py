# app/routes.py
from fastapi import Depends, HTTPException, APIRouter
from sqlmodel import Session, select
from datetime import datetime, date, time, timedelta
from typing import List, Optional, Dict, Any
from datetime import date as date_type
from pydantic import BaseModel

from .database import get_session
from .models import (
    City, VehicleType, SegmentTemplate, SegmentVehiclePrice,
    Quote, QuoteSegment, CityRead, VehicleTypeRead,
    SegmentTemplateRead, SegmentVehiclePriceRead,
    QuoteCreate, QuoteRead, QuoteUpdate, QuoteSegmentCreate,
    SeasonPeriod, SeasonalPriceAdjustment, GroupDiscountTier,
    PackageDeal, PackageItem, SeasonType,
    ImportHistory, ImportErrorRecord, ImportStatus,
    Booking, BookingSegment, DaySegment, Resource, ResourceBooking
)

router = APIRouter()

# Helper function for calendar integration
def create_calendar_booking(booking_id: int, segment_id: int, vehicle_id: int, booking_date: date, session: Session) -> Optional[ResourceBooking]:
    """Create a calendar resource booking for a vehicle during quote acceptance"""
    try:
        # Find the resource (vehicle) in the Resource table
        resource = session.exec(
            select(Resource).where(Resource.name.contains(str(vehicle_id)))
        ).first()
        
        if not resource:
            # If vehicle not found as resource, skip calendar blocking
            print(f"Warning: Vehicle {vehicle_id} not found in resources table")
            return None
        
        # Create default time slots (9 AM to 6 PM)
        start_time = time(9, 0)  # 9:00 AM
        end_time = time(18, 0)   # 6:00 PM
        
        # Create the resource booking
        resource_booking = ResourceBooking(
            resource_id=resource.id,
            segment_id=segment_id,
            booking_date=booking_date,
            start_time=start_time,
            end_time=end_time,
            status="confirmed",
            priority=2,  # Medium priority
            flexible=False  # Not flexible for confirmed bookings
        )
        
        session.add(resource_booking)
        session.flush()  # Get the ID without committing
        
        return resource_booking
        
    except Exception as e:
        print(f"Error creating calendar booking: {e}")
        return None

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
        
        # Get adjusted price based on travel date and pax count
        from .utils import apply_price_adjustments
        adjusted_price = apply_price_adjustments(
            base_price=price_item.net_cost,
            travel_date=new_quote.travel_date.date(),  # Convert datetime to date
            pax_count=new_quote.pax_count,
            item_type="transport",
            session=session
        )
        
        # Create the quote segment
        new_segment = QuoteSegment(
            quote_id=new_quote.id,
            origin_id=segment_data.origin_id,
            dest_id=segment_data.dest_id,
            vehicle_id=segment_data.vehicle_id,
            price=adjusted_price,  # Use the adjusted price
            km_distance=template.km_distance,
            duration=template.default_duration,
            sequence=segment_data.sequence
        )
        
        session.add(new_segment)
        total_price += adjusted_price  # Add the adjusted price to the total
    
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

@router.get("/quotes/{quote_id}/pdf")
def export_quote_pdf(quote_id: int, session: Session = Depends(get_session)):
    """Export a quote as PDF"""
    from fastapi.responses import Response
    from datetime import datetime
    import weasyprint
    from jinja2 import Environment, FileSystemLoader
    
    # Get the quote with its segments
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(status_code=404, detail="Quote not found")
    
    # Get city data for display
    cities = session.exec(select(City)).all()
    city_map = {city.id: city for city in cities}
    
    # Get vehicle data
    vehicles = session.exec(select(VehicleType)).all()
    vehicle_map = {vehicle.id: vehicle for vehicle in vehicles}
    
    # Prepare template data
    from datetime import timedelta
    template_data = {
        "quote": quote,
        "city_map": city_map,
        "vehicle_map": vehicle_map,
        "current_date": datetime.now(),
        "total_segments": len(quote.segments),
        "formatted_price": f"€{quote.total_price:.2f}",
        "timedelta": timedelta  # Add timedelta for template calculations
    }
    
    # Setup Jinja2 environment
    env = Environment(loader=FileSystemLoader('app/templates'))
    template = env.get_template('quote_pdf.html')
    
    # Render HTML
    html_content = template.render(**template_data)
    
    # Generate PDF using weasyprint
    try:
        pdf_bytes = weasyprint.HTML(string=html_content).write_pdf()
        
        # Return PDF response
        response = Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=quote_{quote_id}.pdf"}
        )
        return response
        
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Failed to generate PDF: {str(e)}"
        )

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
    
    # Get adjusted price based on travel date and pax count
    from .utils import apply_price_adjustments
    adjusted_price = apply_price_adjustments(
        base_price=price_item.net_cost,
        travel_date=quote.travel_date.date(),  # Convert datetime to date
        pax_count=quote.pax_count,
        item_type="transport",
        session=session
    )
    
    # Create the new segment
    new_segment = QuoteSegment(
        quote_id=quote_id,
        origin_id=segment.origin_id,
        dest_id=segment.dest_id,
        vehicle_id=segment.vehicle_id,
        price=adjusted_price,  # Use the adjusted price
        km_distance=template.km_distance,
        duration=template.default_duration,
        sequence=segment.sequence
    )
    
    session.add(new_segment)
    
    # Update total price
    quote.total_price += adjusted_price  # Add the adjusted price to the total
    quote.updated_at = datetime.now()
    
    session.commit()
    session.refresh(quote)
    
    return quote


# ── Itinerary Quote Models ───────────────────────────────────────────────────

class ItinerarySegment(BaseModel):
    id: str
    type: str
    description: str = ""
    originCity: str
    destinationCity: str
    vehicleId: str = ""
    estimatedCost: float = 0
    isRequired: bool = False

class ItineraryDay(BaseModel):
    id: str
    number: int
    date: str
    segments: List[ItinerarySegment] = []

class SpecialRequirements(BaseModel):
    airport_transfers: bool = False
    hotel_transfers: bool = False
    sightseeing_transfers: bool = False

class ItineraryQuoteCreate(BaseModel):
    customer_name: str
    pax_count: int
    travel_date: str
    trip_type: str
    duration: int
    notes: str = ""
    itinerary: List[ItineraryDay]
    total_cost: float
    special_requirements: SpecialRequirements


# ── Itinerary Quote Routes ───────────────────────────────────────────────────

@router.post("/quotes/itinerary/", response_model=QuoteRead)
def create_itinerary_quote(itinerary_data: ItineraryQuoteCreate, session: Session = Depends(get_session)):
    """Create a comprehensive multi-city transportation quote from itinerary data"""
    
    try:
        # Parse travel date
        travel_date = datetime.fromisoformat(itinerary_data.travel_date)
        
        # Create the main quote with comprehensive notes
        comprehensive_notes = f"""Multi-City Transportation Itinerary
Trip Type: {itinerary_data.trip_type.title()}
Duration: {itinerary_data.duration} days
Special Requirements: {', '.join([k.replace('_', ' ').title() for k, v in itinerary_data.special_requirements.dict().items() if v]) or 'None'}

{itinerary_data.notes}"""
        
        new_quote = Quote(
            customer_name=itinerary_data.customer_name,
            pax_count=itinerary_data.pax_count,
            travel_date=travel_date,
            notes=comprehensive_notes,
            total_price=0
        )
        
        session.add(new_quote)
        session.flush()  # Get the quote ID without committing
        
        total_price = 0
        segment_sequence = 1
        
        # Process each day's segments
        for day in itinerary_data.itinerary:
            for segment in day.segments:
                if not segment.originCity or not segment.destinationCity:
                    continue
                    
                origin_id = int(segment.originCity)
                dest_id = int(segment.destinationCity)
                
                # Find segment template
                template_query = select(SegmentTemplate).where(
                    SegmentTemplate.origin_id == origin_id,
                    SegmentTemplate.dest_id == dest_id
                )
                template = session.exec(template_query).first()
                
                if not template:
                    # Create a basic template for missing routes
                    template = SegmentTemplate(
                        origin_id=origin_id,
                        dest_id=dest_id,
                        km_distance=0,  # Unknown distance
                        default_duration=60  # Default 1 hour
                    )
                    session.add(template)
                    session.flush()
                
                # Determine vehicle ID (auto-select if not specified)
                vehicle_id = int(segment.vehicleId) if segment.vehicleId else None
                if not vehicle_id:
                    # Auto-select vehicle based on passenger count
                    vehicle_query = select(VehicleType).where(
                        VehicleType.pax_min <= itinerary_data.pax_count,
                        VehicleType.pax_max >= itinerary_data.pax_count
                    ).order_by(VehicleType.pax_max)
                    
                    vehicle = session.exec(vehicle_query).first()
                    if vehicle:
                        vehicle_id = vehicle.id
                    else:
                        # Fallback to first available vehicle
                        vehicle = session.exec(select(VehicleType)).first()
                        vehicle_id = vehicle.id if vehicle else 1
                
                # Find pricing
                price_query = select(SegmentVehiclePrice).where(
                    SegmentVehiclePrice.template_id == template.id,
                    SegmentVehiclePrice.vehicle_id == vehicle_id
                )
                price_item = session.exec(price_query).first()
                
                if price_item:
                    # Apply price adjustments
                    from .utils import apply_price_adjustments
                    adjusted_price = apply_price_adjustments(
                        base_price=price_item.net_cost,
                        travel_date=travel_date.date(),
                        pax_count=itinerary_data.pax_count,
                        item_type="transport",
                        session=session
                    )
                else:
                    # Use estimated cost from frontend or default
                    adjusted_price = segment.estimatedCost or 50.0  # Default minimum price
                
                # Create segment with enhanced description
                segment_description = f"Day {day.number} - {segment.type.replace('_', ' ').title()}"
                if segment.description:
                    segment_description += f": {segment.description}"
                
                new_segment = QuoteSegment(
                    quote_id=new_quote.id,
                    origin_id=origin_id,
                    dest_id=dest_id,
                    vehicle_id=vehicle_id,
                    price=adjusted_price,
                    km_distance=template.km_distance,
                    duration=template.default_duration,
                    sequence=segment_sequence,
                    notes=segment_description
                )
                
                session.add(new_segment)
                total_price += adjusted_price
                segment_sequence += 1
        
        # Update quote total
        new_quote.total_price = total_price
        session.commit()
        session.refresh(new_quote)
        
        return new_quote
        
    except Exception as e:
        session.rollback()
        raise HTTPException(
            status_code=400,
            detail=f"Failed to create itinerary quote: {str(e)}"
        )


# ── Booking System Routes ────────────────────────────────────────────────

class PromotePayload(BaseModel):
    code: Optional[str] = None     # allow custom booking code

@router.post("/quotes/{quote_id}/accept", status_code=201)
def accept_quote(quote_id: int, data: PromotePayload,
                 session: Session = Depends(get_session)):
    """Accept a quote and convert it to a booking"""
    
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(404, "Quote not found")
    
    # Check if quote is in a valid status for acceptance
    if quote.status not in ["draft", "sent", "pending"]:
        raise HTTPException(400, f"Quote status '{quote.status}' cannot be accepted")

    # Update quote status and timestamp
    quote.status = "accepted"
    quote.accepted_at = datetime.utcnow()
    session.add(quote)

    # Generate unique booking code
    import uuid
    unique_suffix = str(uuid.uuid4())[:8].upper()
    booking_code = data.code or f"BKG-Q{quote.id}-{unique_suffix}"
    
    # Create booking header
    booking = Booking(
        quote_id=quote.id,
        code=booking_code,
        start_date=quote.travel_date.date() if quote.travel_date else None,
        end_date=quote.travel_date.date() if quote.travel_date else None,  # Single day for now
        total_sell=quote.total_price,
        status="pending"
    )
    session.add(booking)
    session.flush()   # gets booking.id

    # Copy quote segments to booking segments
    # Note: BookingSegment should reference QuoteSegment, not DaySegment
    # Let's create a simple mapping without foreign key constraints for now
    quote_segments = session.exec(
        select(QuoteSegment).where(QuoteSegment.quote_id == quote.id)
    ).all()
    
    segment_ids = []
    for quote_segment in quote_segments:
        # Create booking segment with quote segment info but no FK reference
        booking_segment = BookingSegment(
            booking_id=booking.id,
            segment_id=quote_segment.id,  # This will be the quote segment ID for now
            vehicle_id=quote_segment.vehicle_id,
            status="pending"
        )
        session.add(booking_segment)
        session.flush()  # Get the booking_segment.id
        segment_ids.append(booking_segment.id)

    session.commit()
    session.refresh(booking)
    
    # Block resources on calendar for each segment
    blocked_resources = []
    for seg_id in segment_ids:
        booking_segment = session.get(BookingSegment, seg_id)
        if booking_segment and booking_segment.vehicle_id:
            try:
                # Create a resource booking entry for calendar integration
                resource_booking = create_calendar_booking(
                    booking.id, seg_id, booking_segment.vehicle_id, 
                    booking.start_date, session
                )
                if resource_booking:
                    blocked_resources.append(resource_booking.id)
            except Exception as e:
                # Log the error but don't fail the booking creation
                print(f"Warning: Could not block resource for segment {seg_id}: {e}")
    
    return {
        "booking_id": booking.id,
        "booking_code": booking.code,
        "status": booking.status,
        "calendar_bookings": blocked_resources,
        "message": f"Quote {quote_id} successfully accepted and converted to booking {booking.code}"
    }


@router.get("/bookings/", response_model=List[Dict])
def get_bookings(session: Session = Depends(get_session)):
    """Get all bookings with related quote information"""
    
    bookings = session.exec(select(Booking)).all()
    result = []
    
    for booking in bookings:
        # Get the related quote
        quote = session.get(Quote, booking.quote_id)
        
        # Get booking segments count
        segments_count = len(session.exec(
            select(BookingSegment).where(BookingSegment.booking_id == booking.id)
        ).all())
        
        result.append({
            "id": booking.id,
            "code": booking.code,
            "quote_id": booking.quote_id,
            "customer_name": quote.customer_name if quote else "Unknown",
            "start_date": booking.start_date,
            "end_date": booking.end_date,
            "total_sell": booking.total_sell,
            "status": booking.status,
            "segments_count": segments_count,
            "created_at": booking.created_at,
            "updated_at": booking.updated_at
        })
    
    return result


@router.get("/bookings/{booking_id}")
def get_booking(booking_id: int, session: Session = Depends(get_session)):
    """Get a specific booking with full details"""
    
    booking = session.get(Booking, booking_id)
    if not booking:
        raise HTTPException(404, "Booking not found")
    
    # Get the related quote
    quote = session.get(Quote, booking.quote_id)
    
    # Get booking segments with details
    booking_segments = session.exec(
        select(BookingSegment).where(BookingSegment.booking_id == booking.id)
    ).all()
    
    segments_data = []
    for bs in booking_segments:
        # Get the original quote segment for details
        quote_segment = session.get(QuoteSegment, bs.segment_id)
        
        segments_data.append({
            "id": bs.id,
            "segment_id": bs.segment_id,
            "vehicle_id": bs.vehicle_id,
            "driver_id": bs.driver_id,
            "guide_id": bs.guide_id,
            "status": bs.status,
            "notes": bs.notes,
            "quote_segment": {
                "origin_id": quote_segment.origin_id if quote_segment else None,
                "dest_id": quote_segment.dest_id if quote_segment else None,
                "price": quote_segment.price if quote_segment else None,
                "km_distance": quote_segment.km_distance if quote_segment else None,
                "duration": quote_segment.duration if quote_segment else None
            } if quote_segment else None
        })
    
    return {
        "id": booking.id,
        "code": booking.code,
        "quote_id": booking.quote_id,
        "customer_name": quote.customer_name if quote else "Unknown",
        "start_date": booking.start_date,
        "end_date": booking.end_date,
        "total_sell": booking.total_sell,
        "status": booking.status,
        "created_at": booking.created_at,
        "updated_at": booking.updated_at,
        "quote": {
            "id": quote.id,
            "customer_name": quote.customer_name,
            "pax_count": quote.pax_count,
            "travel_date": quote.travel_date,
            "total_price": quote.total_price,
            "status": quote.status
        } if quote else None,
        "segments": segments_data
    }


# ── Pricing Enhancement Routes ───────────────────────────────────────────────

# Season Period endpoints
@router.get("/seasons/")
def get_seasons(session: Session = Depends(get_session)):
    seasons = session.exec(select(SeasonPeriod)).all()
    return seasons

@router.post("/seasons/")
def create_season(
    name: str, 
    start_date: date_type,
    end_date: date_type,
    season_type: SeasonType,
    description: Optional[str] = None,
    session: Session = Depends(get_session)
):
    season = SeasonPeriod(
        name=name,
        start_date=start_date,
        end_date=end_date,
        season_type=season_type,
        description=description
    )
    session.add(season)
    session.commit()
    session.refresh(season)
    return season

@router.delete("/seasons/{season_id}")
def delete_season(season_id: int, session: Session = Depends(get_session)):
    season = session.get(SeasonPeriod, season_id)
    if not season:
        raise HTTPException(status_code=404, detail="Season not found")
    
    # Delete associated price adjustments first
    session.exec(
        select(SeasonalPriceAdjustment)
        .where(SeasonalPriceAdjustment.season_id == season_id)
    ).delete()
    
    # Delete the season
    session.delete(season)
    session.commit()
    return {"ok": True, "message": "Season deleted successfully"}


# Seasonal Price Adjustment endpoints
@router.get("/season-adjustments/")
def get_seasonal_adjustments(season_id: Optional[int] = None, session: Session = Depends(get_session)):
    query = select(SeasonalPriceAdjustment)
    if season_id:
        query = query.where(SeasonalPriceAdjustment.season_id == season_id)
    
    adjustments = session.exec(query).all()
    return adjustments

@router.delete("/season-adjustments/{adjustment_id}")
def delete_seasonal_adjustment(adjustment_id: int, session: Session = Depends(get_session)):
    adjustment = session.get(SeasonalPriceAdjustment, adjustment_id)
    if not adjustment:
        raise HTTPException(status_code=404, detail="Price adjustment not found")
    
    session.delete(adjustment)
    session.commit()
    return {"ok": True, "message": "Price adjustment deleted successfully"}

@router.post("/season-adjustments/")
def create_seasonal_adjustment(
    season_id: int,
    adjustment_percentage: float,
    applies_to: str = "all",
    session: Session = Depends(get_session)
):
    # Check if season exists
    season = session.get(SeasonPeriod, season_id)
    if not season:
        raise HTTPException(status_code=404, detail="Season not found")
    
    # Validate applies_to
    valid_types = ["all", "transport", "accommodation", "attraction", "meal"]
    if applies_to not in valid_types:
        raise HTTPException(
            status_code=400, 
            detail=f"Invalid 'applies_to' value. Must be one of: {', '.join(valid_types)}"
        )
    
    adjustment = SeasonalPriceAdjustment(
        season_id=season_id,
        adjustment_percentage=adjustment_percentage,
        applies_to=applies_to
    )
    
    session.add(adjustment)
    session.commit()
    session.refresh(adjustment)
    return adjustment


# Group Discount endpoints
@router.get("/group-discounts/")
def get_group_discounts(session: Session = Depends(get_session)):
    discounts = session.exec(select(GroupDiscountTier)).all()
    return discounts

@router.delete("/group-discounts/{discount_id}")
def delete_group_discount(discount_id: int, session: Session = Depends(get_session)):
    discount = session.get(GroupDiscountTier, discount_id)
    if not discount:
        raise HTTPException(status_code=404, detail="Group discount not found")
    
    session.delete(discount)
    session.commit()
    return {"ok": True, "message": "Group discount deleted successfully"}

@router.post("/group-discounts/")
def create_group_discount(
    min_pax: int,
    discount_percentage: float,
    discount_name: str,
    max_pax: Optional[int] = None,
    applies_to: str = "all",
    session: Session = Depends(get_session)
):
    # Validate inputs
    if min_pax < 1:
        raise HTTPException(status_code=400, detail="min_pax must be at least 1")
    
    if max_pax is not None and max_pax < min_pax:
        raise HTTPException(status_code=400, detail="max_pax must be greater than or equal to min_pax")
    
    if discount_percentage < 0 or discount_percentage > 1:
        raise HTTPException(status_code=400, detail="discount_percentage must be between 0 and 1")
    
    # Validate applies_to
    valid_types = ["all", "transport", "accommodation", "attraction", "meal"]
    if applies_to not in valid_types:
        raise HTTPException(
            status_code=400, 
            detail=f"Invalid 'applies_to' value. Must be one of: {', '.join(valid_types)}"
        )
    
    discount = GroupDiscountTier(
        min_pax=min_pax,
        max_pax=max_pax,
        discount_percentage=discount_percentage,
        discount_name=discount_name,
        applies_to=applies_to
    )
    
    session.add(discount)
    session.commit()
    session.refresh(discount)
    return discount


# Package Deal endpoints
@router.get("/package-deals/")
def get_package_deals(session: Session = Depends(get_session)):
    deals = session.exec(select(PackageDeal)).all()
    return deals

@router.delete("/package-deals/{deal_id}")
def delete_package_deal(deal_id: int, session: Session = Depends(get_session)):
    deal = session.get(PackageDeal, deal_id)
    if not deal:
        raise HTTPException(status_code=404, detail="Package deal not found")
    
    # Delete associated package items first
    session.exec(
        select(PackageItem)
        .where(PackageItem.package_id == deal_id)
    ).delete()
    
    # Delete the package deal
    session.delete(deal)
    session.commit()
    return {"ok": True, "message": "Package deal deleted successfully"}

@router.patch("/package-deals/{deal_id}")
def update_package_deal(deal_id: int, active: bool, session: Session = Depends(get_session)):
    deal = session.get(PackageDeal, deal_id)
    if not deal:
        raise HTTPException(status_code=404, detail="Package deal not found")
    
    deal.active = active
    session.commit()
    session.refresh(deal)
    return deal

@router.post("/package-deals/")
def create_package_deal(
    name: str,
    description: str,
    discount_percentage: float,
    min_items: int = 2,
    active: bool = True,
    session: Session = Depends(get_session)
):
    # Validate inputs
    if discount_percentage < 0 or discount_percentage > 1:
        raise HTTPException(status_code=400, detail="discount_percentage must be between 0 and 1")
    
    if min_items < 1:
        raise HTTPException(status_code=400, detail="min_items must be at least 1")
    
    deal = PackageDeal(
        name=name,
        description=description,
        discount_percentage=discount_percentage,
        min_items=min_items,
        active=active
    )
    
    session.add(deal)
    session.commit()
    session.refresh(deal)
    return deal


# Package Item endpoints
@router.get("/package-items/")
def get_package_items(package_id: Optional[int] = None, session: Session = Depends(get_session)):
    query = select(PackageItem)
    if package_id:
        query = query.where(PackageItem.package_id == package_id)
    
    items = session.exec(query).all()
    return items

@router.delete("/package-items/{item_id}")
def delete_package_item(item_id: int, session: Session = Depends(get_session)):
    item = session.get(PackageItem, item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Package item not found")
    
    session.delete(item)
    session.commit()
    return {"ok": True, "message": "Package item deleted successfully"}

@router.post("/package-items/")
def create_package_item(
    package_id: int,
    item_type: str,
    item_id: Optional[int] = None,
    required: bool = False,
    session: Session = Depends(get_session)
):
    # Check if package exists
    package = session.get(PackageDeal, package_id)
    if not package:
        raise HTTPException(status_code=404, detail="Package deal not found")
    
    # Validate item_type
    valid_types = ["attraction", "meal", "transport", "accommodation"]
    if item_type not in valid_types:
        raise HTTPException(
            status_code=400, 
            detail=f"Invalid 'item_type' value. Must be one of: {', '.join(valid_types)}"
        )
    
    # Check if item_id exists if provided
    if item_id is not None:
        if item_type == "attraction":
            from .models import Attraction
            item = session.get(Attraction, item_id)
            if not item:
                raise HTTPException(status_code=404, detail=f"Attraction with ID {item_id} not found")
        elif item_type == "meal":
            from .models import Meal
            item = session.get(Meal, item_id)
            if not item:
                raise HTTPException(status_code=404, detail=f"Meal with ID {item_id} not found")
        elif item_type == "transport":
            from .models import SegmentTemplate
            item = session.get(SegmentTemplate, item_id)
            if not item:
                raise HTTPException(status_code=404, detail=f"Transport segment with ID {item_id} not found")
        elif item_type == "accommodation":
            from .models import Accommodation
            item = session.get(Accommodation, item_id)
            if not item:
                raise HTTPException(status_code=404, detail=f"Accommodation with ID {item_id} not found")
    
    package_item = PackageItem(
        package_id=package_id,
        item_type=item_type,
        item_id=item_id,
        required=required
    )
    
    session.add(package_item)
    session.commit()
    session.refresh(package_item)
    return package_item


# Price calculation utilities
@router.get("/calculate-price/")
def calculate_adjusted_price(
    base_price: float,
    travel_date: date_type,
    pax_count: int,
    item_type: str = "all",
    session: Session = Depends(get_session)
):
    from .utils import apply_price_adjustments
    
    # Validate item_type
    valid_types = ["all", "transport", "accommodation", "attraction", "meal"]
    if item_type not in valid_types:
        raise HTTPException(
            status_code=400, 
            detail=f"Invalid 'item_type' value. Must be one of: {', '.join(valid_types)}"
        )
    
    adjusted_price = apply_price_adjustments(
        base_price=base_price,
        travel_date=travel_date,
        pax_count=pax_count,
        item_type=item_type,
        session=session
    )
    
    # Calculate factors individually for explanation
    from .utils import get_seasonal_adjustment, get_group_discount
    
    seasonal_factor = get_seasonal_adjustment(session, travel_date, item_type)
    group_discount_factor = get_group_discount(session, pax_count, item_type)
    
    return {
        "original_price": base_price,
        "adjusted_price": adjusted_price,
        "factors": {
            "seasonal_adjustment": seasonal_factor,
            "group_discount": group_discount_factor
        }
    }


# ── Import History endpoints ───────────────────────────────────────────────

@router.get("/import-history/")
def get_import_history(
    status: Optional[str] = None,
    data_type: Optional[str] = None,
    limit: int = 50,
    session: Session = Depends(get_session)
):
    """
    Get the import history records with optional filtering.
    
    Args:
        status: Optional filter by import status
        data_type: Optional filter by data type
        limit: Maximum number of records to return
        
    Returns:
        List of ImportHistory records
    """
    from sqlalchemy import desc
    query = select(ImportHistory).order_by(desc(ImportHistory.timestamp)).limit(limit)
    
    if status:
        try:
            import_status = ImportStatus(status)
            query = query.where(ImportHistory.status == import_status)
        except ValueError:
            # Invalid status, ignore the filter
            pass
    
    if data_type:
        query = query.where(ImportHistory.data_type == data_type)
    
    return session.exec(query).all()

@router.get("/import-history/{import_id}")
def get_import_record(import_id: int, session: Session = Depends(get_session)):
    """
    Get a specific import history record with its error records.
    
    Args:
        import_id: The ID of the import history record
        
    Returns:
        ImportHistory record with related error records
    """
    import_record = session.get(ImportHistory, import_id)
    if not import_record:
        raise HTTPException(status_code=404, detail="Import record not found")
    
    # Get related error records
    error_records = session.exec(
        select(ImportErrorRecord)
        .where(ImportErrorRecord.import_id == import_id)
        .order_by(ImportErrorRecord.row_number)
    ).all()
    
    # We'll return a dictionary instead of directly the model
    # to add the error records and safely handle the JSON properties
    return {
        "id": import_record.id,
        "file_name": import_record.file_name,
        "data_type": import_record.data_type,
        "timestamp": import_record.timestamp,
        "imported_by": import_record.imported_by,
        "status": import_record.status,
        "rows_processed": import_record.rows_processed,
        "rows_imported": import_record.rows_imported,
        "rows_updated": import_record.rows_updated,
        "rows_failed": import_record.rows_failed,
        "summary": import_record.summary,
        "retry_count": import_record.retry_count,
        "last_retry": import_record.last_retry,
        "data_hash": import_record.data_hash,
        "errors": import_record.errors,
        "warnings": import_record.warnings,
        "error_records": [
            {
                "id": er.id,
                "row_number": er.row_number,
                "field_name": er.field_name,
                "error_message": er.error_message,
                "error_type": er.error_type,
                "resolved": er.resolved,
                "resolution_notes": er.resolution_notes,
                "row_data": er.row_data
            }
            for er in error_records
        ]
    }

@router.post("/import-history/{import_id}/retry")
def retry_import_record(import_id: int, session: Session = Depends(get_session)):
    """
    Retry a failed import.
    
    Args:
        import_id: The ID of the import history record to retry
        
    Returns:
        Result of the retry operation
    """
    import_record = session.get(ImportHistory, import_id)
    if not import_record:
        raise HTTPException(status_code=404, detail="Import record not found")
    
    if import_record.status == ImportStatus.COMPLETED:
        return {"success": False, "message": "Import already completed successfully"}
    
    # Call the retry function from bulk_load.py
    from .bulk_load import retry_import
    try:
        summary = retry_import(import_id)
        return {
            "success": True, 
            "message": f"Import retried successfully. Results: {summary}"
        }
    except Exception as e:
        return {"success": False, "message": f"Error retrying import: {str(e)}"}

@router.patch("/import-history/error/{error_id}")
def resolve_import_error(
    error_id: int, 
    resolved: bool = True,
    resolution_notes: Optional[str] = None,
    session: Session = Depends(get_session)
):
    """
    Mark an import error as resolved or unresolved.
    
    Args:
        error_id: The ID of the error record
        resolved: Whether the error is resolved (True) or not (False)
        resolution_notes: Optional notes about the resolution
        
    Returns:
        The updated error record
    """
    error_record = session.get(ImportErrorRecord, error_id)
    if not error_record:
        raise HTTPException(status_code=404, detail="Error record not found")
    
    error_record.resolved = resolved
    if resolution_notes:
        error_record.resolution_notes = resolution_notes
    
    session.commit()
    session.refresh(error_record)
    
    return {
        "id": error_record.id,
        "import_id": error_record.import_id,
        "row_number": error_record.row_number,
        "field_name": error_record.field_name,
        "error_message": error_record.error_message,
        "error_type": error_record.error_type,
        "resolved": error_record.resolved,
        "resolution_notes": error_record.resolution_notes,
        "row_data": error_record.row_data
    }
