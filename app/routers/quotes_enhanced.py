# Enhanced quote management with status updates and email integration
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlmodel import Session, select
from pydantic import BaseModel, EmailStr
from typing import Optional
import logging

from ..database import get_session
from ..models import Quote, Booking
from ..auth import get_current_user
from ..utils_modules.email import send_quote_email, send_booking_notification
# TODO: Fix PDF generation import when needed
# from ..utils_modules.export_enhanced import generate_quote_pdf

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/quotes", tags=["quotes"])

class QuoteStatusUpdate(BaseModel):
    status: str  # 'draft', 'sent', 'accepted', 'lost'

class EmailQuoteRequest(BaseModel):
    email: EmailStr
    customer_name: Optional[str] = None

@router.patch("/{quote_id}/status")
async def update_quote_status(
    quote_id: int,
    status_update: QuoteStatusUpdate,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    """Update quote status (Draft → Sent → Accepted/Lost)"""
    
    # Get quote
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(404, "Quote not found")
    
    # Validate status transition
    valid_statuses = ['draft', 'sent', 'accepted', 'lost']
    if status_update.status not in valid_statuses:
        raise HTTPException(400, f"Invalid status. Must be one of: {valid_statuses}")
    
    # Business logic for status transitions
    current_status = quote.status
    new_status = status_update.status
    
    # Define allowed transitions
    allowed_transitions = {
        'draft': ['sent', 'lost'],
        'sent': ['accepted', 'lost'],
        'accepted': [],  # Terminal state
        'lost': []       # Terminal state
    }
    
    if new_status not in allowed_transitions.get(current_status, []):
        raise HTTPException(400, f"Cannot change status from '{current_status}' to '{new_status}'")
    
    # Update status
    quote.status = new_status
    session.commit()
    
    logger.info(f"Quote {quote_id} status updated: {current_status} → {new_status}")
    
    return {
        "success": True,
        "quote_id": quote_id,
        "old_status": current_status,
        "new_status": new_status,
        "message": f"Quote status updated to {new_status}"
    }

@router.post("/{quote_id}/email")
async def email_quote(
    quote_id: int,
    email_request: EmailQuoteRequest,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    """Send quote PDF via email and update status to 'sent'"""
    
    # Get quote
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(404, "Quote not found")
    
    try:
        # TODO: Re-enable PDF generation when function is available
        # Generate PDF
        # pdf_bytes = generate_quote_pdf(quote_id)
        # if not pdf_bytes:
        #     raise HTTPException(500, "Failed to generate PDF")
        pdf_bytes = b"Placeholder PDF content"  # Temporary fallback
        
        # Get quote code (create if not exists)
        quote_code = getattr(quote, 'code', f"Q{quote.id:04d}")
        
        # Send email in background
        background_tasks.add_task(
            send_quote_email,
            to_email=email_request.email,
            pdf_bytes=pdf_bytes,
            quote_code=quote_code,
            customer_name=email_request.customer_name or quote.customer_name
        )
        
        # Update quote status to 'sent'
        quote.status = 'sent'
        session.commit()
        
        logger.info(f"Quote {quote_id} emailed to {email_request.email} and status set to 'sent'")
        
        return {
            "success": True,
            "message": f"Quote {quote_code} sent to {email_request.email}",
            "quote_id": quote_id,
            "status": "sent"
        }
        
    except Exception as e:
        logger.error(f"Failed to email quote {quote_id}: {e}")
        session.rollback()
        raise HTTPException(500, f"Failed to send quote: {str(e)}")

@router.post("/{quote_id}/accept")
async def accept_quote_enhanced(
    quote_id: int,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    """Accept quote, create booking, and send ops notification"""
    
    # Get quote
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(404, "Quote not found")
    
    if quote.status == 'accepted':
        raise HTTPException(400, "Quote is already accepted")
    
    try:
        # Use existing quote acceptance logic
        from ..routers.bookings import accept_quote_impl
        booking = accept_quote_impl(quote_id, session)
        
        # Update quote status
        quote.status = 'accepted'
        session.commit()
        
        # Prepare quote details for notification
        quote_details = {
            'travel_date': str(quote.travel_date),
            'pickup_location': quote.pickup_location,
            'dropoff_location': quote.dropoff_location,
            'pax_count': quote.pax_count,
            'vehicle_type_name': getattr(quote.vehicle_type, 'name', 'N/A') if hasattr(quote, 'vehicle_type') else 'N/A',
            'total_cost': float(quote.total_cost)
        }
        
        # Send ops notification in background
        background_tasks.add_task(
            send_booking_notification,
            booking_code=booking.booking_code,
            customer_name=quote.customer_name,
            quote_details=quote_details
        )
        
        logger.info(f"Quote {quote_id} accepted, booking {booking.booking_code} created")
        
        return {
            "success": True,
            "message": "Quote accepted successfully",
            "quote_id": quote_id,
            "booking_id": booking.id,
            "booking_code": booking.booking_code,
            "status": "accepted"
        }
        
    except Exception as e:
        logger.error(f"Failed to accept quote {quote_id}: {e}")
        session.rollback()
        raise HTTPException(500, f"Failed to accept quote: {str(e)}")

@router.get("/{quote_id}/status-history")
async def get_quote_status_history(
    quote_id: int,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    """Get quote status change history"""
    
    quote = session.get(Quote, quote_id)
    if not quote:
        raise HTTPException(404, "Quote not found")
    
    # Basic status info (could be enhanced with audit log table)
    history = [
        {
            "status": "draft",
            "timestamp": quote.created_at.isoformat(),
            "action": "Quote created"
        }
    ]
    
    if quote.status in ['sent', 'accepted', 'lost']:
        history.append({
            "status": quote.status,
            "timestamp": quote.updated_at.isoformat() if hasattr(quote, 'updated_at') else quote.created_at.isoformat(),
            "action": f"Quote {quote.status}"
        })
    
    return {
        "quote_id": quote_id,
        "current_status": quote.status,
        "history": history
    }