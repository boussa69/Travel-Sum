# app/models.py
from typing import Optional, List
from sqlmodel import SQLModel, Field, Relationship
from datetime import datetime


class City(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    code: str = Field(index=True, unique=True, max_length=6)
    name_en: str


class VehicleType(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    pax_min: int
    pax_max: int


class SegmentTemplate(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    origin_id: int = Field(foreign_key="city.id")
    dest_id: int = Field(foreign_key="city.id")
    km_distance: int
    default_duration: int  # minutes


class SegmentVehiclePrice(SQLModel, table=True):
    template_id: int = Field(foreign_key="segmenttemplate.id", primary_key=True)
    vehicle_id: int = Field(foreign_key="vehicletype.id", primary_key=True)
    net_cost: float


# Quote-related models
class QuoteBase(SQLModel):
    customer_name: str
    pax_count: int
    travel_date: datetime
    notes: Optional[str] = None


class Quote(QuoteBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
    status: str = "pending"  # pending, confirmed, cancelled
    total_price: float = 0.0

    # Relationships
    segments: List["QuoteSegment"] = Relationship(back_populates="quote")


class QuoteSegment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    quote_id: int = Field(foreign_key="quote.id")
    origin_id: int = Field(foreign_key="city.id")
    dest_id: int = Field(foreign_key="city.id")
    vehicle_id: int = Field(foreign_key="vehicletype.id")
    price: float
    km_distance: int
    duration: int  # minutes
    sequence: int  # order in the quote

    # Relationships
    quote: Quote = Relationship(back_populates="segments")


# Response models for API
class CityRead(SQLModel):
    id: int
    code: str
    name_en: str


class VehicleTypeRead(SQLModel):
    id: int
    name: str
    pax_min: int
    pax_max: int


class SegmentTemplateRead(SQLModel):
    id: int
    origin_id: int
    dest_id: int
    km_distance: int
    default_duration: int


class SegmentVehiclePriceRead(SQLModel):
    template_id: int
    vehicle_id: int
    net_cost: float


class QuoteSegmentCreate(SQLModel):
    origin_id: int
    dest_id: int
    vehicle_id: int
    sequence: int


class QuoteCreate(QuoteBase):
    segments: List[QuoteSegmentCreate]


class QuoteSegmentRead(SQLModel):
    id: int
    origin_id: int
    dest_id: int
    vehicle_id: int
    price: float
    km_distance: int
    duration: int
    sequence: int


class QuoteRead(QuoteBase):
    id: int
    created_at: datetime
    updated_at: datetime
    status: str
    total_price: float
    segments: List[QuoteSegmentRead]


class QuoteUpdate(SQLModel):
    customer_name: Optional[str] = None
    pax_count: Optional[int] = None
    travel_date: Optional[datetime] = None
    notes: Optional[str] = None
    status: Optional[str] = None
