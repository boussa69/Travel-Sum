"""
Configuration settings for TravelSum application
"""
import os
from typing import Optional

class AppConfig:
    """Application configuration settings"""
    
    # Database settings
    DATABASE_URL: str = os.environ.get("DATABASE_URL", "sqlite:///travel_quote.db")
    
    # Enable SQLite optimizations
    SQLITE_WAL_MODE: bool = True
    SQLITE_VACUUM_SCHEDULE: str = "daily"  # daily, weekly, monthly
    
    # API settings
    API_VERSION: str = "v1"
    API_PREFIX: str = f"/api/{API_VERSION}"
    
    # Pricing engine configuration
    PRICING_ENGINE_AUTHORITY: str = "enhanced_pricing_engine"  # Single source of truth
    
    # Background job settings
    ENABLE_BACKGROUND_JOBS: bool = False  # Enable when moving to Celery
    COMPETITOR_SCRAPE_INTERVAL: int = 3600  # seconds
    
    # File upload settings
    MAX_CSV_SIZE_MB: int = 50
    UPLOAD_VALIDATE_ONLY: bool = False  # Can be toggled per upload
    
    # Import history retention
    IMPORT_HISTORY_RETENTION_DAYS: int = 90
    
    # Security settings
    SECRET_KEY: str = os.environ.get("SECRET_KEY", "development-key-change-in-production")
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRY_HOURS: int = 24
    
    # External services
    MAPBOX_API_KEY: Optional[str] = os.environ.get("MAPBOX_API_KEY")
    ENABLE_COMPETITOR_SCRAPING: bool = False  # Disable until compliance checked
    
    # Performance settings
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    
    @classmethod
    def get_database_url(cls) -> str:
        """Get database URL with optimizations"""
        if cls.DATABASE_URL.startswith("sqlite"):
            # Add SQLite-specific optimizations
            return f"{cls.DATABASE_URL}?check_same_thread=false"
        return cls.DATABASE_URL
    
    @classmethod
    def should_migrate_to_postgres(cls) -> bool:
        """Check if should consider PostgreSQL migration"""
        if cls.DATABASE_URL.startswith("sqlite"):
            try:
                # Check database size (simplified check)
                import os
                db_file = cls.DATABASE_URL.replace("sqlite:///", "")
                if os.path.exists(db_file):
                    size_mb = os.path.getsize(db_file) / (1024 * 1024)
                    return size_mb > 1000  # 1GB threshold
            except:
                pass
        return False

# Global config instance
config = AppConfig()