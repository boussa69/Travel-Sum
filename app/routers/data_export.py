from io import StringIO
import csv
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlmodel import Session, select

from app.database import get_session
from app.models import (
    City, VehicleType, SegmentTemplate, SegmentVehiclePrice,
    Attraction, ServiceFee, Meal, Accommodation, Tour, CityStay, DaySegment
)

router = APIRouter()


@router.get("/export/cities", response_class=Response)
async def export_cities(session: Session = Depends(get_session)):
    """
    Export all cities to a CSV file
    """
    cities = session.exec(select(City)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "code", "name_en"])
    
    # Write data
    for city in cities:
        writer.writerow([city.id, city.code, city.name_en])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=cities.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/vehicles", response_class=Response)
async def export_vehicles(session: Session = Depends(get_session)):
    """
    Export all vehicle types to a CSV file
    """
    vehicles = session.exec(select(VehicleType)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "name", "pax_min", "pax_max"])
    
    # Write data
    for vehicle in vehicles:
        writer.writerow([vehicle.id, vehicle.name, vehicle.pax_min, vehicle.pax_max])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=vehicles.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/segments", response_class=Response)
async def export_segments(session: Session = Depends(get_session)):
    """
    Export all segment templates to a CSV file
    """
    segments = session.exec(select(SegmentTemplate)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "origin_id", "dest_id", "km_distance", "default_duration"])
    
    # Write data
    for segment in segments:
        writer.writerow([
            segment.id, 
            segment.origin_id, 
            segment.dest_id, 
            segment.km_distance, 
            segment.default_duration
        ])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=segments.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/segment_prices", response_class=Response)
async def export_segment_prices(session: Session = Depends(get_session)):
    """
    Export all segment vehicle prices to a CSV file
    """
    prices = session.exec(select(SegmentVehiclePrice)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["template_id", "vehicle_id", "net_cost"])
    
    # Write data
    for price in prices:
        writer.writerow([price.template_id, price.vehicle_id, price.net_cost])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=segment_prices.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/attractions", response_class=Response)
async def export_attractions(session: Session = Depends(get_session)):
    """
    Export all attractions to a CSV file
    """
    attractions = session.exec(select(Attraction)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "city_id", "name_en", "default_net", "duration"])
    
    # Write data
    for attraction in attractions:
        writer.writerow([
            attraction.id, 
            attraction.city_id, 
            attraction.name_en, 
            attraction.default_net, 
            attraction.duration
        ])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=attractions.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/service_fees", response_class=Response)
async def export_service_fees(session: Session = Depends(get_session)):
    """
    Export all service fees to a CSV file
    """
    fees = session.exec(select(ServiceFee)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "name_en", "basis", "default_net"])
    
    # Write data
    for fee in fees:
        writer.writerow([fee.id, fee.name_en, fee.basis, fee.default_net])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=service_fees.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/meals", response_class=Response)
async def export_meals(session: Session = Depends(get_session)):
    """
    Export all meals to a CSV file
    """
    meals = session.exec(select(Meal)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "city_id", "name_en", "meal_type", "default_net"])
    
    # Write data
    for meal in meals:
        writer.writerow([
            meal.id, 
            meal.city_id, 
            meal.name_en, 
            meal.meal_type, 
            meal.default_net
        ])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=meals.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/accommodations", response_class=Response)
async def export_accommodations(session: Session = Depends(get_session)):
    """
    Export all accommodations to a CSV file
    """
    accommodations = session.exec(select(Accommodation)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "city_id", "name_en", "category", "net_per_room", "breakfast_included"])
    
    # Write data
    for acc in accommodations:
        writer.writerow([
            acc.id, 
            acc.city_id, 
            acc.name_en, 
            acc.category, 
            acc.net_per_room, 
            acc.breakfast_included
        ])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=accommodations.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/tours", response_class=Response)
async def export_tours(session: Session = Depends(get_session)):
    """
    Export all tours to a CSV file
    """
    tours = session.exec(select(Tour)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "title", "pax_count", "margin_pct", "owner_id"])
    
    # Write data
    for tour in tours:
        writer.writerow([
            tour.id, 
            tour.title, 
            tour.pax_count, 
            tour.margin_pct, 
            tour.owner_id or ""
        ])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=tours.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/city_stays", response_class=Response)
async def export_city_stays(session: Session = Depends(get_session)):
    """
    Export all city stays to a CSV file
    """
    stays = session.exec(select(CityStay)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "tour_id", "city_id", "nights", "days", "client_hotel", "seq_no"])
    
    # Write data
    for stay in stays:
        writer.writerow([
            stay.id, 
            stay.tour_id, 
            stay.city_id, 
            stay.nights, 
            stay.days, 
            stay.client_hotel, 
            stay.seq_no
        ])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=city_stays.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response


@router.get("/export/day_segments", response_class=Response)
async def export_day_segments(session: Session = Depends(get_session)):
    """
    Export all day segments to a CSV file
    """
    segments = session.exec(select(DaySegment)).all()
    
    # Create CSV in memory
    output = StringIO()
    writer = csv.writer(output)
    
    # Write header
    writer.writerow(["id", "stay_id", "tour_id", "segment_type", "template_id", "date_offset"])
    
    # Write data
    for segment in segments:
        writer.writerow([
            segment.id, 
            segment.stay_id or "", 
            segment.tour_id or "", 
            segment.segment_type, 
            segment.template_id or "", 
            segment.date_offset
        ])
    
    # Create response with CSV content
    response = Response(content=output.getvalue())
    response.headers["Content-Disposition"] = "attachment; filename=day_segments.csv"
    response.headers["Content-Type"] = "text/csv"
    
    return response
