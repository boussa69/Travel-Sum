# app/routers/scheduling.py
from fastapi import APIRouter, Depends, HTTPException, Request, Query
from fastapi.responses import HTMLResponse
from sqlmodel import Session, select
from typing import List, Optional, Dict, Any
from datetime import datetime, date, time, timedelta
from dataclasses import dataclass
import logging

from ..database import get_session
from ..models import (
    Resource, ResourceBooking, ResourceUnavailability, ScheduleConflict,
    Tour, DaySegment, ResourceType, ResourceStatus
)
from pydantic import BaseModel

logger = logging.getLogger(__name__)
router = APIRouter()

@dataclass
class ConflictInfo:
    """Information about a scheduling conflict"""
    resource_id: int
    resource_name: str
    booking1_id: int
    booking2_id: int
    conflict_type: str
    date: date
    time_overlap: str
    severity: str  # "critical", "warning", "minor"

@dataclass
class AvailabilitySlot:
    """A time slot when a resource is available"""
    resource_id: int
    date: date
    start_time: time
    end_time: time
    duration_minutes: int

@dataclass
class ScheduleSuggestion:
    """A suggestion for optimal resource scheduling"""
    resource_id: int
    resource_name: str
    suggested_date: date
    suggested_start_time: time
    suggested_end_time: time
    confidence_score: float
    reason: str

# ── Conflict Detection ──────────────────────────────────────────────────────────
@router.get("/api/conflicts")
async def get_conflicts(
    resource_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    session: Session = Depends(get_session)
) -> List[ConflictInfo]:
    """Get all scheduling conflicts for resources"""
    
    query = select(ResourceBooking).where(ResourceBooking.status == "confirmed")
    
    if resource_id:
        query = query.where(ResourceBooking.resource_id == resource_id)
    if start_date:
        query = query.where(ResourceBooking.booking_date >= start_date)
    if end_date:
        query = query.where(ResourceBooking.booking_date <= end_date)
    
    bookings = session.exec(query).all()
    conflicts = []
    
    # Check for overlapping bookings
    for i, booking1 in enumerate(bookings):
        for booking2 in bookings[i+1:]:
            if (booking1.resource_id == booking2.resource_id and 
                booking1.booking_date == booking2.booking_date):
                
                conflict = check_time_overlap(booking1, booking2)
                if conflict:
                    conflicts.append(conflict)
    
    return conflicts

def check_time_overlap(booking1: ResourceBooking, booking2: ResourceBooking) -> Optional[ConflictInfo]:
    """Check if two bookings overlap and return conflict info"""
    
    # Convert times to datetime for easier comparison
    date_obj = booking1.booking_date
    start1 = datetime.combine(date_obj, booking1.start_time)
    end1 = datetime.combine(date_obj, booking1.end_time)
    start2 = datetime.combine(date_obj, booking2.start_time)
    end2 = datetime.combine(date_obj, booking2.end_time)
    
    # Check for overlap
    if start1 < end2 and start2 < end1:
        overlap_start = max(start1, start2)
        overlap_end = min(end1, end2)
        overlap_duration = overlap_end - overlap_start
        
        # Determine severity based on overlap duration
        overlap_minutes = overlap_duration.total_seconds() / 60
        if overlap_minutes >= 60:
            severity = "critical"
        elif overlap_minutes >= 30:
            severity = "warning"
        else:
            severity = "minor"
        
        return ConflictInfo(
            resource_id=booking1.resource_id,
            resource_name=booking1.resource.name,
            booking1_id=booking1.id,
            booking2_id=booking2.id,
            conflict_type="time_overlap",
            date=booking1.booking_date,
            time_overlap=f"{overlap_start.strftime('%H:%M')} - {overlap_end.strftime('%H:%M')}",
            severity=severity
        )
    
    return None

