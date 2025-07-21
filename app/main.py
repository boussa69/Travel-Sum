# app/main.py
from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.responses import HTMLResponse
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from sqlmodel import Session, select
from pydantic import BaseModel
import os
import logging

from .database import init_db, get_session
from .seed import run as seed_run
from .routes import router
from .routers import pricing_engine
from .models import AppUser, Tour, City, VehicleType, SegmentTemplate, Resource
from .auth import create_token, get_current_user

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Travel Quote MVP")

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify exact origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add trusted host middleware for proper protocol handling
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["*"])

# Mount static files
app.mount("/static", StaticFiles(directory="app/static"), name="static")

# Initialize Jinja2 templates
templates = Jinja2Templates(directory="app/templates")

@app.on_event("startup")
def startup():
    logger.info("Initializing database...")
    init_db()
    
    # Initialize database optimizations
    try:
        from .database.optimizations import initialize_database_optimizations
        db_url = os.environ.get("DATABASE_URL", "sqlite:///travel_quote.db")
        initialize_database_optimizations(db_url)
        logger.info("Database optimizations initialized")
    except Exception as e:
        logger.warning(f"Could not initialize database optimizations: {e}")
    
    logger.info("Running seed data...")
    seed_run()  # Comment out after first seed
    logger.info("Application startup complete")

@app.get("/", response_class=HTMLResponse)
async def root(request: Request):
    # Redirect to login page for guest users, they'll see appropriate navigation
    return templates.TemplateResponse("login.html", {"request": request})

@app.get("/tours", response_class=HTMLResponse)
async def tours_page(request: Request, session: Session = Depends(get_session)):
    tours = session.exec(select(Tour)).all()
    return templates.TemplateResponse("tours.html", {"request": request, "tours": tours})

@app.get("/quotes", response_class=HTMLResponse)
async def quotes_page(request: Request, session: Session = Depends(get_session)):
    # Get cities and vehicles for the quote creation form
    cities = session.exec(select(City)).all()
    vehicles = session.exec(select(VehicleType)).all()
    
    # Get all segment templates for transportation options
    segment_templates = session.exec(select(SegmentTemplate)).all()
    
    return templates.TemplateResponse(
        "quotes.html", 
        {
            "request": request,
            "cities": cities,
            "vehicles": vehicles,
            "segment_templates": segment_templates
        }
    )

@app.get("/quotes/manage", response_class=HTMLResponse)
async def quotes_manage_page(request: Request):
    return templates.TemplateResponse(
        "quotes_manage.html", 
        {
            "request": request
        }
    )

@app.get("/bookings", response_class=HTMLResponse)
async def bookings_page(request: Request):
    return templates.TemplateResponse("bookings.html", {"request": request})

@app.get("/data-upload", response_class=HTMLResponse)
async def data_upload_page(request: Request):
    # Get the latest import status information
    import_status = None
    last_import_time = None
    import_logs = []
    
    # Try to get status from the data_upload router if it's been initialized
    if hasattr(data_upload, 'import_status'):
        import_status = data_upload.import_status
        last_import_time = data_upload.last_import_time
        import_logs = data_upload.import_logs
    
    return templates.TemplateResponse(
        "data_upload.html", 
        {
            "request": request,
            "import_status": import_status,
            "last_import_time": last_import_time,
            "import_logs": import_logs
        }
    )

@app.get("/resources", response_class=HTMLResponse)
async def resources_page(request: Request, session: Session = Depends(get_session)):
    resources = session.exec(select(Resource)).all()
    vehicle_types = session.exec(select(VehicleType)).all()
    
    return templates.TemplateResponse(
        "resources.html", 
        {
            "request": request,
            "resources": resources,
            "vehicle_types": vehicle_types
        }
    )

@app.get("/tour/{tour_id}", response_class=HTMLResponse)
async def tour_planner(request: Request, tour_id: int, session: Session = Depends(get_session)):
    tour = session.get(Tour, tour_id)
    if not tour:
        return HTMLResponse("<h1>Tour not found</h1><a href='/tours'>Back to Tours</a>")
    
    # Get draft quote for cost calculation
    draft_quote = quote.get_draft_quote(tour_id, session)
    
    # Get planner data
    planner_data = quote.get_planner(tour_id, session)
    
    # Convert days structure to template-friendly format
    day_segments = {}
    for day_offset, segments in planner_data.get("days", {}).items():
        day_segments[int(day_offset)] = segments
    
    # Calculate days based on both the existing segments and the total nights in the tour
    days_from_segments = max([int(d) for d in planner_data.get("days", {}).keys()], default=0) + 1
    
    # Count total days from city stays using the new 'days' field
    days_from_stays = sum(stay.days for stay in tour.city_stays) if tour.city_stays else 1
    
    # Make sure we have at least 1 day
    days_from_stays = max(days_from_stays, 1)
    
    # Use the larger of the two values to ensure we have enough columns
    days_count = max(days_from_segments, days_from_stays)
    
    # Get segment templates for the transport form
    segment_templates = []
    if tour.city_stays and len(tour.city_stays) > 0:
        # Use the first city stay's city as the origin for templates
        first_stay = tour.city_stays[0]
        if first_stay and hasattr(first_stay, 'city_id'):
            # Import the catalog router to access its functions
            from .routers import catalog
            # Get transfer options from the first city
            logger.info(f"Getting transfers for city ID: {first_stay.city_id}")
            segment_templates = catalog.get_transfers(first_stay.city_id, session)
            logger.info(f"Found {len(segment_templates)} transfer templates")
    
    return templates.TemplateResponse(
        "tour_planner.html", 
        {
            "request": request, 
            "tour": tour, 
            "draft_quote": draft_quote,
            "day_segments": day_segments,
            "days_count": days_count,
            "segment_templates": segment_templates,
            "city_stays": tour.city_stays
        }
    )

