"""
Database optimization utilities for TravelSum
Implements SQLite WAL mode and vacuum scheduling
"""
import sqlite3
import os
import logging
from datetime import datetime, timedelta
from typing import Optional
from ..config import config

logger = logging.getLogger(__name__)

class DatabaseOptimizer:
    """Handles database optimizations and maintenance"""
    
    def __init__(self, db_path: str):
        self.db_path = db_path
        
    def enable_wal_mode(self) -> bool:
        """Enable Write-Ahead Logging mode for better concurrent access"""
        try:
            conn = sqlite3.connect(self.db_path)
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute("PRAGMA synchronous=NORMAL;")
            conn.execute("PRAGMA cache_size=10000;")
            conn.execute("PRAGMA temp_store=memory;")
            conn.execute("PRAGMA mmap_size=268435456;")  # 256MB
            conn.commit()
            conn.close()
            logger.info("SQLite WAL mode enabled with optimizations")
            return True
        except Exception as e:
            logger.error(f"Failed to enable WAL mode: {e}")
            return False
    
    def vacuum_database(self) -> bool:
        """Perform database vacuum to reclaim space and optimize"""
        try:
            conn = sqlite3.connect(self.db_path)
            conn.execute("VACUUM;")
            conn.close()
            logger.info("Database vacuum completed successfully")
            return True
        except Exception as e:
            logger.error(f"Failed to vacuum database: {e}")
            return False
    
    def analyze_database(self) -> bool:
        """Update database statistics for query optimization"""
        try:
            conn = sqlite3.connect(self.db_path)
            conn.execute("ANALYZE;")
            conn.close()
            logger.info("Database analysis completed")
            return True
        except Exception as e:
            logger.error(f"Failed to analyze database: {e}")
            return False
    
    def get_database_info(self) -> dict:
        """Get database size and statistics"""
        try:
            if not os.path.exists(self.db_path):
                return {"error": "Database file not found"}
                
            file_size = os.path.getsize(self.db_path)
            
            conn = sqlite3.connect(self.db_path)
            cursor = conn.cursor()
            
            # Get page count and page size
            cursor.execute("PRAGMA page_count;")
            page_count = cursor.fetchone()[0]
            
            cursor.execute("PRAGMA page_size;")
            page_size = cursor.fetchone()[0]
            
            # Get journal mode
            cursor.execute("PRAGMA journal_mode;")
            journal_mode = cursor.fetchone()[0]
            
            # Get table count
            cursor.execute("SELECT COUNT(*) FROM sqlite_master WHERE type='table';")
            table_count = cursor.fetchone()[0]
            
            conn.close()
            
            return {
                "file_size_mb": round(file_size / (1024 * 1024), 2),
                "page_count": page_count,
                "page_size": page_size,
                "estimated_size_mb": round((page_count * page_size) / (1024 * 1024), 2),
                "journal_mode": journal_mode,
                "table_count": table_count,
                "migration_recommended": file_size > (1024 * 1024 * 1024)  # 1GB
            }
        except Exception as e:
            logger.error(f"Failed to get database info: {e}")
            return {"error": str(e)}
    
    def should_vacuum(self) -> bool:
        """Check if database should be vacuumed based on schedule"""
        try:
            # Check for vacuum marker file
            vacuum_marker = f"{self.db_path}.last_vacuum"
            
            if not os.path.exists(vacuum_marker):
                return True
                
            last_vacuum = datetime.fromtimestamp(os.path.getmtime(vacuum_marker))
            
            if config.SQLITE_VACUUM_SCHEDULE == "daily":
                return datetime.now() - last_vacuum > timedelta(days=1)
            elif config.SQLITE_VACUUM_SCHEDULE == "weekly":
                return datetime.now() - last_vacuum > timedelta(weeks=1)
            elif config.SQLITE_VACUUM_SCHEDULE == "monthly":
                return datetime.now() - last_vacuum > timedelta(days=30)
                
            return False
        except Exception as e:
            logger.error(f"Error checking vacuum schedule: {e}")
            return False
    
    def mark_vacuum_completed(self):
        """Mark that vacuum was completed"""
        try:
            vacuum_marker = f"{self.db_path}.last_vacuum"
            with open(vacuum_marker, 'w') as f:
                f.write(str(datetime.now().timestamp()))
        except Exception as e:
            logger.error(f"Failed to mark vacuum completed: {e}")
    
    def cleanup_import_history(self, retention_days: int = 90):
        """Clean up old import history records"""
        try:
            conn = sqlite3.connect(self.db_path)
            cutoff_date = datetime.now() - timedelta(days=retention_days)
            
            cursor = conn.cursor()
            cursor.execute("""
                DELETE FROM import_records 
                WHERE created_at < ? AND status IN ('completed', 'failed')
            """, (cutoff_date,))
            
            deleted_count = cursor.rowcount
            conn.commit()
            conn.close()
            
            logger.info(f"Cleaned up {deleted_count} old import history records")
            return deleted_count
        except Exception as e:
            logger.error(f"Failed to cleanup import history: {e}")
            return 0

def initialize_database_optimizations(db_path: str):
    """Initialize database with optimizations"""
    if not db_path or not db_path.startswith("sqlite"):
        logger.info("Skipping SQLite optimizations for non-SQLite database")
        return
    
    # Extract file path from SQLite URL
    db_file = db_path.replace("sqlite:///", "")
    
    optimizer = DatabaseOptimizer(db_file)
    
    if config.SQLITE_WAL_MODE:
        optimizer.enable_wal_mode()
    
    # Schedule vacuum if needed
    if optimizer.should_vacuum():
        logger.info("Scheduled vacuum needed, performing now...")
        if optimizer.vacuum_database():
            optimizer.mark_vacuum_completed()
    
    # Log database info
    info = optimizer.get_database_info()
    if "error" not in info:
        logger.info(f"Database size: {info['file_size_mb']}MB, Journal mode: {info['journal_mode']}")
        if info.get('migration_recommended'):
            logger.warning("Database size >1GB - consider PostgreSQL migration")

def get_database_optimizer(db_path: str) -> Optional[DatabaseOptimizer]:
    """Get database optimizer instance"""
    if not db_path or not db_path.startswith("sqlite"):
        return None
    
    db_file = db_path.replace("sqlite:///", "")
    return DatabaseOptimizer(db_file)