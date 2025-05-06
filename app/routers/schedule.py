from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from sqlalchemy import and_, or_, func, between
from datetime import datetime, date, time, timedelta
from typing import List, Optional
import calendar
from pydantic import BaseModel

from ..database import get_session
from ..models import (
    Resource, ResourceBooking, ResourceUnavailability, 
    ScheduleConflict, Tour, DaySegment, ResourceType, ResourceStatus
)
from ..auth import get_current_user

router = APIRouter(
    prefix="/schedule", 
    tags=["schedule"]
)

# ---- API Models ----
class ResourceCreate(BaseModel):
    name: str
    type: ResourceType
    status: ResourceStatus = ResourceStatus.AVAILABLE
    description: Optional[str] = None
    capacity: Optional[int] = None
    hourly_rate: Optional[float] = None
    daily_rate: Optional[float] = None
    notes: Optional[str] = None
    vehicle_type_id: Optional[int] = None
    license_plate: Optional[str] = None
    year: Optional[int] = None
    model: Optional[str] = None
    languages: Optional[str] = None
    specializations: Optional[str] = None

class ResourceUpdate(BaseModel):
    name: Optional[str] = None
    status: Optional[ResourceStatus] = None
    description: Optional[str] = None
    capacity: Optional[int] = None
    hourly_rate: Optional[float] = None
    daily_rate: Optional[float] = None
    notes: Optional[str] = None
    vehicle_type_id: Optional[int] = None
    license_plate: Optional[str] = None
    year: Optional[int] = None
    model: Optional[str] = None
    languages: Optional[str] = None
    specializations: Optional[str] = None

class UnavailabilityCreate(BaseModel):
    resource_id: int
    start_date: date
    end_date: date
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    reason: str

class BookingCreate(BaseModel):
    resource_id: int
    segment_id: int
    tour_id: int
    booking_date: date
    start_time: time
    end_time: time
    status: str = "confirmed"

class ConflictResolution(BaseModel):
    resolution_status: str
    resolution_notes: Optional[str] = None

class CalendarDay(BaseModel):
    date: date
    bookings: List[dict]
    unavailable: List[dict]
    is_conflict: bool = False

class CalendarMonth(BaseModel):
    year: int
    month: int
    days: List[CalendarDay]

# ---- Resource Management Endpoints ----
@router.post("/resources/", response_model=Resource)
def create_resource(resource: ResourceCreate, session: Session = Depends(get_session)):
    """Create a new resource (vehicle, guide, driver, etc.)"""
    db_resource = Resource(**resource.dict())
    session.add(db_resource)
    session.commit()
    session.refresh(db_resource)
    return db_resource

@router.get("/resources/", response_model=List[Resource])
def get_resources(
    resource_type: Optional[ResourceType] = None,
    status: Optional[ResourceStatus] = None,
    session: Session = Depends(get_session)
):
    """Get all resources, optionally filtered by type and status"""
    query = select(Resource)
    
    if resource_type:
        query = query.where(Resource.type == resource_type)
    
    if status:
        query = query.where(Resource.status == status)
    
    resources = session.exec(query).all()
    return resources

@router.get("/resources/{resource_id}", response_model=Resource)
def get_resource(resource_id: int, session: Session = Depends(get_session)):
    """Get a specific resource by ID"""
    resource = session.get(Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    return resource

@router.put("/resources/{resource_id}", response_model=Resource)
def update_resource(
    resource_id: int, 
    resource_update: ResourceUpdate, 
    session: Session = Depends(get_session)
):
    """Update a resource"""
    db_resource = session.get(Resource, resource_id)
    if not db_resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    update_data = resource_update.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_resource, key, value)
    
    session.add(db_resource)
    session.commit()
    session.refresh(db_resource)
    return db_resource

