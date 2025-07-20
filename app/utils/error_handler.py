# Global error handling and logging
from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse
import logging
import traceback
from typing import Union

logger = logging.getLogger(__name__)

class TravelSumException(Exception):
    """Base exception for TravelSum application"""
    def __init__(self, message: str, error_code: str = "GENERAL_ERROR"):
        self.message = message
        self.error_code = error_code
        super().__init__(self.message)

class ValidationError(TravelSumException):
    """Validation error"""
    def __init__(self, message: str, field: str = None):
        self.field = field
        super().__init__(message, "VALIDATION_ERROR")

class BusinessLogicError(TravelSumException):
    """Business logic error"""
    def __init__(self, message: str):
        super().__init__(message, "BUSINESS_LOGIC_ERROR")

class DatabaseError(TravelSumException):
    """Database operation error"""
    def __init__(self, message: str):
        super().__init__(message, "DATABASE_ERROR")

def handle_application_error(request: Request, exc: Exception) -> JSONResponse:
    """Global application error handler"""
    
    if isinstance(exc, TravelSumException):
        logger.warning(f"Application error: {exc.message} ({exc.error_code})")
        return JSONResponse(
            status_code=400,
            content={
                "error": exc.error_code,
                "message": exc.message,
                "field": getattr(exc, 'field', None)
            }
        )
    
    elif isinstance(exc, HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": "HTTP_ERROR", "message": exc.detail}
        )
    
    else:
        # Log unexpected errors with full traceback
        logger.error(f"Unexpected error: {str(exc)}")
        logger.error(traceback.format_exc())
        
        return JSONResponse(
            status_code=500,
            content={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred. Please contact support."
            }
        )

def log_api_usage(endpoint: str, user_id: int = None, duration_ms: int = None):
    """Log API usage for monitoring"""
    logger.info(f"API: {endpoint} | User: {user_id} | Duration: {duration_ms}ms")