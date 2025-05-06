from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel import Session, select
from sqlalchemy.orm import selectinload
from datetime import date, datetime, time, timedelta
from typing import List, Optional

from pydantic import BaseModel
import logging

from ..database import get_session
from ..models import (
    Resource, ResourceBooking, ResourceUnavailability, ScheduleConflict,
    Tour, DaySegment, CityStay
)

router = APIRouter(
    prefix="/schedule",
    tags=["schedule"]
)

# Pydantic models for request/response
class ResourceCreate(BaseModel):
    name: str
    type: str
    status: str = "available"
    description: Optional[str] = None
    hourly_rate: Optional[float] = None
    daily_rate: Optional[float] = None
    vehicle_type_id: Optional[int] = None
    capacity: Optional[int] = None
    license_plate: Optional[str] = None
    year: Optional[int] = None
    model: Optional[str] = None
    languages: Optional[str] = None
    specializations: Optional[str] = None

class BookingCreate(BaseModel):
    resource_id: int
    segment_id: int
    tour_id: int
    booking_date: date
    start_time: time
    end_time: time
    status: str = "confirmed"

class UnavailabilityCreate(BaseModel):
    resource_id: int
    start_date: date
    end_date: date
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    reason: str

class ConflictUpdate(BaseModel):
    resolution_status: str
    resolution_notes: Optional[str] = None

class CalendarDay(BaseModel):
    date: date
    bookings: List[dict] = []
    unavailable: List[dict] = []
    is_conflict: bool = False

class CalendarMonth(BaseModel):
    year: int
    month: int
    days: List[CalendarDay] = []


# Resources endpoints
@router.get("/resources/")
async def get_all_resources(session: Session = Depends(get_session)):
    """Get all resources"""
    resources = session.exec(select(Resource)).all()
    return resources

@router.post("/resources/")
async def create_resource(resource: ResourceCreate, session: Session = Depends(get_session)):
    """Create a new resource"""
    db_resource = Resource(**resource.dict())
    session.add(db_resource)
    session.commit()
    session.refresh(db_resource)
    return db_resource