@router.delete("/resources/{resource_id}")
def delete_resource(resource_id: int, session: Session = Depends(get_session)):
    """Delete a resource"""
    resource = session.get(Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    session.delete(resource)
    session.commit()
    return {"detail": "Resource deleted successfully"}

# ---- Unavailability Management Endpoints ----
@router.post("/unavailability/", response_model=ResourceUnavailability)
def create_unavailability(
    unavailability: UnavailabilityCreate, 
    session: Session = Depends(get_session)
):
    """Create a new unavailability period for a resource"""
    db_unavailability = ResourceUnavailability(**unavailability.dict())
    session.add(db_unavailability)
    session.commit()
    session.refresh(db_unavailability)
    return db_unavailability

@router.get("/unavailability/", response_model=List[ResourceUnavailability])
def get_unavailability(
    resource_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    session: Session = Depends(get_session)
):
    """Get all unavailability periods, optionally filtered by resource and date range"""
    query = select(ResourceUnavailability)
    
    if resource_id:
        query = query.where(ResourceUnavailability.resource_id == resource_id)
    
    if start_date and end_date:
        # Get periods that overlap with the requested date range
        query = query.where(
            or_(
                and_(
                    ResourceUnavailability.start_date <= end_date,
                    ResourceUnavailability.end_date >= start_date
                )
            )
        )
    
    unavailability = session.exec(query).all()
    return unavailability

# ---- Booking Management Endpoints ----
@router.post("/bookings/", response_model=ResourceBooking)
def create_booking(booking: BookingCreate, session: Session = Depends(get_session)):
    """Create a new resource booking"""
    # Check if the resource is available
    resource = session.get(Resource, booking.resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    if resource.status != ResourceStatus.AVAILABLE:
        raise HTTPException(
            status_code=400, 
            detail=f"Resource is not available. Current status: {resource.status}"
        )
    
    # Check for existing bookings that might conflict
    conflicts = check_for_conflicts(
        session=session,
        resource_id=booking.resource_id,
        booking_date=booking.booking_date,
        start_time=booking.start_time,
        end_time=booking.end_time,
        exclude_booking_id=None
    )
    
    # Create the booking
    db_booking = ResourceBooking(**booking.dict())
    session.add(db_booking)
    session.commit()
    session.refresh(db_booking)
    
    # If there are conflicts, record them but still allow the booking
    if conflicts:
        for conflict in conflicts:
            db_conflict = ScheduleConflict(
                resource_id=booking.resource_id,
                booking1_id=db_booking.id,
                booking2_id=conflict.id,
                conflict_type="overlap",
                resolution_status="unresolved"
            )
            session.add(db_conflict)
        session.commit()
        
        return db_booking
    
    return db_booking

@router.get("/bookings/", response_model=List[ResourceBooking])
def get_bookings(
    resource_id: Optional[int] = None,
    tour_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    session: Session = Depends(get_session)
):
    """Get all bookings, optionally filtered by resource, tour, and date range"""
    query = select(ResourceBooking)
    
    if resource_id:
        query = query.where(ResourceBooking.resource_id == resource_id)
    
    if tour_id:
        query = query.where(ResourceBooking.tour_id == tour_id)
    
    if start_date and end_date:
        query = query.where(
            and_(
                ResourceBooking.booking_date >= start_date,
                ResourceBooking.booking_date <= end_date
            )
        )
    
    bookings = session.exec(query).all()
    return bookings

@router.delete("/bookings/{booking_id}")
def delete_booking(booking_id: int, session: Session = Depends(get_session)):
    """Cancel a booking"""
    booking = session.get(ResourceBooking, booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Delete any conflicts related to this booking
    conflicts = session.exec(
        select(ScheduleConflict).where(
            or_(
                ScheduleConflict.booking1_id == booking_id,
                ScheduleConflict.booking2_id == booking_id
            )
        )
    ).all()
    
    for conflict in conflicts:
        session.delete(conflict)
    
    session.delete(booking)
    session.commit()
    return {"detail": "Booking deleted successfully"}

# ---- Conflict Management Endpoints ----
@router.get("/conflicts/", response_model=List[ScheduleConflict])
def get_conflicts(
    resource_id: Optional[int] = None,
    resolution_status: Optional[str] = None,
    session: Session = Depends(get_session)
):
    """Get all conflicts, optionally filtered by resource and resolution status"""
    query = select(ScheduleConflict)
    
    if resource_id:
        query = query.where(ScheduleConflict.resource_id == resource_id)
    
    if resolution_status:
        query = query.where(ScheduleConflict.resolution_status == resolution_status)
    
    conflicts = session.exec(query).all()
    return conflicts

@router.put("/conflicts/{conflict_id}", response_model=ScheduleConflict)
def resolve_conflict(
    conflict_id: int, 
    resolution: ConflictResolution, 
    session: Session = Depends(get_session)
):
    """Resolve a conflict"""
    conflict = session.get(ScheduleConflict, conflict_id)
    if not conflict:
        raise HTTPException(status_code=404, detail="Conflict not found")
    
    conflict.resolution_status = resolution.resolution_status
    conflict.resolution_notes = resolution.resolution_notes
    
    session.add(conflict)
    session.commit()
    session.refresh(conflict)
    return conflict

# ---- Calendar View Endpoints ----
@router.get("/calendar/month/{year}/{month}", response_model=CalendarMonth)
def get_month_calendar(
    year: int,
    month: int,
    resource_id: Optional[int] = None,
    session: Session = Depends(get_session)
):
    """Get a calendar view for a specific month"""
    # Validate the month
    if month < 1 or month > 12:
        raise HTTPException(status_code=400, detail="Month must be between 1 and 12")
    
    # Get number of days in the month
    _, num_days = calendar.monthrange(year, month)
    
    # Create start and end dates for the month
    start_date = date(year, month, 1)
    end_date = date(year, month, num_days)
    
    # Get all bookings for the month
    query = select(ResourceBooking)
    if resource_id:
        query = query.where(ResourceBooking.resource_id == resource_id)
    
    query = query.where(
        and_(
            ResourceBooking.booking_date >= start_date,
            ResourceBooking.booking_date <= end_date
        )
    )
    bookings = session.exec(query).all()
    
    # Get all unavailability periods for the month
    unavail_query = select(ResourceUnavailability)
    if resource_id:
        unavail_query = unavail_query.where(ResourceUnavailability.resource_id == resource_id)
    
    unavail_query = unavail_query.where(
        or_(
            and_(
                ResourceUnavailability.start_date <= end_date,
                ResourceUnavailability.end_date >= start_date
            )
        )
    )
    unavailability = session.exec(unavail_query).all()
    
    # Get all conflicts for the month
    conflicts_query = select(ScheduleConflict)
    if resource_id:
        conflicts_query = conflicts_query.where(ScheduleConflict.resource_id == resource_id)
    conflicts = session.exec(conflicts_query).all()
    
    # Map bookings by date
    booking_by_date = {}
    for booking in bookings:
        if booking.booking_date not in booking_by_date:
            booking_by_date[booking.booking_date] = []
        
        booking_data = {
            "id": booking.id,
            "resource_id": booking.resource_id,
            "segment_id": booking.segment_id,
            "tour_id": booking.tour_id,
            "start_time": booking.start_time.isoformat(),
            "end_time": booking.end_time.isoformat(),
            "status": booking.status
        }
        booking_by_date[booking.booking_date].append(booking_data)
    
    # Map unavailability by date
    unavail_by_date = {}
    for unavail in unavailability:
        current_date = unavail.start_date
        while current_date <= unavail.end_date:
            if current_date not in unavail_by_date:
                unavail_by_date[current_date] = []
            
            unavail_data = {
                "id": unavail.id,
                "resource_id": unavail.resource_id,
                "reason": unavail.reason,
                "start_time": unavail.start_time.isoformat() if unavail.start_time else None,
                "end_time": unavail.end_time.isoformat() if unavail.end_time else None,
                "is_all_day": unavail.start_time is None or unavail.end_time is None
            }
            unavail_by_date[current_date].append(unavail_data)
            current_date += timedelta(days=1)
    
    # Map conflicts by date
    conflict_by_booking = {}
    for conflict in conflicts:
        if conflict.booking1_id not in conflict_by_booking:
            conflict_by_booking[conflict.booking1_id] = []
        if conflict.booking2_id not in conflict_by_booking:
            conflict_by_booking[conflict.booking2_id] = []
        
        conflict_by_booking[conflict.booking1_id].append(conflict)
        conflict_by_booking[conflict.booking2_id].append(conflict)
    
    # Create calendar days
    days = []
    for day in range(1, num_days + 1):
        current_date = date(year, month, day)
        
        # Get bookings for this day
        day_bookings = booking_by_date.get(current_date, [])
        
        # Get unavailability for this day
        day_unavail = unavail_by_date.get(current_date, [])
        
        # Check if there are conflicts on this day
        has_conflict = False
        for booking in day_bookings:
            if booking["id"] in conflict_by_booking:
                has_conflict = True
                break
        
        days.append(CalendarDay(
            date=current_date,
            bookings=day_bookings,
            unavailable=day_unavail,
            is_conflict=has_conflict
        ))
    
    return CalendarMonth(year=year, month=month, days=days)

# ---- Utility Functions ----
def check_for_conflicts(session, resource_id, booking_date, start_time, end_time, exclude_booking_id=None):
    """Check for conflicts with existing bookings"""
    query = select(ResourceBooking).where(
        and_(
            ResourceBooking.resource_id == resource_id,
            ResourceBooking.booking_date == booking_date,
            or_(
                # The new booking starts during an existing booking
                and_(
                    ResourceBooking.start_time <= start_time,
                    ResourceBooking.end_time > start_time
                ),
                # The new booking ends during an existing booking
                and_(
                    ResourceBooking.start_time < end_time,
                    ResourceBooking.end_time >= end_time
                ),
                # The new booking completely contains an existing booking
                and_(
                    ResourceBooking.start_time >= start_time,
                    ResourceBooking.end_time <= end_time
                )
            )
        )
    )
    
    if exclude_booking_id:
        query = query.where(ResourceBooking.id != exclude_booking_id)
    
    return session.exec(query).all()