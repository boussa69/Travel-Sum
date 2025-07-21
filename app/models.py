# app/models.py
from typing import Optional, List, Literal, Dict, Any
from sqlmodel import SQLModel, Field, Relationship, JSON
from datetime import datetime, date, time
from passlib.context import CryptContext
import enum, json

# ---- Enum Types ----
class SeasonType(str, enum.Enum):
    LOW = "low"
    REGULAR = "regular"
    HIGH = "high"
    PEAK = "peak"
    
class ResourceType(str, enum.Enum):
    VEHICLE = "vehicle"
    GUIDE = "guide"
    DRIVER = "driver"
    EQUIPMENT = "equipment"

class ResourceStatus(str, enum.Enum):
    AVAILABLE = "available"
    BOOKED = "booked"
    MAINTENANCE = "maintenance"
    UNAVAILABLE = "unavailable"

class ImportStatus(str, enum.Enum):
    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"
    PARTIAL = "partial"

class DiscountType(str, enum.Enum):
    PERCENTAGE = "percentage"
    FIXED_AMOUNT = "fixed_amount"
    BUY_X_GET_Y = "buy_x_get_y"

class PackageStatus(str, enum.Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    SEASONAL = "seasonal"

pwd_ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")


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
    description: Optional[str] = None  # Route description for within-city transfers


class SegmentVehiclePrice(SQLModel, table=True):
    template_id: int = Field(foreign_key="segmenttemplate.id", primary_key=True)
    vehicle_id: int = Field(foreign_key="vehicletype.id", primary_key=True)
    net_cost: float
    description: Optional[str] = None  # Route description for identification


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
    status: str = "pending"  # pending, confirmed, cancelled, accepted
    total_price: float = 0.0
    accepted_at: Optional[datetime] = None  # Timestamp when quote was accepted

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
    description: Optional[str] = None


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


# User Authentication Model
class AppUser(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    full_name: str
    hashed_pw: str
    role: str = "agent"   # agent | manager | admin

    def verify(self, password: str) -> bool:
        return pwd_ctx.verify(password, self.hashed_pw)

    @staticmethod
    def hash_pw(password: str) -> str:
        return pwd_ctx.hash(password)


# ── Quotation tables ───────────────────────────────────────────────
class Tour(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    title: str
    pax_count: int
    margin_pct: float = 0.18
    owner_id: Optional[int] = Field(default=None)       # FK later

    city_stays: List["CityStay"] = Relationship(back_populates="tour", sa_relationship_kwargs={"cascade": "all, delete-orphan"})
    day_segments: List["DaySegment"] = Relationship(back_populates="tour", sa_relationship_kwargs={"cascade": "all, delete-orphan"})


class CityStay(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    tour_id: int = Field(foreign_key="tour.id")
    city_id: int = Field(foreign_key="city.id")
    nights: int = 0
    days: int = 1                                  # Number of days including arrival
    client_hotel: bool = False                     # Whether client books their own hotel
    seq_no: int                                    # order in itinerary

    tour: Tour = Relationship(back_populates="city_stays")
    city: City = Relationship()  # Relationship to City
    day_segments: List["DaySegment"] = Relationship(back_populates="stay", sa_relationship_kwargs={"cascade": "all, delete-orphan"})


class DaySegment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    stay_id: Optional[int] = Field(default=None, foreign_key="citystay.id")
    tour_id: Optional[int] = Field(default=None, foreign_key="tour.id")
    segment_type: str                              # transport | entrance | meal | misc
    template_id: Optional[int] = Field(default=None, foreign_key="segmenttemplate.id")
    date_offset: int                               # 0 = first day

    stay: Optional[CityStay] = Relationship(back_populates="day_segments")
    tour: Optional[Tour] = Relationship(back_populates="day_segments")
    cost_items: List["CostItem"] = Relationship(back_populates="segment", sa_relationship_kwargs={"cascade": "all, delete-orphan"})


class CostItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    segment_id: int = Field(foreign_key="daysegment.id")
    name: str
    basis: str                                     # per_person | per_group
    net_cost: float
    override_flag: bool = False

    segment: DaySegment = Relationship(back_populates="cost_items")


# ── Catalog tables for bulk loading ───────────────────────────────────────────────
class Attraction(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    city_id: int = Field(foreign_key="city.id")
    name_en: str
    default_net: float                             # Net cost per person
    duration: Optional[int] = 120                  # Default duration in minutes

    city: City = Relationship()


class ServiceFee(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name_en: str
    basis: str                                     # per_person | per_group
    default_net: float


class Meal(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    city_id: int = Field(foreign_key="city.id")
    name_en: str                                   # e.g., "Lunch at Local Restaurant"
    meal_type: Optional[str] = None               # Breakfast, Lunch, Dinner, etc.
    default_net: float                             # Net cost per person

    city: City = Relationship()


# Import auth models  
from .models_auth import PasswordReset


class Location(SQLModel, table=True):
    """Known locations for pickup/dropoff points"""
    id: Optional[int] = Field(default=None, primary_key=True)
    city_id: int = Field(foreign_key="city.id")
    name: str                                      # e.g., "Cairo International Airport", "Four Seasons Hotel"
    type: str                                      # airport, hotel, attraction, restaurant, custom
    lat: Optional[float] = None
    lon: Optional[float] = None
    description: Optional[str] = None             # Additional details

    city: City = Relationship()

class Accommodation(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    city_id: int = Field(foreign_key="city.id")
    name_en: str                                   # e.g., "Hilton Cairo Hotel"
    category: str                                 # e.g., "5-star", "Boutique"
    net_per_room: float                           # Net cost per room per night
    breakfast_included: bool = False              # Whether breakfast is included

    city: City = Relationship()


# ── Pricing Enhancement Models ───────────────────────────────────────────────
class SeasonPeriod(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str                                     # e.g., "Summer 2025", "Christmas 2025"
    start_date: date
    end_date: date
    season_type: SeasonType = SeasonType.REGULAR
    description: Optional[str] = None


class SeasonalPriceAdjustment(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    season_id: int = Field(foreign_key="seasonperiod.id")
    adjustment_percentage: float                  # e.g., 1.2 for 20% increase, 0.9 for 10% discount
    applies_to: str = "all"                       # all | transport | accommodation | attraction | meal

    season: SeasonPeriod = Relationship()


class GroupDiscountTier(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    min_pax: int                                  # Minimum number of passengers for this tier
    max_pax: Optional[int] = None                 # Maximum number of passengers for this tier (null = unlimited)
    discount_percentage: float                    # e.g., 0.05 for 5% discount
    discount_name: str                           # e.g., "Small Group (5-9)", "Large Group (10+)"
    applies_to: str = "all"                       # all | transport | accommodation | attraction | meal


class PackageDeal(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str                                     # e.g., "City Explorer Bundle", "Luxury Package"
    description: str
    discount_percentage: float                    # e.g., 0.1 for 10% discount when items bundled
    min_items: int = 2                            # Minimum number of items to qualify for bundle
    active: bool = True

    items: List["PackageDealItem"] = Relationship(back_populates="package", sa_relationship_kwargs={"cascade": "all, delete-orphan"})


class PackageDealItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    package_id: int = Field(foreign_key="packagedeal.id")
    item_type: str                                # attraction | meal | transport | accommodation
    item_id: Optional[int] = None                 # ID of the specific item, or None for any of this type
    required: bool = False                        # Whether this item is required for the package

    package: PackageDeal = Relationship(back_populates="items")


# ── Package and Discount Models ─────────────────────────────────────────────────
class Package(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    description: Optional[str] = None
    status: PackageStatus = PackageStatus.ACTIVE
    base_price: float
    valid_from: date
    valid_to: date
    min_passengers: int = 1
    max_passengers: Optional[int] = None
    includes_services: Optional[str] = None  # JSON string of included services
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
    
    # Relationships
    package_items: List["PackageItem"] = Relationship(back_populates="package", sa_relationship_kwargs={"cascade": "all, delete-orphan"})
    discounts: List["Discount"] = Relationship(back_populates="package", sa_relationship_kwargs={"cascade": "all, delete-orphan"})


class PackageItem(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    package_id: int = Field(foreign_key="package.id")
    item_type: str  # transportation, accommodation, meal, attraction, guide
    item_name: str
    item_description: Optional[str] = None
    cost: float
    quantity: int = 1
    is_optional: bool = False
    
    package: Package = Relationship(back_populates="package_items")


class Discount(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    description: Optional[str] = None
    discount_type: DiscountType
    value: float  # percentage (0.15 = 15%) or fixed amount
    min_passengers: Optional[int] = None
    max_passengers: Optional[int] = None
    min_total_amount: Optional[float] = None
    valid_from: date
    valid_to: date
    is_active: bool = True
    applies_to: str = "all"  # all, transportation, accommodation, packages
    early_bird_days: Optional[int] = None  # Days before travel date for early bird discount
    created_at: datetime = Field(default_factory=datetime.now)
    
    # For package-specific discounts
    package_id: Optional[int] = Field(default=None, foreign_key="package.id")
    package: Optional[Package] = Relationship(back_populates="discounts")


class SeasonalPricing(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    season_type: SeasonType
    start_date: date
    end_date: date
    price_adjustment: float  # percentage adjustment (0.20 = 20% increase)
    applies_to: str = "all"  # all, transportation, accommodation, packages
    is_active: bool = True
    created_at: datetime = Field(default_factory=datetime.now)


# ── Enhanced Package System Models ───────────────────────────────────────────────
class PartnerBusiness(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    business_type: str                            # restaurant | hotel | activity_provider | transport
    contact_email: Optional[str] = None
    commission_rate: float = 0.0                  # Commission percentage (0.15 = 15%)
    active: bool = True
    description: Optional[str] = None

    partner_services: List["PartnerService"] = Relationship(back_populates="partner", sa_relationship_kwargs={"cascade": "all, delete-orphan"})


class PartnerService(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    partner_id: int = Field(foreign_key="partnerbusiness.id")
    service_name: str
    service_type: str                             # accommodation | meal | activity | transport
    net_cost: float
    our_commission: float                         # Our commission from this service
    partner_commission: float                     # Commission we pay to partner
    active: bool = True

    partner: PartnerBusiness = Relationship(back_populates="partner_services")


class CompetitivePricing(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    service_type: str                             # tour_package | accommodation | activity
    service_name: str
    competitor_name: str
    competitor_price: float
    our_price: float
    market_position: str                          # premium | competitive | budget
    last_updated: datetime
    notes: Optional[str] = None


# Removed duplicate - using enhanced version below


class PricingHistory(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    service_type: str                             # package | tour | accommodation | activity
    service_id: int                               # ID of the service (package_id, tour_id, etc.)
    original_price: float
    adjusted_price: float
    adjustment_reason: str                        # seasonal | competitor | demand | margin_optimization
    adjustment_percentage: float
    market_data: Optional[str] = None             # JSON with market analysis data
    competitor_data: Optional[str] = None         # JSON with competitor pricing
    profit_margin: float                          # Actual profit margin after adjustment
    booking_count: int = 0                        # Bookings at this price point
    conversion_rate: float = 0.0                  # Conversion rate at this price
    created_at: datetime = Field(default_factory=datetime.now)


# ── Enhanced Pricing Engine Models ─────────────────────────────────────────────────
class MarketData(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    market_region: str                            # egypt | middle_east | mediterranean
    service_category: str                         # tours | accommodation | transport
    demand_level: str                             # low | medium | high | peak
    demand_score: float                           # 0.0 to 1.0
    price_sensitivity: float                      # 0.0 to 1.0 (how sensitive customers are to price)
    optimal_margin: float                         # Market-suggested optimal margin
    last_updated: datetime = Field(default_factory=datetime.now)
    data_source: str = "internal"                 # internal | external_api | manual


class CompetitorPrice(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    competitor_name: str
    competitor_rating: float = 0.0                # 1.0 to 5.0 rating
    service_name: str
    service_category: str                         # similar categorization to our services
    competitor_price: float
    our_equivalent_price: float
    price_difference: float                       # positive if we're more expensive
    price_difference_percentage: float
    service_quality_score: float = 1.0            # 0.5 to 1.5 (quality adjustment factor)
    last_updated: datetime = Field(default_factory=datetime.now)
    is_active: bool = True                        # Track if competitor still offers this
    notes: Optional[str] = None


class EnhancedPricingRule(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    rule_name: str
    service_type: str                             # all | package | tour | accommodation | activity
    condition_type: str                           # demand | season | competition | capacity | booking_velocity
    trigger_condition: str                        # greater_than | less_than | between | equals
    trigger_value: float                          # Threshold value that triggers the rule
    trigger_value_max: Optional[float] = None     # For 'between' conditions
    adjustment_type: str                          # percentage | fixed_amount | competitor_match
    adjustment_value: float                       # Amount or percentage to adjust
    max_adjustment: float = 0.30                  # Maximum adjustment allowed (30% default)
    min_margin: float = 0.15                      # Minimum profit margin to maintain
    priority: int = 1                             # Rule priority (higher number = higher priority)
    active: bool = True
    created_at: datetime = Field(default_factory=datetime.now)


class PricingOptimization(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    service_type: str
    service_id: int
    current_price: float
    suggested_price: float
    optimization_reason: str                      # demand_increase | competitor_undercut | margin_improve
    expected_conversion_change: float             # Expected change in conversion rate
    expected_revenue_change: float                # Expected change in revenue
    confidence_score: float                       # 0.0 to 1.0 confidence in the suggestion
    market_position: str                          # premium | competitive | budget | value
    implementation_urgency: str                   # low | medium | high | critical
    created_at: datetime = Field(default_factory=datetime.now)
    implemented: bool = False
    implementation_date: Optional[datetime] = None


class BookingVelocity(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    service_type: str
    service_id: int
    time_period: str                              # daily | weekly | monthly
    booking_count: int
    inquiry_count: int                            # Number of inquiries that didn't convert
    conversion_rate: float                        # bookings / inquiries
    average_booking_value: float
    velocity_score: float                         # Normalized velocity score (0.0 to 1.0)
    trend: str                                    # increasing | stable | decreasing
    recorded_date: date = Field(default_factory=lambda: datetime.now().date())


class SeasonalDemandPattern(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    service_category: str                         # packages | tours | accommodation
    season_month: int                             # 1-12
    historical_demand: float                      # Average demand for this month (0.0 to 1.0)
    price_elasticity: float                       # How demand changes with price (-2.0 to 0.0)
    optimal_margin_adjustment: float              # Suggested margin adjustment for this month
    booking_lead_time: int                        # Average days customers book in advance
    last_updated: datetime = Field(default_factory=datetime.now)
    applied_by: Optional[str] = None


class SmartPackageSuggestion(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    package_name: str
    suggested_items: str                          # JSON string of suggested items
    confidence_score: float                       # AI confidence in this suggestion (0-1)
    based_on_tours: str                          # Tour IDs this suggestion is based on
    profit_potential: float                       # Estimated profit improvement
    created_date: datetime
    status: str = "pending"                       # pending | approved | rejected | implemented


# ── Resource and Scheduling Models ───────────────────────────────────────────────
class Resource(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    type: ResourceType
    status: ResourceStatus = ResourceStatus.AVAILABLE
    description: Optional[str] = None
    capacity: Optional[int] = None                # For vehicles, number of passengers
    hourly_rate: Optional[float] = None           # For guides/drivers, hourly rate
    daily_rate: Optional[float] = None            # Daily rate (e.g., for vehicle rental)
    notes: Optional[str] = None
    
    # Relationships
    bookings: List["ResourceBooking"] = Relationship(back_populates="resource", sa_relationship_kwargs={"cascade": "all, delete-orphan"})
    unavailable_periods: List["ResourceUnavailability"] = Relationship(back_populates="resource", sa_relationship_kwargs={"cascade": "all, delete-orphan"})
    
    # For vehicle resources
    vehicle_type_id: Optional[int] = Field(default=None, foreign_key="vehicletype.id")
    license_plate: Optional[str] = None
    year: Optional[int] = None
    model: Optional[str] = None
    
    # For guide resources
    languages: Optional[str] = None               # Comma-separated list of languages
    specializations: Optional[str] = None         # Comma-separated list of specialties


class ResourceUnavailability(SQLModel, table=True):
    """Periods when a resource is unavailable (maintenance, vacation, etc.)"""
    id: Optional[int] = Field(default=None, primary_key=True)
    resource_id: int = Field(foreign_key="resource.id")
    start_date: date
    end_date: date
    start_time: Optional[time] = None             # If null, assume all day
    end_time: Optional[time] = None               # If null, assume all day
    reason: str                                   # e.g., "Maintenance", "Vacation", etc.
    
    resource: Resource = Relationship(back_populates="unavailable_periods")


class ResourceBooking(SQLModel, table=True):
    """A booking of a resource for a specific tour segment"""
    id: Optional[int] = Field(default=None, primary_key=True)
    resource_id: int = Field(foreign_key="resource.id")
    segment_id: Optional[int] = Field(default=None, foreign_key="daysegment.id")
    tour_id: Optional[int] = Field(default=None, foreign_key="tour.id")
    booking_date: date
    start_time: time
    end_time: time
    status: str = "confirmed"                     # confirmed, cancelled, pending
    
    # Enhanced scheduling fields
    priority: int = Field(default=1)              # 1=low, 2=medium, 3=high
    flexible: bool = Field(default=False)         # Can this booking be moved if needed?
    buffer_time: int = Field(default=0)           # Minutes of buffer time before/after
    created_at: datetime = Field(default_factory=datetime.now)
    updated_at: datetime = Field(default_factory=datetime.now)
    
    resource: Resource = Relationship(back_populates="bookings")
    segment: Optional[DaySegment] = Relationship()
    tour: Optional[Tour] = Relationship()
    
    
class ScheduleConflict(SQLModel, table=True):
    """Records conflicts between resource bookings for reporting and resolution"""
    id: Optional[int] = Field(default=None, primary_key=True)
    resource_id: int = Field(foreign_key="resource.id")
    booking1_id: int = Field(foreign_key="resourcebooking.id")
    booking2_id: int = Field(foreign_key="resourcebooking.id")
    conflict_type: str                            # "overlap", "double_booking", etc.
    resolution_status: str = "unresolved"         # unresolved, resolved, ignored
    
    # Relationships
    resource: Resource = Relationship()
    # SQLModel doesn't support foreign_keys parameter like SQLAlchemy does
    # We'll use sa_relationship_kwargs for more complex relationships like this
    booking1: ResourceBooking = Relationship(
        sa_relationship_kwargs={"primaryjoin": "ScheduleConflict.booking1_id == ResourceBooking.id"}
    )
    booking2: ResourceBooking = Relationship(
        sa_relationship_kwargs={"primaryjoin": "ScheduleConflict.booking2_id == ResourceBooking.id"}
    )
    

# ── Import History and Validation ───────────────────────────────────────────────
class ImportHistory(SQLModel, table=True):
    """Records of data import operations for tracking and retry purposes"""
    id: Optional[int] = Field(default=None, primary_key=True)
    timestamp: datetime = Field(default_factory=datetime.now)
    file_name: str
    data_type: str                               # cities, vehicles, segments, etc.
    imported_by: Optional[str] = None            # User who initiated the import
    status: ImportStatus = ImportStatus.PENDING
    rows_processed: int = 0
    rows_imported: int = 0
    rows_updated: int = 0
    rows_failed: int = 0
    summary: str = ""
    retry_count: int = 0
    last_retry: Optional[datetime] = None
    
    # Use string JSON fields to store detailed information instead of Dict
    errors_json: Optional[str] = Field(default=None)  # Detailed error info as JSON string
    warnings_json: Optional[str] = Field(default=None)  # Warnings as JSON string
    data_hash: Optional[str] = None              # Hash of imported file for tracking changes
    
    # Relationships
    error_records: List["ImportErrorRecord"] = Relationship(back_populates="import_record", sa_relationship_kwargs={"cascade": "all, delete-orphan"})
    
    # Property methods to handle JSON serialization/deserialization
    @property
    def errors(self) -> Optional[Dict[str, Any]]:
        if not self.errors_json:
            return None
        return json.loads(self.errors_json)
        
    @errors.setter
    def errors(self, value: Optional[Dict[str, Any]]) -> None:
        if value is None:
            self.errors_json = None
        else:
            self.errors_json = json.dumps(value)
            
    @property
    def warnings(self) -> Optional[Dict[str, Any]]:
        if not self.warnings_json:
            return None
        return json.loads(self.warnings_json)
        
    @warnings.setter
    def warnings(self, value: Optional[Dict[str, Any]]) -> None:
        if value is None:
            self.warnings_json = None
        else:
            self.warnings_json = json.dumps(value)


class ImportErrorRecord(SQLModel, table=True):
    """Detailed records of individual errors during import"""
    id: Optional[int] = Field(default=None, primary_key=True)
    import_id: int = Field(foreign_key="importhistory.id")
    row_number: Optional[int] = None
    field_name: Optional[str] = None
    error_message: str
    error_type: str                              # validation, database, reference, etc.
    resolved: bool = False
    resolution_notes: Optional[str] = None
    
    # Store the raw data that caused the error as a JSON string
    row_data_json: Optional[str] = Field(default=None)
    
    # Relationship
    import_record: ImportHistory = Relationship(back_populates="error_records")
    
    # Property methods to handle JSON serialization/deserialization
    @property
    def row_data(self) -> Optional[Dict[str, Any]]:
        if not self.row_data_json:
            return None
        return json.loads(self.row_data_json)
        
    @row_data.setter
    def row_data(self, value: Optional[Dict[str, Any]]) -> None:
        if value is None:
            self.row_data_json = None
        else:
            self.row_data_json = json.dumps(value)


# ---- Booking System Models ----

class Booking(SQLModel, table=True):
    """Booking header - created when a quote is accepted"""
    id: Optional[int] = Field(default=None, primary_key=True)
    quote_id: int = Field(foreign_key="quote.id")
    code: Optional[str] = Field(unique=True, index=True)
    client_id: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    total_sell: Optional[float] = None
    status: str = Field(default="pending")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class BookingSegment(SQLModel, table=True):
    """Individual segments within a booking with resource assignments"""
    id: Optional[int] = Field(default=None, primary_key=True)
    booking_id: int = Field(foreign_key="booking.id")
    segment_id: int = Field(foreign_key="daysegment.id")
    vehicle_id: Optional[int] = Field(default=None, foreign_key="vehicletype.id")
    driver_id: Optional[int] = Field(default=None, foreign_key="appuser.id")
    guide_id: Optional[int] = Field(default=None, foreign_key="appuser.id")
    status: str = Field(default="pending")
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