@router.get("/resources/{resource_id}")
async def get_resource(resource_id: int, session: Session = Depends(get_session)):
    """Get a specific resource by ID"""
    resource = session.get(Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    return resource

@router.put("/resources/{resource_id}")
async def update_resource(resource_id: int, resource: ResourceCreate, session: Session = Depends(get_session)):
    """Update a resource"""
    db_resource = session.get(Resource, resource_id)
    if not db_resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    resource_data = resource.dict(exclude_unset=True)
    for key, value in resource_data.items():
        setattr(db_resource, key, value)
    
    session.add(db_resource)
    session.commit()
    session.refresh(db_resource)
    return db_resource

@router.delete("/resources/{resource_id}")
async def delete_resource(resource_id: int, session: Session = Depends(get_session)):
    """Delete a resource"""
    resource = session.get(Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    session.delete(resource)
    session.commit()
    return {"message": "Resource deleted successfully"}


# Bookings endpoints
@router.get("/bookings/")
async def get_bookings(
    resource_id: Optional[int] = None,
    tour_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    session: Session = Depends(get_session)
):
    """Get bookings with optional filters"""
    query = select(ResourceBooking)
    
    if resource_id:
        query = query.where(ResourceBooking.resource_id == resource_id)
    if tour_id:
        query = query.where(ResourceBooking.tour_id == tour_id)
    if start_date:
        query = query.where(ResourceBooking.booking_date >= start_date)
    if end_date:
        query = query.where(ResourceBooking.booking_date <= end_date)
    
    bookings = session.exec(query).all()
    return bookings

@router.post("/bookings/")
async def create_booking(booking: BookingCreate, session: Session = Depends(get_session)):
    """Create a new booking"""
    # Verify that the resource exists
    resource = session.get(Resource, booking.resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    # Verify that the segment exists
    segment = session.get(DaySegment, booking.segment_id)
    if not segment:
        raise HTTPException(status_code=404, detail="Segment not found")
    
    # Verify that the tour exists
    tour = session.get(Tour, booking.tour_id)
    if not tour:
        raise HTTPException(status_code=404, detail="Tour not found")
    
    # Check if resource is available (not in unavailability periods)
    unavailability_query = select(ResourceUnavailability).where(
        ResourceUnavailability.resource_id == booking.resource_id,
        ResourceUnavailability.start_date <= booking.booking_date,
        ResourceUnavailability.end_date >= booking.booking_date
    )
    
    unavailability = session.exec(unavailability_query).first()
    if unavailability:
        # Check if the time overlaps with the unavailability period
        if unavailability.start_time is None or (
            booking.start_time <= unavailability.end_time and
            booking.end_time >= unavailability.start_time
        ):
            raise HTTPException(
                status_code=400, 
                detail=f"Resource is unavailable on {booking.booking_date} during this time"
            )
    
    # Check for overlapping bookings
    overlap_query = select(ResourceBooking).where(
        ResourceBooking.resource_id == booking.resource_id,
        ResourceBooking.booking_date == booking.booking_date,
        ResourceBooking.start_time <= booking.end_time,
        ResourceBooking.end_time >= booking.start_time
    )
    
    overlapping_booking = session.exec(overlap_query).first()
    if overlapping_booking:
        # Create a conflict record instead of raising an exception
        conflict = ScheduleConflict(
            resource_id=booking.resource_id,
            booking1_id=overlapping_booking.id,
            conflict_type="overlap",
            resolution_status="unresolved"
        )
        
        # Create the booking anyway for manual resolution
        db_booking = ResourceBooking(**booking.dict())
        session.add(db_booking)
        session.commit()
        session.refresh(db_booking)
        
        # Now update the conflict with the new booking ID
        conflict.booking2_id = db_booking.id
        session.add(conflict)
        session.commit()
        
        return {
            "booking": db_booking,
            "warning": "Booking created but conflicts with an existing booking",
            "conflict_id": conflict.id
        }
    
    db_booking = ResourceBooking(**booking.dict())
    session.add(db_booking)
    session.commit()
    session.refresh(db_booking)
    return db_booking

@router.get("/bookings/{booking_id}")
async def get_booking(booking_id: int, session: Session = Depends(get_session)):
    """Get a specific booking by ID"""
    booking = session.get(ResourceBooking, booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    return booking

@router.put("/bookings/{booking_id}")
async def update_booking(booking_id: int, booking: BookingCreate, session: Session = Depends(get_session)):
    """Update a booking"""
    db_booking = session.get(ResourceBooking, booking_id)
    if not db_booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    booking_data = booking.dict(exclude_unset=True)
    for key, value in booking_data.items():
        setattr(db_booking, key, value)
    
    session.add(db_booking)
    session.commit()
    session.refresh(db_booking)
    return db_booking

@router.delete("/bookings/{booking_id}")
async def delete_booking(booking_id: int, session: Session = Depends(get_session)):
    """Delete a booking"""
    booking = session.get(ResourceBooking, booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Check if this booking is part of any conflicts
    conflict_query = select(ScheduleConflict).where(
        (ScheduleConflict.booking1_id == booking_id) | 
        (ScheduleConflict.booking2_id == booking_id)
    )
    
    conflicts = session.exec(conflict_query).all()
    
    # Delete the conflicts first
    for conflict in conflicts:
        session.delete(conflict)
    
    # Then delete the booking
    session.delete(booking)
    session.commit()
    return {"message": "Booking and related conflicts deleted successfully"}


# Unavailability endpoints
@router.get("/unavailability/")
async def get_unavailability_periods(
    resource_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    session: Session = Depends(get_session)
):
    """Get unavailability periods with optional filters"""
    query = select(ResourceUnavailability)
    
    if resource_id:
        query = query.where(ResourceUnavailability.resource_id == resource_id)
    if start_date:
        query = query.where(ResourceUnavailability.end_date >= start_date)
    if end_date:
        query = query.where(ResourceUnavailability.start_date <= end_date)
    
    unavailability = session.exec(query).all()
    return unavailability

@router.post("/unavailability/")
async def create_unavailability(unavail: UnavailabilityCreate, session: Session = Depends(get_session)):
    """Create a new unavailability period"""
    # Verify that the resource exists
    resource = session.get(Resource, unavail.resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    # Check for any bookings during this period
    booking_query = select(ResourceBooking).where(
        ResourceBooking.resource_id == unavail.resource_id,
        ResourceBooking.booking_date >= unavail.start_date,
        ResourceBooking.booking_date <= unavail.end_date
    )
    
    affected_bookings = session.exec(booking_query).all()
    
    # Create the unavailability period
    db_unavail = ResourceUnavailability(
        resource_id=unavail.resource_id,
        start_date=unavail.start_date,
        end_date=unavail.end_date,
        start_time=unavail.start_time,
        end_time=unavail.end_time,
        reason=unavail.reason
    )
    
    session.add(db_unavail)
    session.commit()
    session.refresh(db_unavail)
    
    # Also update the resource status if this is current
    today = date.today()
    if unavail.start_date <= today <= unavail.end_date:
        resource.status = "unavailable"
        session.add(resource)
        session.commit()
    
    # Return a warning if bookings are affected
    if affected_bookings:
        return {
            "unavailability": db_unavail,
            "warning": f"{len(affected_bookings)} existing booking(s) affected by this unavailability period"
        }
    
    return db_unavail

@router.delete("/unavailability/{unavail_id}")
async def delete_unavailability(unavail_id: int, session: Session = Depends(get_session)):
    """Delete an unavailability period"""
    unavail = session.get(ResourceUnavailability, unavail_id)
    if not unavail:
        raise HTTPException(status_code=404, detail="Unavailability period not found")
    
    # If this affected the resource status, check if it needs to be updated
    resource = session.get(Resource, unavail.resource_id)
    if resource and resource.status == "unavailable":
        # Check if there are other current unavailability periods
        today = date.today()
        query = select(ResourceUnavailability).where(
            ResourceUnavailability.resource_id == unavail.resource_id,
            ResourceUnavailability.id != unavail_id,
            ResourceUnavailability.start_date <= today,
            ResourceUnavailability.end_date >= today
        )
        
        other_current_unavail = session.exec(query).first()
        if not other_current_unavail:
            # Check if the resource has any current bookings
            booking_query = select(ResourceBooking).where(
                ResourceBooking.resource_id == unavail.resource_id,
                ResourceBooking.booking_date == today,
                ResourceBooking.status == "confirmed"
            )
            
            current_booking = session.exec(booking_query).first()
            if current_booking:
                resource.status = "booked"
            else:
                resource.status = "available"
            
            session.add(resource)
    
    session.delete(unavail)
    session.commit()
    return {"message": "Unavailability period deleted successfully"}


# Conflicts endpoints
@router.get("/conflicts/")
async def get_conflicts(
    resolution_status: Optional[str] = Query(None, regex="^(unresolved|resolved|ignored)$"),
    session: Session = Depends(get_session)
):
    """Get booking conflicts with optional filters"""
    query = select(ScheduleConflict)
    
    if resolution_status:
        query = query.where(ScheduleConflict.resolution_status == resolution_status)
    
    conflicts = session.exec(query).all()
    return conflicts

@router.get("/conflicts/{conflict_id}")
async def get_conflict(conflict_id: int, session: Session = Depends(get_session)):
    """Get a specific conflict by ID"""
    conflict = session.get(ScheduleConflict, conflict_id)
    if not conflict:
        raise HTTPException(status_code=404, detail="Conflict not found")
    
    # Also include the bookings involved in the conflict
    booking1 = session.get(ResourceBooking, conflict.booking1_id)
    booking2 = session.get(ResourceBooking, conflict.booking2_id)
    
    return {
        "conflict": conflict,
        "booking1": booking1,
        "booking2": booking2
    }

@router.put("/conflicts/{conflict_id}")
async def resolve_conflict(
    conflict_id: int, 
    update: ConflictUpdate, 
    session: Session = Depends(get_session)
):
    """Resolve a booking conflict"""
    conflict = session.get(ScheduleConflict, conflict_id)
    if not conflict:
        raise HTTPException(status_code=404, detail="Conflict not found")
    
    conflict.resolution_status = update.resolution_status
    if update.resolution_notes:
        conflict.resolution_notes = update.resolution_notes
    
    session.add(conflict)
    session.commit()
    session.refresh(conflict)
    return conflict


# Calendar view endpoint
@router.get("/calendar/month/{year}/{month}")
async def get_calendar_month(
    year: int, 
    month: int, 
    resource_id: Optional[int] = None,
    session: Session = Depends(get_session)
):
    """Get calendar data for a specific month"""
    # Create a date object for the first day of the month
    first_day = date(year, month, 1)
    
    # Calculate the last day of the month
    if month == 12:
        last_day = date(year + 1, 1, 1) - timedelta(days=1)
    else:
        last_day = date(year, month + 1, 1) - timedelta(days=1)
    
    # Initialize the calendar data
    calendar_data = CalendarMonth(year=year, month=month)
    
    # Prepare query filters for bookings
    booking_query = select(ResourceBooking).where(
        ResourceBooking.booking_date >= first_day,
        ResourceBooking.booking_date <= last_day
    )
    
    # Prepare query filters for unavailability periods
    unavail_query = select(ResourceUnavailability).where(
        (ResourceUnavailability.start_date <= last_day) & 
        (ResourceUnavailability.end_date >= first_day)
    )
    
    # Add resource filter if specified
    if resource_id:
        booking_query = booking_query.where(ResourceBooking.resource_id == resource_id)
        unavail_query = unavail_query.where(ResourceUnavailability.resource_id == resource_id)
    
    # Get conflicts
    conflict_query = select(ScheduleConflict).join(
        ResourceBooking, 
        ScheduleConflict.booking1_id == ResourceBooking.id
    ).where(
        (ScheduleConflict.resolution_status == "unresolved") &
        (ResourceBooking.booking_date >= first_day) &
        (ResourceBooking.booking_date <= last_day)
    )
    
    if resource_id:
        conflict_query = conflict_query.where(ScheduleConflict.resource_id == resource_id)
    
    # Execute the queries
    bookings = session.exec(booking_query).all()
    unavailability = session.exec(unavail_query).all()
    conflicts = session.exec(conflict_query).all()
    
    # Create a set of dates with conflicts
    conflict_dates = set()
    for conflict in conflicts:
        booking1 = session.get(ResourceBooking, conflict.booking1_id)
        if booking1:
            conflict_dates.add(booking1.booking_date)
    
    # Process each day in the month
    days = []
    current_date = first_day
    while current_date <= last_day:
        day_data = {
            "date": current_date.isoformat(),
            "bookings": [],
            "unavailable": [],
            "is_conflict": current_date in conflict_dates
        }
        
        # Add bookings for this day
        for booking in bookings:
            if booking.booking_date == current_date:
                day_data["bookings"].append({
                    "id": booking.id,
                    "resource_id": booking.resource_id,
                    "tour_id": booking.tour_id,
                    "segment_id": booking.segment_id,
                    "start_time": booking.start_time.isoformat(),
                    "end_time": booking.end_time.isoformat(),
                    "status": booking.status
                })
        
        # Add unavailability periods for this day
        for unavail in unavailability:
            if unavail.start_date <= current_date <= unavail.end_date:
                is_all_day = unavail.start_time is None
                unavail_data = {
                    "id": unavail.id,
                    "resource_id": unavail.resource_id,
                    "reason": unavail.reason,
                    "is_all_day": is_all_day
                }
                
                if not is_all_day:
                    unavail_data["start_time"] = unavail.start_time.isoformat()
                    unavail_data["end_time"] = unavail.end_time.isoformat()
                
                day_data["unavailable"].append(unavail_data)
        
        days.append(day_data)
        current_date += timedelta(days=1)
    
    calendar_data.days = days
    return calendar_data