# ── Availability Checking ───────────────────────────────────────────────────────
@router.get("/api/availability")
async def get_availability(
    resource_id: Optional[int] = None,
    resource_type: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    duration_minutes: Optional[int] = 60,
    session: Session = Depends(get_session)
) -> List[AvailabilitySlot]:
    """Get available time slots for resources"""
    
    if not start_date:
        start_date = date.today()
    if not end_date:
        end_date = start_date + timedelta(days=30)
    
    # Get resources to check
    query = select(Resource).where(Resource.status == ResourceStatus.AVAILABLE)
    if resource_id:
        query = query.where(Resource.id == resource_id)
    if resource_type:
        query = query.where(Resource.type == resource_type)
    
    resources = session.exec(query).all()
    availability_slots = []
    
    for resource in resources:
        slots = find_available_slots(resource, start_date, end_date, duration_minutes, session)
        availability_slots.extend(slots)
    
    return availability_slots

def find_available_slots(
    resource: Resource,
    start_date: date,
    end_date: date,
    duration_minutes: int,
    session: Session
) -> List[AvailabilitySlot]:
    """Find available time slots for a specific resource"""
    
    slots = []
    current_date = start_date
    
    while current_date <= end_date:
        # Check if resource is unavailable on this date
        unavailable = session.exec(
            select(ResourceUnavailability).where(
                ResourceUnavailability.resource_id == resource.id,
                ResourceUnavailability.start_date <= current_date,
                ResourceUnavailability.end_date >= current_date
            )
        ).first()
        
        if unavailable:
            current_date += timedelta(days=1)
            continue
        
        # Get existing bookings for this date
        bookings = session.exec(
            select(ResourceBooking).where(
                ResourceBooking.resource_id == resource.id,
                ResourceBooking.booking_date == current_date,
                ResourceBooking.status == "confirmed"
            ).order_by(ResourceBooking.start_time)
        ).all()
        
        # Find gaps between bookings
        available_slots = find_gaps_in_schedule(bookings, current_date, duration_minutes)
        
        for slot in available_slots:
            slots.append(AvailabilitySlot(
                resource_id=resource.id,
                date=current_date,
                start_time=slot['start_time'],
                end_time=slot['end_time'],
                duration_minutes=slot['duration_minutes']
            ))
        
        current_date += timedelta(days=1)
    
    return slots

def find_gaps_in_schedule(
    bookings: List[ResourceBooking],
    booking_date: date,
    min_duration: int
) -> List[Dict[str, Any]]:
    """Find available time gaps between bookings"""
    
    gaps = []
    
    # Working hours (can be made configurable)
    work_start = time(8, 0)
    work_end = time(18, 0)
    
    if not bookings:
        # Entire day is available
        total_minutes = (datetime.combine(booking_date, work_end) - 
                        datetime.combine(booking_date, work_start)).total_seconds() / 60
        if total_minutes >= min_duration:
            gaps.append({
                'start_time': work_start,
                'end_time': work_end,
                'duration_minutes': int(total_minutes)
            })
        return gaps
    
    # Check gap before first booking
    first_booking = bookings[0]
    if first_booking.start_time > work_start:
        gap_duration = (datetime.combine(booking_date, first_booking.start_time) -
                       datetime.combine(booking_date, work_start)).total_seconds() / 60
        if gap_duration >= min_duration:
            gaps.append({
                'start_time': work_start,
                'end_time': first_booking.start_time,
                'duration_minutes': int(gap_duration)
            })
    
    # Check gaps between bookings
    for i in range(len(bookings) - 1):
        current_booking = bookings[i]
        next_booking = bookings[i + 1]
        
        if current_booking.end_time < next_booking.start_time:
            gap_duration = (datetime.combine(booking_date, next_booking.start_time) -
                           datetime.combine(booking_date, current_booking.end_time)).total_seconds() / 60
            if gap_duration >= min_duration:
                gaps.append({
                    'start_time': current_booking.end_time,
                    'end_time': next_booking.start_time,
                    'duration_minutes': int(gap_duration)
                })
    
    # Check gap after last booking
    last_booking = bookings[-1]
    if last_booking.end_time < work_end:
        gap_duration = (datetime.combine(booking_date, work_end) -
                       datetime.combine(booking_date, last_booking.end_time)).total_seconds() / 60
        if gap_duration >= min_duration:
            gaps.append({
                'start_time': last_booking.end_time,
                'end_time': work_end,
                'duration_minutes': int(gap_duration)
            })
    
    return gaps

