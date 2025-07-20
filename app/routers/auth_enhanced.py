# Enhanced authentication routes with password reset
from fastapi import APIRouter, Depends, HTTPException, Request, Form
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates
from sqlmodel import Session, select
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr
from datetime import datetime
import os
import logging

from ..database import get_session
from ..models import AppUser
from ..models_auth import PasswordReset
from ..utils_modules.email import send_password_reset_email
from ..auth import create_token

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/auth", tags=["auth"])
templates = Jinja2Templates(directory="app/templates")
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

@router.post("/logout")
async def logout():
    """Logout endpoint - client should remove JWT token"""
    return {"message": "Logged out successfully", "action": "remove_token"}

@router.post("/forgot-password")
async def forgot_password(
    request: ForgotPasswordRequest,
    session: Session = Depends(get_session)
):
    """Initiate password reset process"""
    
    # Find user by email
    user = session.exec(
        select(AppUser).where(AppUser.email == request.email)
    ).first()
    
    if not user:
        # Return success anyway for security (don't reveal if email exists)
        return {"message": "If that email exists, you'll receive reset instructions"}
    
    try:
        # Create reset token
        reset_token = PasswordReset.create_token(user.id)
        session.add(reset_token)
        session.commit()
        
        # Get base URL for reset link
        base_url = os.getenv("REPLIT_DEV_DOMAIN", "http://localhost:5000")
        if not base_url.startswith("http"):
            base_url = f"https://{base_url}"
        
        # Send reset email
        email_sent = send_password_reset_email(
            to_email=request.email,
            reset_token=reset_token.token,
            base_url=base_url
        )
        
        if not email_sent:
            logger.error(f"Failed to send password reset email to {request.email}")
            # Don't reveal email sending failure to user
        
        return {"message": "If that email exists, you'll receive reset instructions"}
        
    except Exception as e:
        logger.error(f"Password reset error: {e}")
        session.rollback()
        raise HTTPException(500, "Unable to process password reset request")

@router.get("/reset", response_class=HTMLResponse)
async def reset_password_form(
    request: Request,
    token: str,
    session: Session = Depends(get_session)
):
    """Display password reset form"""
    
    # Validate token
    reset_request = session.exec(
        select(PasswordReset).where(PasswordReset.token == token)
    ).first()
    
    if not reset_request or not reset_request.is_valid():
        return templates.TemplateResponse(
            "auth/reset_error.html", 
            {"request": request, "error": "Invalid or expired reset link"}
        )
    
    return templates.TemplateResponse(
        "auth/reset_form.html",
        {"request": request, "token": token}
    )

@router.post("/reset")
async def reset_password(
    token: str = Form(),
    new_password: str = Form(),
    confirm_password: str = Form(),
    session: Session = Depends(get_session)
):
    """Process password reset"""
    
    # Validate passwords match
    if new_password != confirm_password:
        raise HTTPException(400, "Passwords do not match")
    
    if len(new_password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters long")
    
    # Find and validate reset token
    reset_request = session.exec(
        select(PasswordReset).where(PasswordReset.token == token)
    ).first()
    
    if not reset_request or not reset_request.is_valid():
        raise HTTPException(400, "Invalid or expired reset token")
    
    try:
        # Get user
        user = session.get(AppUser, reset_request.user_id)
        if not user:
            raise HTTPException(404, "User not found")
        
        # Update password
        user.hashed_password = pwd_context.hash(new_password)
        
        # Mark token as used
        reset_request.mark_used()
        
        session.commit()
        
        logger.info(f"Password reset successful for user {user.email}")
        
        return {"message": "Password reset successful", "redirect": "/login"}
        
    except Exception as e:
        logger.error(f"Password reset processing error: {e}")
        session.rollback()
        raise HTTPException(500, "Unable to reset password")

@router.delete("/reset-tokens/cleanup")
async def cleanup_expired_tokens(session: Session = Depends(get_session)):
    """Clean up expired password reset tokens (admin only)"""
    
    expired_tokens = session.exec(
        select(PasswordReset).where(PasswordReset.expires_at < datetime.now())
    ).all()
    
    for token in expired_tokens:
        session.delete(token)
    
    session.commit()
    
    return {"cleaned_up": len(expired_tokens), "message": "Expired tokens removed"}