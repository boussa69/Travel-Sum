# app/database.py
from sqlmodel import SQLModel, create_engine, Session

DATABASE_URL = "sqlite:///travel_quote.db"
engine = create_engine(DATABASE_URL, echo=False)

def init_db() -> None:
    """Run once at startup to create tables."""
    from . import models  # noqa: F401  (import triggers model definitions)
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        yield session