# ── Scheduling Suggestions ──────────────────────────────────────────────────────
@router.get("/api/suggestions")
async def get_scheduling_suggestions(
    resource_type: Optional[str] = None,
    required_date: Optional[date] = None,
    duration_minutes: Optional[int] = 60,
    priority: Optional[int] = 1,
    session: Session = Depends(get_session)
) -> List[ScheduleSuggestion]:
    """Get intelligent scheduling suggestions"""
    
    suggestions = []
    
    # Get available resources
    query = select(Resource).where(Resource.status == ResourceStatus.AVAILABLE)
    if resource_type:
        query = query.where(Resource.type == resource_type)
    
    resources = session.exec(query).all()
    
    for resource in resources:
        suggestion = generate_optimal_suggestion(
            resource, required_date, duration_minutes, priority, session
        )
        if suggestion:
            suggestions.append(suggestion)
    
    # Sort by confidence score (highest first)
    suggestions.sort(key=lambda x: x.confidence_score, reverse=True)
    
    return suggestions

def generate_optimal_suggestion(
    resource: Resource,
    required_date: Optional[date],
    duration_minutes: int,
    priority: int,
    session: Session
) -> Optional[ScheduleSuggestion]:
    """Generate optimal scheduling suggestion for a resource"""
    
    # If no specific date required, find the best date in the next 7 days
    if not required_date:
        start_date = date.today()
        end_date = start_date + timedelta(days=7)
    else:
        start_date = required_date
        end_date = required_date
    
    # Find available slots
    available_slots = find_available_slots(resource, start_date, end_date, duration_minutes, session)
    
    if not available_slots:
        return None
    
    # Score each slot based on various factors
    best_slot = None
    best_score = 0
    
    for slot in available_slots:
        score = calculate_slot_score(slot, resource, priority, session)
        if score > best_score:
            best_score = score
            best_slot = slot
    
    if best_slot:
        return ScheduleSuggestion(
            resource_id=resource.id,
            resource_name=resource.name,
            suggested_date=best_slot.date,
            suggested_start_time=best_slot.start_time,
            suggested_end_time=best_slot.end_time,
            confidence_score=best_score,
            reason=f"Optimal slot with {best_slot.duration_minutes} minutes available"
        )
    
    return None

def calculate_slot_score(
    slot: AvailabilitySlot,
    resource: Resource,
    priority: int,
    session: Session
) -> float:
    """Calculate a score for a time slot based on various factors"""
    
    score = 0.0
    
    # Base score for having the slot
    score += 10.0
    
    # Prefer morning slots (8-12) for higher priority bookings
    if priority >= 2 and slot.start_time < time(12, 0):
        score += 5.0
    
    # Prefer afternoon slots (12-17) for lower priority bookings
    if priority == 1 and slot.start_time >= time(12, 0):
        score += 3.0
    
    # Bonus for longer available durations
    if slot.duration_minutes > 120:
        score += 3.0
    elif slot.duration_minutes > 60:
        score += 2.0
    
    # Prefer dates closer to today
    days_from_today = (slot.date - date.today()).days
    if days_from_today <= 2:
        score += 4.0
    elif days_from_today <= 5:
        score += 2.0
    
    # Check resource utilization for the day
    daily_bookings = session.exec(
        select(ResourceBooking).where(
            ResourceBooking.resource_id == resource.id,
            ResourceBooking.booking_date == slot.date,
            ResourceBooking.status == "confirmed"
        )
    ).all()
    
    # Slight penalty for heavily booked days
    if len(daily_bookings) >= 3:
        score -= 1.0
    
    return max(score, 0.0)

