import csv
import io
import os
import tempfile
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from fastapi.responses import JSONResponse, FileResponse
from sqlmodel import Session
from starlette.responses import RedirectResponse

from ..database import get_session
from ..models import AppUser
from ..auth import get_current_user
from ..bulk_load import (
    import_cities, import_vehicles, import_segments, import_segment_prices,
    import_attractions, import_service_fees, import_meals
)

router = APIRouter(
    prefix="/data-upload", 
    tags=["data-upload"]
    # Removing authentication dependency to make initial testing easier
    # dependencies=[Depends(get_current_user)]
)

# Global variables to store import status information
import_logs = []
last_import_time = None
import_status = "Idle"

# Sample CSV templates
sample_templates = {
    "cities": "code,name_en\nCAI,Cairo\nLXR,Luxor\nASW,Aswan",
    "vehicles": "name,pax_min,pax_max\nSedan,1,3\nMinivan,4,6\nVan,7,12",
    "segments": "origin_code,dest_code,km,duration_min\nCAI,LXR,670,420\nLXR,ASW,220,180",
    "segment_prices": "origin_code,dest_code,vehicle_name,net_cost\nCAI,LXR,Sedan,280\nCAI,LXR,Minivan,340",
    "attractions": "city_code,name_en,net_pp,duration\nCAI,Pyramids of Giza Tour,35,240\nLXR,Karnak Temple,18,120",
    "meals": "city_code,name_en,meal_type,net_pp\nCAI,Breakfast at Nile View Hotel,Breakfast,15\nLXR,Traditional Dinner with Folk Show,Dinner,30",
    "service_fees": "name_en,basis,net_cost\nTour Guide (Full Day),per_group,120\nVisa Processing Fee,per_person,25"
}

@router.get("/sample/{file_type}")
def download_sample(file_type: str):
    """Download a sample CSV template for a specific file type"""
    if file_type not in sample_templates:
        raise HTTPException(status_code=404, detail=f"No sample template available for {file_type}")
    
    # Create a temporary file to serve as download
    with tempfile.NamedTemporaryFile(delete=False, suffix=".csv") as temp:
        temp.write(sample_templates[file_type].encode())
        temp_path = temp.name
    
    # Return the temporary file as a download with appropriate filename
    return FileResponse(
        path=temp_path,
        filename=f"{file_type}_sample.csv",
        media_type="text/csv",
        background=lambda: os.unlink(temp_path)  # Delete the file after sending
    )

def process_csv_upload(file: UploadFile, import_function, session: Session):
    """Process a CSV upload using the specified import function"""
    global import_logs, last_import_time, import_status
    
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Only CSV files are accepted")
    
    try:
        # Read the file content
        contents = file.file.read().decode('utf-8')
        
        # Log the start of the import
        import_status = "Processing"
        import_logs.append(f"Started processing {file.filename}")
        
        # Process the CSV content
        buffer = io.StringIO(contents)
        reader = csv.DictReader(buffer)
        
        # Validate that the file has expected headers
        expected_headers = get_expected_headers(import_function)
        actual_headers = reader.fieldnames if reader.fieldnames else []
        
        missing_headers = [h for h in expected_headers if h not in actual_headers]
        if missing_headers:
            raise HTTPException(
                status_code=400, 
                detail=f"CSV file missing required headers: {', '.join(missing_headers)}"
            )
        
        # Reset the buffer to the beginning
        buffer.seek(0)
        reader = csv.DictReader(buffer)
        
        # Capture row count for reporting
        rows = list(reader)
        row_count = len(rows)
        
        # Reset again and import
        buffer.seek(0)
        reader = csv.DictReader(buffer)
        
        # Use the appropriate import function
        import_function(reader, session)
        
        # Update import status
        import_status = "Complete"
        last_import_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        import_logs.append(f"Successfully processed {row_count} rows from {file.filename}")
        
        return {
            "detail": f"Successfully uploaded {file.filename}",
            "message": f"Processed {row_count} rows",
            "status": import_status
        }
        
    except Exception as e:
        # Log the error
        import_status = "Failed"
        error_message = str(e)
        import_logs.append(f"Error processing {file.filename}: {error_message}")
        
        # Re-raise the exception with a friendly message
        raise HTTPException(status_code=500, detail=f"Import failed: {error_message}")
    
    finally:
        # Make sure to close the file
        file.file.close()

def get_expected_headers(import_function):
    """Return the expected headers for a given import function"""
    if import_function == import_cities:
        return ["code", "name_en"]
    elif import_function == import_vehicles:
        return ["name", "pax_min", "pax_max"]
    elif import_function == import_segments:
        return ["origin_code", "dest_code", "km", "duration_min"]
    elif import_function == import_segment_prices:
        return ["origin_code", "dest_code", "vehicle_name", "net_cost"]
    elif import_function == import_attractions:
        return ["city_code", "name_en", "net_pp", "duration"]
    elif import_function == import_meals:
        return ["city_code", "name_en", "meal_type", "net_pp"]
    elif import_function == import_service_fees:
        return ["name_en", "basis", "net_cost"]
    else:
        return []


# File upload endpoints
@router.post("/cities")
async def upload_cities(file: UploadFile = File(...), session: Session = Depends(get_session)):
    return process_csv_upload(file, import_cities, session)

@router.post("/vehicles")
async def upload_vehicles(file: UploadFile = File(...), session: Session = Depends(get_session)):
    return process_csv_upload(file, import_vehicles, session)

@router.post("/segments")
async def upload_segments(file: UploadFile = File(...), session: Session = Depends(get_session)):
    return process_csv_upload(file, import_segments, session)

@router.post("/segment-prices")
async def upload_segment_prices(file: UploadFile = File(...), session: Session = Depends(get_session)):
    return process_csv_upload(file, import_segment_prices, session)

@router.post("/attractions")
async def upload_attractions(file: UploadFile = File(...), session: Session = Depends(get_session)):
    return process_csv_upload(file, import_attractions, session)

@router.post("/meals")
async def upload_meals(file: UploadFile = File(...), session: Session = Depends(get_session)):
    return process_csv_upload(file, import_meals, session)

@router.post("/service-fees")
async def upload_service_fees(file: UploadFile = File(...), session: Session = Depends(get_session)):
    return process_csv_upload(file, import_service_fees, session)

# Status endpoint to check the latest import status
@router.get("/status")
def get_import_status():
    return {
        "status": import_status,
        "last_import": last_import_time,
        "logs": import_logs[-10:] if import_logs else []  # Return only the last 10 logs
    }
