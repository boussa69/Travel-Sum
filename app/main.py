# app/main.py
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.responses import HTMLResponse
from fastapi import Request
import os
import logging

from .database import init_db
from .seed import run as seed_run
from .routes import router

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Travel Quote MVP")

# Mount static files
app.mount("/static", StaticFiles(directory="app/static"), name="static")

# Initialize Jinja2 templates
templates = Jinja2Templates(directory="app/templates")

@app.on_event("startup")
def startup():
    logger.info("Initializing database...")
    init_db()
    # logger.info("Running seed data...")
    # seed_run()  # Comment out after first seed
    logger.info("Application startup complete")

@app.get("/", response_class=HTMLResponse)
async def root(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

# Include API routes
app.include_router(router, prefix="/api")

# Include tour/quote routes
from .routers import quote
app.include_router(quote.router, prefix="/api")