# ── Automatic Conflict Resolution ───────────────────────────────────────────────
@router.post("/api/resolve-conflicts")
async def resolve_conflicts(
    resource_id: Optional[int] = None,
    auto_resolve: bool = False,
    session: Session = Depends(get_session)
):
    """Attempt to resolve scheduling conflicts automatically"""
    
    conflicts = await get_conflicts(resource_id=resource_id, session=session)
    
    if not conflicts:
        return {"message": "No conflicts found", "resolved": 0}
    
    resolved_count = 0
    
    for conflict in conflicts:
        if auto_resolve:
            # Try to automatically resolve by moving flexible bookings
            if attempt_auto_resolution(conflict, session):
                resolved_count += 1
        else:
            # Just log the conflict for manual resolution
            logger.warning(f"Conflict detected: {conflict}")
    
    return {
        "message": f"Processed {len(conflicts)} conflicts",
        "resolved": resolved_count,
        "conflicts": conflicts
    }

def attempt_auto_resolution(conflict: ConflictInfo, session: Session) -> bool:
    """Attempt to automatically resolve a conflict"""
    
    # Get the conflicting bookings
    booking1 = session.get(ResourceBooking, conflict.booking1_id)
    booking2 = session.get(ResourceBooking, conflict.booking2_id)
    
    if not booking1 or not booking2:
        return False
    
    # Only move flexible bookings
    flexible_booking = None
    if booking1.flexible and not booking2.flexible:
        flexible_booking = booking1
    elif booking2.flexible and not booking1.flexible:
        flexible_booking = booking2
    elif booking1.flexible and booking2.flexible:
        # Move the lower priority booking
        flexible_booking = booking1 if booking1.priority < booking2.priority else booking2
    
    if not flexible_booking:
        return False
    
    # Try to find an alternative slot
    alternative_slots = find_available_slots(
        flexible_booking.resource,
        flexible_booking.booking_date,
        flexible_booking.booking_date + timedelta(days=7),
        60,  # Assume 60 minutes duration
        session
    )
    
    if alternative_slots:
        # Move to the first available slot
        best_slot = alternative_slots[0]
        flexible_booking.booking_date = best_slot.date
        flexible_booking.start_time = best_slot.start_time
        flexible_booking.end_time = best_slot.end_time
        flexible_booking.updated_at = datetime.now()
        
        session.add(flexible_booking)
        session.commit()
        
        logger.info(f"Automatically resolved conflict by moving booking {flexible_booking.id}")
        return True

@router.get("/api/resources")
async def get_resources_by_type(
    type: Optional[str] = Query(None, description="Filter by resource type"),
    session: Session = Depends(get_session)
):
    """Get resources, optionally filtered by type"""
    try:
        query = select(Resource)
        
        if type:
            query = query.where(Resource.type == type)
        
        resources = session.exec(query).all()
        
        return [
            {
                "id": resource.id,
                "name": resource.name,
                "type": resource.type,
                "description": resource.description,
                "status": resource.status
            }
            for resource in resources
        ]
    except Exception as e:
        logger.error(f"Error getting resources: {e}")
        raise HTTPException(status_code=500, detail="Failed to get resources")
    
    return False

