# app/main.py
from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.responses import HTMLResponse
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel import Session, select
import os
import logging

from .database import init_db, get_session
from .seed import run as seed_run
from .routes import router
from .models import AppUser
from .auth import create_token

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

# Add login endpoint
@app.post("/login")
def login(data: OAuth2PasswordRequestForm = Depends(),
          session: Session = Depends(get_session)):
    user = session.exec(select(AppUser).where(AppUser.email == data.username)).first()
    if not user or not user.verify(data.password):
        raise HTTPException(status_code=401, detail="Bad credentials")
    return {"access_token": create_token(user.id), "token_type": "bearer"}

# Include tour/quote routes
from .routers import quote
app.include_router(quote.router, prefix="/api")