@app.get("/itinerary/{tour_id}")
def itinerary_builder(request: Request, tour_id: int, session: Session = Depends(get_session)):
    """New Kanban-style itinerary builder"""
    tour = session.get(Tour, tour_id)
    if not tour:
        return HTMLResponse("<h1>Tour not found</h1><a href='/tours'>Back to Tours</a>")
    
    # Get all cities for the wizard
    cities = session.exec(select(City)).all()
    
    # Calculate total tour days
    tour_days = sum(stay.days for stay in tour.city_stays) if tour.city_stays else 7
    
    # Convert cities to serializable format
    cities_data = [{"id": city.id, "name_en": city.name_en} for city in cities]
    
    return templates.TemplateResponse(
        "itinerary_builder.html",
        {
            "request": request,
            "tour": tour,
            "cities": cities,
            "cities_data": cities_data,
            "tour_days": tour_days
        }
    )

# Include API routes
app.include_router(router, prefix="/api")

# Include itinerary API
from app.routers.itinerary import router as itinerary_router
app.include_router(itinerary_router)

# Add login endpoint
@app.get("/login")
def login_page(request: Request):
    return templates.TemplateResponse("login.html", {"request": request})

@app.post("/login")
def login(data: OAuth2PasswordRequestForm = Depends(),
          session: Session = Depends(get_session)):
    user = session.exec(select(AppUser).where(AppUser.email == data.username)).first()
    if not user or not user.verify(data.password):
        raise HTTPException(status_code=401, detail="Bad credentials")
    if user.id is None:
        raise HTTPException(status_code=500, detail="User ID is None")
    return {"access_token": create_token(user.id), "token_type": "bearer"}

@app.get("/register")
def register_page(request: Request):
    return templates.TemplateResponse("register.html", {"request": request})

class UserCreate(BaseModel):
    email: str
    full_name: str
    password: str
    # Removed role field - new users can only register as "agent"

@app.post("/register")
def register(user_data: UserCreate, session: Session = Depends(get_session)):
    # Check if user already exists
    existing_user = session.exec(select(AppUser).where(AppUser.email == user_data.email)).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Security: All new registrations are limited to "agent" role
    # Only existing admins can promote users to higher roles
    new_user = AppUser(
        email=user_data.email,
        full_name=user_data.full_name,
        hashed_pw=AppUser.hash_pw(user_data.password),
        role="agent"  # Fixed role for security
    )
    
    session.add(new_user)
    session.commit()
    session.refresh(new_user)
    
    return {"message": "User created successfully", "user_id": new_user.id}



# Include tour/quote routes with versioned API
from .routers import quote
app.include_router(quote.router, prefix="/api/v1")

# Include admin routes
from .routers import admin
app.include_router(admin.router, prefix="/api/v1")

# Include catalog routes
from .routers import catalog
app.include_router(catalog.router, prefix="/api/v1")

# Include enhanced auth and quote routes
from .routers import auth_enhanced, quotes_enhanced
app.include_router(auth_enhanced.router, prefix="/api/v1")
app.include_router(quotes_enhanced.router, prefix="/api/v1")

# Include data upload routes
from .routers import data_upload
app.include_router(data_upload.router, prefix="/api/v1")

# Include data export routes
from .routers import data_export
app.include_router(data_export.router, prefix="/api/v1")

# Include schedule routes
from .routers import schedule
app.include_router(schedule.router, prefix="/api/v1")

# Include resources routes
from .routers import resources
app.include_router(resources.router)

# Include scheduling routes
from .routers import scheduling
app.include_router(scheduling.router)

# Include packages routes
from .routers import packages
app.include_router(packages.router)

# Include analytics routes
from .routers import analytics
app.include_router(analytics.router)

# Include pricing engine routes
app.include_router(pricing_engine.router)

# Add pricing rules endpoint
@app.get("/pricing-rules", response_class=HTMLResponse)
async def pricing_rules_page(request: Request):
    return templates.TemplateResponse("pricing_rules.html", {"request": request})

# Calendar view endpoint
@app.get("/calendar", response_class=HTMLResponse)
async def calendar_page(request: Request):
    return templates.TemplateResponse("calendar.html", {"request": request})

# Import history endpoint
@app.get("/import-history", response_class=HTMLResponse)
async def import_history_page(
    request: Request,
    data_type: str = "",
    status: str = "",
    date_range: str = "",
    show_errors: str = ""
):
    filters = {
        "data_type": data_type if data_type else None,
        "status": status if status else None,
        "date_range": date_range if date_range else None,
        "show_errors": show_errors if show_errors else "all"
    }
    # TODO: Get actual import records based on filters
    records = []  # This will be populated with database records
    
    return templates.TemplateResponse(
        "import_history.html", 
        {
            "request": request,
            "filters": filters,
            "records": records
        }
    )

# Remove duplicate resources function - this is handled later in the file