# ── Bulk Scheduling Operations ──────────────────────────────────────────────────
@router.post("/api/bulk-schedule")
async def bulk_schedule_resources(
    tour_id: int,
    optimization_strategy: str = "minimize_conflicts",  # or "minimize_costs", "minimize_duration"
    session: Session = Depends(get_session)
):
    """Schedule all resources for a tour using optimization algorithms"""
    
    # Get tour and its segments
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(status_code=404, detail="Tour not found")
    
    segments = session.exec(
        select(DaySegment).where(DaySegment.tour_id == tour_id)
    ).all()
    
    if not segments:
        return {"message": "No segments found for tour", "scheduled": 0}
    
    scheduled_count = 0
    scheduling_results = []
    
    for segment in segments:
        # Find optimal resource for this segment
        optimal_resource = find_optimal_resource_for_segment(segment, optimization_strategy, session)
        
        if optimal_resource:
            # Create booking
            booking = ResourceBooking(
                resource_id=optimal_resource.id,
                segment_id=segment.id,
                tour_id=tour_id,
                booking_date=segment.date,
                start_time=segment.start_time or time(9, 0),
                end_time=segment.end_time or time(17, 0),
                status="confirmed",
                priority=2,  # Medium priority for bulk operations
                flexible=True,  # Allow flexibility for optimization
                created_at=datetime.now(),
                updated_at=datetime.now()
            )
            
            session.add(booking)
            scheduled_count += 1
            
            scheduling_results.append({
                "segment_id": segment.id,
                "resource_id": optimal_resource.id,
                "resource_name": optimal_resource.name,
                "date": segment.date,
                "status": "scheduled"
            })
        else:
            scheduling_results.append({
                "segment_id": segment.id,
                "resource_id": None,
                "resource_name": None,
                "date": segment.date,
                "status": "no_resource_available"
            })
    
    session.commit()
    
    return {
        "message": f"Bulk scheduling completed for tour {tour_id}",
        "scheduled": scheduled_count,
        "total_segments": len(segments),
        "results": scheduling_results
    }

def find_optimal_resource_for_segment(
    segment: DaySegment,
    optimization_strategy: str,
    session: Session
) -> Optional[Resource]:
    """Find the optimal resource for a segment based on strategy"""
    
    # This is a simplified implementation
    # In production, this would use more sophisticated algorithms
    
    # Get available resources that could handle this segment
    available_resources = session.exec(
        select(Resource).where(
            Resource.status == ResourceStatus.AVAILABLE,
            Resource.type == ResourceType.VEHICLE  # Assuming vehicle segments
        )
    ).all()
    
    if not available_resources:
        return None
    
    # Simple optimization: choose the resource with lowest daily rate
    if optimization_strategy == "minimize_costs":
        return min(available_resources, key=lambda r: r.daily_rate or 999999)
    
    # Default: first available resource
    return available_resources[0]

# ── Calendar Integration ────────────────────────────────────────────────────────
@router.get("/calendar", response_class=HTMLResponse)
async def calendar_page(request: Request, session: Session = Depends(get_session)):
    """Enhanced calendar page with scheduling features"""
    
    # Get recent bookings for calendar display
    recent_bookings = session.exec(
        select(ResourceBooking)
        .where(ResourceBooking.booking_date >= date.today())
        .order_by(ResourceBooking.booking_date, ResourceBooking.start_time)
        .limit(50)
    ).all()
    
    # Get conflicts for display
    conflicts = await get_conflicts(session=session)
    
    from ..main import templates
    return templates.TemplateResponse(
        "calendar.html",
        {
            "request": request,
            "bookings": recent_bookings,
            "conflicts": conflicts,
            "today": date.today()
        }
    )

