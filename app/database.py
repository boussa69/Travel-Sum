# app/database.py
import os
from sqlmodel import SQLModel, create_engine, Session

# Use the environment variable provided by PostgreSQL database
DATABASE_URL = os.environ.get("DATABASE_URL")

# Create engine with PostgreSQL-specific parameters
engine = create_engine(
    DATABASE_URL,
    echo=False,
    pool_pre_ping=True,  # Verify connection is still active
    pool_recycle=300,    # Recycle connections after 5 minutes
)

def init_db() -> None:
    """Run once at startup to create tables."""
    from . import models  # noqa: F401  (import triggers model definitions)
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        yield session
