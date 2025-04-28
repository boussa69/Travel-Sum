from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session

from ..database import get_session
from ..models import Tour, AppUser
from ..auth import get_current_user
from pydantic import BaseModel

router = APIRouter(
    prefix="/admin", 
    tags=["admin"]
)

class TourMarginUpdate(BaseModel):
    margin_pct: float

@router.patch("/tour/{tour_id}/margin")
def update_tour_margin(
    tour_id: int, 
    data: TourMarginUpdate,
    session: Session = Depends(get_session),
    user: AppUser = Depends(get_current_user)
):
    """
    Update the margin percentage of a tour.
    Only managers and admins are allowed to change the margin.
    """
    # Check if user has permission to update margins (manager or admin only)
    if user.role not in ["manager", "admin"]:
        raise HTTPException(403, "Permission denied: Only managers and admins can update tour margins")
    
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")
    
    # Validate margin percentage
    if data.margin_pct < 0 or data.margin_pct > 1:
        raise HTTPException(400, "Margin percentage must be between 0 and 1")
    
    # Update margin
    tour.margin_pct = data.margin_pct
    session.add(tour)
    session.commit()
    session.refresh(tour)
    
    return {"detail": "Tour margin updated successfully", "new_margin_pct": tour.margin_pct}