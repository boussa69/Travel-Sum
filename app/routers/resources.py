# app/routers/resources.py
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse
from sqlmodel import Session, select, or_
from datetime import datetime, date, time

from ..database import get_session
from ..models import Resource, ResourceBooking, ResourceUnavailability, ResourceType, ResourceStatus, VehicleType
from ..auth import get_current_user

router = APIRouter(prefix="/resources", tags=["resources"])

# ── Resource Management API Endpoints ──

@router.get("/", response_class=HTMLResponse)
async def resources_page(request: Request, session: Session = Depends(get_session)):
    """Render the resources management page"""
    resources = session.exec(select(Resource)).all()
    vehicle_types = session.exec(select(VehicleType)).all()
    
    from ..main import templates
    return templates.TemplateResponse(
        "resources.html", 
        {
            "request": request,
            "resources": resources,
            "vehicle_types": vehicle_types
        }
    )

@router.get("/api/list")
async def list_resources(
    resource_type: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    session: Session = Depends(get_session)
):
    """Get filtered list of resources"""
    query = select(Resource)
    
    # Apply filters
    if resource_type:
        query = query.where(Resource.type == resource_type)
    
    if status:
        query = query.where(Resource.status == status)
    
    if search:
        query = query.where(
            or_(
                Resource.name.contains(search),
                Resource.description.contains(search),
                Resource.notes.contains(search)
            )
        )
    
    resources = session.exec(query).all()
    
    # Format response with additional computed fields
    resource_list = []
    for resource in resources:
        resource_dict = {
            "id": resource.id,
            "name": resource.name,
            "type": resource.type,
            "status": resource.status,
            "description": resource.description,
            "capacity": resource.capacity,
            "hourly_rate": resource.hourly_rate,
            "daily_rate": resource.daily_rate,
            "notes": resource.notes,
            "license_plate": resource.license_plate,
            "year": resource.year,
            "model": resource.model,
            "languages": resource.languages,
            "specializations": resource.specializations,
            "vehicle_type_id": resource.vehicle_type_id
        }
        resource_list.append(resource_dict)
    
    return {"resources": resource_list}

@router.post("/api/create")
async def create_resource(
    resource_data: dict,
    session: Session = Depends(get_session)
):
    """Create a new resource"""
    try:
        # Validate resource type
        resource_type = ResourceType(resource_data.get("type"))
        status = ResourceStatus(resource_data.get("status", "available"))
        
        # Create the resource
        new_resource = Resource(
            name=resource_data.get("name"),
            type=resource_type,
            status=status,
            description=resource_data.get("description", ""),
            capacity=resource_data.get("capacity"),
            hourly_rate=resource_data.get("hourly_rate"),
            daily_rate=resource_data.get("daily_rate"),
            notes=resource_data.get("notes", ""),
            vehicle_type_id=resource_data.get("vehicle_type_id"),
            license_plate=resource_data.get("license_plate"),
            year=resource_data.get("year"),
            model=resource_data.get("model"),
            languages=resource_data.get("languages"),
            specializations=resource_data.get("specializations")
        )
        
        session.add(new_resource)
        session.commit()
        session.refresh(new_resource)
        
        return {
            "success": True,
            "message": "Resource created successfully",
            "resource": {
                "id": new_resource.id,
                "name": new_resource.name,
                "type": new_resource.type,
                "status": new_resource.status
            }
        }
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid resource type or status: {str(e)}")
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating resource: {str(e)}")