# ── Resource Utilization Analytics ──────────────────────────────────────────────
@router.get("/api/utilization")
async def get_resource_utilization(
    resource_id: Optional[int] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    session: Session = Depends(get_session)
):
    """Get resource utilization statistics"""
    
    if not start_date:
        start_date = date.today() - timedelta(days=30)
    if not end_date:
        end_date = date.today()
    
    query = select(ResourceBooking).where(
        ResourceBooking.booking_date >= start_date,
        ResourceBooking.booking_date <= end_date,
        ResourceBooking.status == "confirmed"
    )
    
    if resource_id:
        query = query.where(ResourceBooking.resource_id == resource_id)
    
    bookings = session.exec(query).all()
    
    # Calculate utilization metrics
    utilization_stats = {}
    
    for booking in bookings:
        resource_id = booking.resource_id
        if resource_id not in utilization_stats:
            utilization_stats[resource_id] = {
                "resource_name": booking.resource.name,
                "total_bookings": 0,
                "total_hours": 0,
                "revenue": 0,
                "utilization_percentage": 0
            }
        
        stats = utilization_stats[resource_id]
        stats["total_bookings"] += 1
        
        # Calculate hours
        duration = datetime.combine(date.today(), booking.end_time) - datetime.combine(date.today(), booking.start_time)
        hours = duration.total_seconds() / 3600
        stats["total_hours"] += hours
        
        # Calculate revenue
        if booking.resource.hourly_rate:
            stats["revenue"] += hours * booking.resource.hourly_rate
        elif booking.resource.daily_rate:
            stats["revenue"] += booking.resource.daily_rate
    
    # Calculate utilization percentages
    total_days = (end_date - start_date).days + 1
    working_hours_per_day = 8  # Assume 8-hour work day
    
    for resource_id, stats in utilization_stats.items():
        total_available_hours = total_days * working_hours_per_day
        stats["utilization_percentage"] = (stats["total_hours"] / total_available_hours) * 100 if total_available_hours > 0 else 0
    
    return {
        "period": {
            "start_date": start_date,
            "end_date": end_date,
            "total_days": total_days
        },
        "utilization_stats": utilization_stats
    }

# ── Booking Management ──────────────────────────────────────────────────────────
class BookingCreate(BaseModel):
    resource_id: int
    booking_date: date
    start_time: time
    end_time: time
    priority: int = 1
    flexible: bool = False
    notes: Optional[str] = None

