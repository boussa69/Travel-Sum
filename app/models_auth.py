# Authentication models for password reset functionality
from sqlmodel import SQLModel, Field
from datetime import datetime, timedelta
from typing import Optional
import secrets

class PasswordReset(SQLModel, table=True):
    """Password reset token storage"""
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="appuser.id")
    token: str = Field(index=True, unique=True)
    expires_at: datetime
    created_at: datetime = Field(default_factory=datetime.now)
    used_at: Optional[datetime] = None
    
    @classmethod
    def create_token(cls, user_id: int, expires_hours: int = 1):
        """Create a new password reset token"""
        token = secrets.token_urlsafe(32)
        expires_at = datetime.now() + timedelta(hours=expires_hours)
        
        return cls(
            user_id=user_id,
            token=token,
            expires_at=expires_at
        )
    
    def is_valid(self) -> bool:
        """Check if token is still valid"""
        return (
            self.used_at is None and 
            self.expires_at > datetime.now()
        )
    
    def mark_used(self):
        """Mark token as used"""
        self.used_at = datetime.now()