@router.get("/api/{resource_id}")
async def get_resource(resource_id: int, session: Session = Depends(get_session)):
    """Get a specific resource by ID"""
    resource = session.get(Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    return {
        "id": resource.id,
        "name": resource.name,
        "type": resource.type,
        "status": resource.status,
        "description": resource.description,
        "capacity": resource.capacity,
        "hourly_rate": resource.hourly_rate,
        "daily_rate": resource.daily_rate,
        "notes": resource.notes,
        "license_plate": resource.license_plate,
        "year": resource.year,
        "model": resource.model,
        "languages": resource.languages,
        "specializations": resource.specializations,
        "vehicle_type_id": resource.vehicle_type_id
    }

@router.put("/api/{resource_id}")
async def update_resource(
    resource_id: int,
    resource_data: dict,
    session: Session = Depends(get_session)
):
    """Update an existing resource"""
    resource = session.get(Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    try:
        # Update fields
        if "name" in resource_data:
            resource.name = resource_data["name"]
        if "type" in resource_data:
            resource.type = ResourceType(resource_data["type"])
        if "status" in resource_data:
            resource.status = ResourceStatus(resource_data["status"])
        if "description" in resource_data:
            resource.description = resource_data["description"]
        if "capacity" in resource_data:
            resource.capacity = resource_data["capacity"]
        if "hourly_rate" in resource_data:
            resource.hourly_rate = resource_data["hourly_rate"]
        if "daily_rate" in resource_data:
            resource.daily_rate = resource_data["daily_rate"]
        if "notes" in resource_data:
            resource.notes = resource_data["notes"]
        if "license_plate" in resource_data:
            resource.license_plate = resource_data["license_plate"]
        if "year" in resource_data:
            resource.year = resource_data["year"]
        if "model" in resource_data:
            resource.model = resource_data["model"]
        if "languages" in resource_data:
            resource.languages = resource_data["languages"]
        if "specializations" in resource_data:
            resource.specializations = resource_data["specializations"]
        if "vehicle_type_id" in resource_data:
            resource.vehicle_type_id = resource_data["vehicle_type_id"]
        
        session.commit()
        session.refresh(resource)
        
        return {
            "success": True,
            "message": "Resource updated successfully",
            "resource": {
                "id": resource.id,
                "name": resource.name,
                "type": resource.type,
                "status": resource.status
            }
        }
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid resource type or status: {str(e)}")
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Error updating resource: {str(e)}")

@router.delete("/api/{resource_id}")
async def delete_resource(resource_id: int, session: Session = Depends(get_session)):
    """Delete a resource"""
    resource = session.get(Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    try:
        # Check if resource has any bookings
        existing_bookings = session.exec(
            select(ResourceBooking).where(ResourceBooking.resource_id == resource_id)
        ).all()
        
        if existing_bookings:
            # Don't delete if there are bookings, just mark as unavailable
            resource.status = ResourceStatus.UNAVAILABLE
            session.commit()
            return {
                "success": True,
                "message": "Resource marked as unavailable due to existing bookings",
                "action": "status_changed"
            }
        else:
            # Safe to delete
            session.delete(resource)
            session.commit()
            return {
                "success": True,
                "message": "Resource deleted successfully",
                "action": "deleted"
            }
            
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Error deleting resource: {str(e)}")

# ── Resource Booking Management ──

@router.get("/api/{resource_id}/bookings")
async def get_resource_bookings(
    resource_id: int,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    session: Session = Depends(get_session)
):
    """Get bookings for a specific resource"""
    query = select(ResourceBooking).where(ResourceBooking.resource_id == resource_id)
    
    if start_date:
        query = query.where(ResourceBooking.booking_date >= datetime.strptime(start_date, "%Y-%m-%d").date())
    
    if end_date:
        query = query.where(ResourceBooking.booking_date <= datetime.strptime(end_date, "%Y-%m-%d").date())
    
    bookings = session.exec(query).all()
    
    booking_list = []
    for booking in bookings:
        booking_list.append({
            "id": booking.id,
            "tour_id": booking.tour_id,
            "segment_id": booking.segment_id,
            "booking_date": booking.booking_date.isoformat(),
            "start_time": booking.start_time.isoformat(),
            "end_time": booking.end_time.isoformat(),
            "status": booking.status
        })
    
    return {"bookings": booking_list}

@router.post("/api/{resource_id}/unavailable")
async def mark_resource_unavailable(
    resource_id: int,
    unavailable_data: dict,
    session: Session = Depends(get_session)
):
    """Mark a resource as unavailable for a specific period"""
    resource = session.get(Resource, resource_id)
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    
    try:
        unavailable_period = ResourceUnavailability(
            resource_id=resource_id,
            start_date=datetime.strptime(unavailable_data["start_date"], "%Y-%m-%d").date(),
            end_date=datetime.strptime(unavailable_data["end_date"], "%Y-%m-%d").date(),
            start_time=datetime.strptime(unavailable_data["start_time"], "%H:%M").time() if unavailable_data.get("start_time") else None,
            end_time=datetime.strptime(unavailable_data["end_time"], "%H:%M").time() if unavailable_data.get("end_time") else None,
            reason=unavailable_data.get("reason", "Manual unavailability")
        )
        
        session.add(unavailable_period)
        session.commit()
        
        return {
            "success": True,
            "message": "Resource marked as unavailable for the specified period"
        }
        
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Error marking resource unavailable: {str(e)}")

@router.get("/api/availability")
async def check_resource_availability(
    resource_type: Optional[str] = None,
    date: Optional[str] = None,
    start_time: Optional[str] = None,
    end_time: Optional[str] = None,
    session: Session = Depends(get_session)
):
    """Check resource availability for a specific time period"""
    query = select(Resource).where(Resource.status == ResourceStatus.AVAILABLE)
    
    if resource_type:
        query = query.where(Resource.type == resource_type)
    
    available_resources = session.exec(query).all()
    
    if not date:
        # Return all available resources if no date specified
        return {"available_resources": [{"id": r.id, "name": r.name, "type": r.type} for r in available_resources]}
    
    check_date = datetime.strptime(date, "%Y-%m-%d").date()
    
    # Filter out resources that are unavailable on the specified date
    truly_available = []
    for resource in available_resources:
        # Check for unavailability periods
        unavailable = session.exec(
            select(ResourceUnavailability).where(
                ResourceUnavailability.resource_id == resource.id,
                ResourceUnavailability.start_date <= check_date,
                ResourceUnavailability.end_date >= check_date
            )
        ).first()
        
        if unavailable:
            continue
            
        # Check for existing bookings if time is specified
        if start_time and end_time:
            check_start = datetime.strptime(start_time, "%H:%M").time()
            check_end = datetime.strptime(end_time, "%H:%M").time()
            
            conflicting_booking = session.exec(
                select(ResourceBooking).where(
                    ResourceBooking.resource_id == resource.id,
                    ResourceBooking.booking_date == check_date,
                    ResourceBooking.start_time < check_end,
                    ResourceBooking.end_time > check_start
                )
            ).first()
            
            if conflicting_booking:
                continue
        
        truly_available.append({
            "id": resource.id,
            "name": resource.name,
            "type": resource.type,
            "capacity": resource.capacity,
            "hourly_rate": resource.hourly_rate,
            "daily_rate": resource.daily_rate
        })
    
    return {"available_resources": truly_available}