@router.post("/api/schedule-booking")
async def create_booking(
    booking_data: BookingCreate,
    session: Session = Depends(get_session)
):
    """Create a new resource booking"""
    
    # Validate resource exists and is available
    resource = session.get(Resource, booking_data.resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    if resource.status != ResourceStatus.AVAILABLE:
        raise HTTPException(status_code=400, detail="Resource is not available")
    
    # Check for conflicts
    existing_bookings = session.exec(
        select(ResourceBooking).where(
            ResourceBooking.resource_id == booking_data.resource_id,
            ResourceBooking.booking_date == booking_data.booking_date,
            ResourceBooking.status == "confirmed"
        )
    ).all()
    
    # Check for time conflicts
    start_datetime = datetime.combine(booking_data.booking_date, booking_data.start_time)
    end_datetime = datetime.combine(booking_data.booking_date, booking_data.end_time)
    
    for existing in existing_bookings:
        existing_start = datetime.combine(existing.booking_date, existing.start_time)
        existing_end = datetime.combine(existing.booking_date, existing.end_time)
        
        if start_datetime < existing_end and end_datetime > existing_start:
            raise HTTPException(
                status_code=409, 
                detail=f"Time conflict with existing booking from {existing.start_time} to {existing.end_time}"
            )
    
    # Create booking (using nullable foreign keys for demonstration)
    booking = ResourceBooking(
        resource_id=booking_data.resource_id,
        segment_id=None,  # Make nullable for demonstration
        tour_id=None,     # Make nullable for demonstration
        booking_date=booking_data.booking_date,
        start_time=booking_data.start_time,
        end_time=booking_data.end_time,
        status="confirmed",
        priority=booking_data.priority,
        flexible=booking_data.flexible,
        created_at=datetime.now(),
        updated_at=datetime.now()
    )
    
    session.add(booking)
    session.commit()
    session.refresh(booking)
    
    return {
        "success": True,
        "booking_id": booking.id,
        "message": "Booking created successfully"
    }

@router.get("/api/bookings")
async def get_bookings(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    resource_id: Optional[int] = None,
    session: Session = Depends(get_session)
):
    """Get bookings for calendar display"""
    
    query = select(ResourceBooking).where(ResourceBooking.status == "confirmed")
    
    if start_date:
        query = query.where(ResourceBooking.booking_date >= start_date)
    if end_date:
        query = query.where(ResourceBooking.booking_date <= end_date)
    if resource_id:
        query = query.where(ResourceBooking.resource_id == resource_id)
    
    bookings = session.exec(query.order_by(ResourceBooking.booking_date, ResourceBooking.start_time)).all()
    
    booking_list = []
    for booking in bookings:
        booking_list.append({
            "id": booking.id,
            "resource_id": booking.resource_id,
            "resource_name": booking.resource.name,
            "resource_type": booking.resource.type.value,
            "date": booking.booking_date.isoformat(),
            "start_time": booking.start_time.strftime("%H:%M"),
            "end_time": booking.end_time.strftime("%H:%M"),
            "priority": booking.priority,
            "flexible": booking.flexible,
            "status": booking.status
        })
    
    return booking_list

@router.post("/api/schedule")
async def schedule_resource(
    booking_data: dict,
    session: Session = Depends(get_session)
):
    """Create a new resource booking"""
    try:
        # Create new booking
        booking = ResourceBooking(
            resource_id=booking_data["resource_id"],
            booking_date=datetime.strptime(booking_data["booking_date"], "%Y-%m-%d").date(),
            start_time=datetime.strptime(booking_data["start_time"], "%H:%M").time(),
            end_time=datetime.strptime(booking_data["end_time"], "%H:%M").time(),
            priority=booking_data["priority"],
            flexible=booking_data.get("flexible", False),
            notes=booking_data.get("notes", ""),
            status=booking_data.get("status", "confirmed"),
            created_at=datetime.now(),
            updated_at=datetime.now()
        )
        
        session.add(booking)
        session.commit()
        session.refresh(booking)
        
        return {
            "message": "Resource scheduled successfully",
            "booking_id": booking.id,
            "resource_id": booking.resource_id,
            "date": booking.booking_date.isoformat(),
            "start_time": booking.start_time.strftime("%H:%M"),
            "end_time": booking.end_time.strftime("%H:%M")
        }
    except Exception as e:
        logger.error(f"Error scheduling resource: {e}")
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to schedule resource: {str(e)}")

@router.post("/api/scheduling-suggestions")
async def get_scheduling_suggestions(
    request_data: dict,
    session: Session = Depends(get_session)
):
    """Get scheduling suggestions for a resource type and time slot"""
    try:
        resource_type = request_data["resource_type"]
        date_str = request_data["date"]
        start_time_str = request_data["start_time"]
        end_time_str = request_data["end_time"]
        
        # Parse date and times
        booking_date = datetime.strptime(date_str, "%Y-%m-%d").date()
        start_time = datetime.strptime(start_time_str, "%H:%M").time()
        end_time = datetime.strptime(end_time_str, "%H:%M").time()
        
        # Get available resources of the specified type
        resources = session.exec(
            select(Resource).where(
                Resource.type == resource_type,
                Resource.status == "AVAILABLE"
            )
        ).all()
        
        suggestions = []
        
        for resource in resources:
            # Check if resource is available at the requested time
            conflicting_bookings = session.exec(
                select(ResourceBooking).where(
                    ResourceBooking.resource_id == resource.id,
                    ResourceBooking.booking_date == booking_date,
                    ResourceBooking.status == "confirmed",
                    ResourceBooking.start_time < end_time,
                    ResourceBooking.end_time > start_time
                )
            ).all()
            
            if not conflicting_bookings:
                # Resource is available
                confidence_score = 95  # High confidence for direct match
                suggestions.append({
                    "resource_id": resource.id,
                    "resource_name": resource.name,
                    "resource_type": resource.type,
                    "date": date_str,
                    "start_time": start_time_str,
                    "end_time": end_time_str,
                    "confidence_score": confidence_score
                })
        
        # Sort by confidence score (highest first)
        suggestions.sort(key=lambda x: x["confidence_score"], reverse=True)
        
        return suggestions[:5]  # Return top 5 suggestions
        
    except Exception as e:
        logger.error(f"Error getting scheduling suggestions: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get suggestions: {str(e)}")