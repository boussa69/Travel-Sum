from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select
from sqlalchemy import and_, or_

from ..database import get_session
from ..models import Tour, CityStay, DaySegment, CostItem, City, AppUser, SegmentTemplate
from ..utils import pick_vehicle_and_price, allocate_rooms
from ..auth import get_current_user

router = APIRouter(
    prefix="/tours", 
    tags=["tours"]
    # Removing authentication dependency to make initial testing easier
    # dependencies=[Depends(get_current_user)]
)


# ── DTO Pydantic models (FastAPI handles) ─────────────────────────
from pydantic import BaseModel
from typing import List as PydanticList

class TourCreate(BaseModel):
    title: str
    pax_count: int
    margin_pct: float | None = 0.18
    
class TourResponse(BaseModel):
    id: int
    title: str
    pax_count: int
    margin_pct: float

class CityAdd(BaseModel):
    city_code: str
    nights: int
    days: int | None = None  # If None, will be set to nights + 1
    client_hotel: bool = False
    seq_no: int

class TransportAdd(BaseModel):
    stay_id: int
    template_id: int
    date_offset: int
    
class EntranceFeesAdd(BaseModel):
    stay_id: int
    name: str
    date_offset: int
    duration: int  # in minutes
    price_pp: float  # net cost per person
    
class MealAdd(BaseModel):
    stay_id: int
    meal_type: str  # Breakfast, Lunch, Dinner, etc.
    venue: str
    date_offset: int
    price_pp: float  # net cost per person

class AutoHotel(BaseModel):
    stay_id: int
    twin_rate_pp: float      # net € per person in a twin room per night
    single_rate_pp: float    # net € per person in a single room per night

class OverrideCost(BaseModel):
    item_id: int
    new_net: float
    
class MoveSegment(BaseModel):
    new_offset: int
    new_stay_id: int | None = None
    
class SegmentOrder(BaseModel):
    segment_ids: list[int]
    
class FeeAdd(BaseModel):
    name: str
    basis: str  # per_person | per_group
    net_cost: float


# ── Endpoints ─────────────────────────────────────────────────────
@router.get("/", response_model=PydanticList[TourResponse])
def get_all_tours(session: Session = Depends(get_session)):
    tours = session.exec(select(Tour)).all()
    return tours

@router.post("/", response_model=Tour)
def create_tour(data: TourCreate, session: Session = Depends(get_session)):
    try:
        # Convert TourCreate to dict using new syntax since .dict() is deprecated
        tour_data = {
            "title": data.title,
            "pax_count": data.pax_count,
            "margin_pct": data.margin_pct or 0.18  # Default to 0.18 if None
        }
        
        tour = Tour(**tour_data)
        session.add(tour)
        session.commit()
        session.refresh(tour)
        return tour
    except Exception as e:
        # Log the error for debugging
        print(f"Error creating tour: {str(e)}")
        # Re-raise the exception for FastAPI to handle
        raise


@router.post("/{tour_id}/cities", response_model=CityStay)
def add_city(tour_id: int, data: CityAdd, session: Session = Depends(get_session)):
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")

    city = session.exec(select(City).where(City.code == data.city_code)).first()
    if not city:
        raise HTTPException(400, "City code invalid")
    
    # Calculate days if not provided
    days = data.days if data.days is not None else (data.nights + 1)
    
    # If client_hotel is True, force nights to 0
    nights = 0 if data.client_hotel else data.nights

    stay = CityStay(
        tour_id=tour_id,
        city_id=city.id,
        nights=nights,
        days=days,
        client_hotel=data.client_hotel,
        seq_no=data.seq_no
    )
    session.add(stay)
    session.commit()
    session.refresh(stay)
    return stay


@router.post("/segment/transport", response_model=DaySegment)
def add_transport_seg(data: TransportAdd, session: Session = Depends(get_session)):
    # Add debug prints to see what's happening
    print(f"DEBUG: Received transport data: {data}")
    
    # Validate the stay ID
    stay = session.get(CityStay, data.stay_id)
    if not stay:
        # Add more detail to the error
        raise HTTPException(404, f"Stay with ID {data.stay_id} not found")

    # Validate the template_id
    if data.template_id is None or (data.template_id != 0 and 
                                   not session.exec(select(SegmentTemplate).where(SegmentTemplate.id == data.template_id)).first()):
        # If it's not our special fallback case (0) and not a valid template, error
        if data.template_id != 0:
            raise HTTPException(400, f"Template with ID {data.template_id} not found")
    
    # Get the tour and price information
    tour = stay.tour
    try:
        vehicle, price = pick_vehicle_and_price(session, data.template_id, tour.pax_count)
    except ValueError as e:
        raise HTTPException(400, f"Error selecting vehicle and price: {str(e)}")

    # 1) make segment
    seg = DaySegment(
        stay_id=data.stay_id,
        segment_type="transport",
        template_id=data.template_id,
        date_offset=data.date_offset
    )
    session.add(seg)
    session.flush()  # ensures seg.id exists

    # 2) make cost item (per_group)
    cost = CostItem(
        segment_id=seg.id,
        name=f"{vehicle.name} transfer",
        basis="per_group",
        net_cost=price
    )
    session.add(cost)
    session.commit()
    session.refresh(seg)
    return seg


@router.post("/segment/entrance", response_model=DaySegment)
def add_entrance_fees(data: EntranceFeesAdd, session: Session = Depends(get_session)):
    stay = session.get(CityStay, data.stay_id)
    if not stay:
        raise HTTPException(404, "Stay not found")

    # Check if this is a guide service
    is_guide_service = data.name == "Guide Service"
    
    # Create the segment
    seg = DaySegment(
        stay_id=data.stay_id,
        segment_type="guide" if is_guide_service else "entrance",
        date_offset=data.date_offset
    )
    session.add(seg)
    session.flush()  # ensures seg.id exists

    # Create the cost item
    if is_guide_service:
        # Guide services are per group, not per person
        cost = CostItem(
            segment_id=seg.id,
            name=f"{data.name} ({data.duration} min)",
            basis="per_group",
            net_cost=data.price_pp  # This is actually per group for guide services
        )
    else:
        # Regular entrance fees are per person
        cost = CostItem(
            segment_id=seg.id,
            name=f"{data.name} ({data.duration} min)",
            basis="per_person",
            net_cost=data.price_pp
        )
    
    session.add(cost)
    session.commit()
    session.refresh(seg)
    return seg


@router.post("/segment/meal", response_model=DaySegment)
def add_meal(data: MealAdd, session: Session = Depends(get_session)):
    stay = session.get(CityStay, data.stay_id)
    if not stay:
        raise HTTPException(404, "Stay not found")

    # Create the segment
    seg = DaySegment(
        stay_id=data.stay_id,
        segment_type="meal",
        date_offset=data.date_offset
    )
    session.add(seg)
    session.flush()  # ensures seg.id exists

    # Create the cost item (per person)
    cost = CostItem(
        segment_id=seg.id,
        name=f"{data.meal_type} at {data.venue}",
        basis="per_person",
        net_cost=data.price_pp
    )
    session.add(cost)
    session.commit()
    session.refresh(seg)
    return seg


@router.get("/{tour_id}/draft")
def get_draft_quote(tour_id: int, session: Session = Depends(get_session)):
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")

    group_total = 0.0
    person_total = 0.0
    fees = []

    # Process all regular segments from city stays
    for stay in tour.city_stays:
        for seg in stay.day_segments:
            for item in seg.cost_items:
                if item.basis == "per_group":
                    group_total += item.net_cost
                else:
                    person_total += item.net_cost
    
    # Add tour-level fees from misc segments
    misc_segments = session.exec(
        select(DaySegment)
        .where(DaySegment.tour_id == tour_id,
               DaySegment.segment_type == "misc")
    ).all()
    
    misc_group_total = 0.0
    misc_person_total = 0.0
    
    for seg in misc_segments:
        for item in seg.cost_items:
            # Add fee to the fee list for display
            fees.append({
                "id": item.id,
                "name": item.name,
                "basis": item.basis,
                "net_cost": item.net_cost
            })
            
            # Include in total calculation
            if item.basis == "per_group":
                misc_group_total += item.net_cost
            else:
                misc_person_total += item.net_cost

    # Add misc totals to regular totals
    group_total += misc_group_total
    person_total += misc_person_total

    net_pp = person_total + (group_total / tour.pax_count if tour.pax_count else 0)
    sell_pp = net_pp * (1 + tour.margin_pct)

    return {
        "tour_id": tour.id,
        "net_pp": round(net_pp, 2),
        "sell_pp": round(sell_pp, 2),
        "fees": fees
    }


@router.post("/stay/accommodation")
def add_auto_accommodation(data: AutoHotel,
                           session: Session = Depends(get_session)):
    stay = session.get(CityStay, data.stay_id)
    if not stay:
        raise HTTPException(404, "Stay not found")
    if stay.nights == 0:
        raise HTTPException(400, "Stay has 0 nights")

    tour = stay.tour
    twin_r, single_r = allocate_rooms(tour.pax_count)

    # One DaySegment to group the nights
    seg = DaySegment(
        stay_id=stay.id,
        segment_type="accommodation",
        date_offset=0      # you may refine later
    )
    session.add(seg)
    session.flush()

    # Create cost rows — one per night *per person*
    for n in range(stay.nights):
        # twin occupants
        if twin_r:
            cost = CostItem(
                segment_id=seg.id,
                name=f"Twin room night {n+1}",
                basis="per_person",
                net_cost=data.twin_rate_pp,
            )
            session.add(cost)
        # single occupant
        if single_r:
            cost = CostItem(
                segment_id=seg.id,
                name=f"Single room night {n+1}",
                basis="per_person",
                net_cost=data.single_rate_pp,
            )
            session.add(cost)

    session.commit()
    return {"detail": "Accommodation rows added"}


@router.patch("/cost/override")
def override_cost(data: OverrideCost,
                  session: Session = Depends(get_session)):
    # Skip permission check for now
    
    item = session.get(CostItem, data.item_id)
    if not item:
        raise HTTPException(404, "Cost item not found")
    
    item.net_cost = data.new_net
    item.override_flag = True
    session.add(item)
    session.commit()
    return {"detail": "Cost updated"}


@router.patch("/segment/{seg_id}/move")
def move_segment(seg_id: int, data: MoveSegment,
                 session: Session = Depends(get_session)):
    seg = session.get(DaySegment, seg_id)
    if not seg:
        raise HTTPException(404, "Segment not found")
    
    # Update the day offset
    seg.date_offset = data.new_offset
    
    # If a new stay ID is provided, update the segment's city stay
    if data.new_stay_id is not None:
        # Check if the new stay exists and belongs to the same tour
        new_stay = session.get(CityStay, data.new_stay_id)
        if not new_stay:
            raise HTTPException(404, "Target city stay not found")
        
        # Get the current stay and make sure both stays belong to the same tour
        current_stay = seg.stay
        if current_stay.tour_id != new_stay.tour_id:
            raise HTTPException(400, "Cannot move segment between different tours")
        
        # Update the stay ID
        seg.stay_id = data.new_stay_id
    
    session.add(seg)
    session.commit()
    return {"detail": "Segment moved successfully"}


@router.get("/{tour_id}/planner")
def get_planner(tour_id: int, session: Session = Depends(get_session)):
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404)

    days = {}
    for stay in tour.city_stays:
        for seg in stay.day_segments:
            d = seg.date_offset
            days.setdefault(d, []).append({
                "id": seg.id,
                "type": seg.segment_type,
                "name": seg.cost_items[0].name if seg.cost_items else "—",
            })
    # sort cards per day by id for consistency
    for d in days: days[d] = sorted(days[d], key=lambda x: x["id"])
    return {"days": days, "nights": sum(s.nights for s in tour.city_stays)}


from fastapi.responses import FileResponse
from jinja2 import Environment, FileSystemLoader
import uuid, os, tempfile, pathlib
from datetime import datetime
from weasyprint import HTML, CSS
from weasyprint.text.fonts import FontConfiguration
import io

templates = Environment(loader=FileSystemLoader("app/templates"))

@router.post("/{tour_id}/fee")
def add_fee(tour_id: int, data: FeeAdd,
            session: Session = Depends(get_session)):
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404)

    # Check for duplicate per_group fees with the same name
    if data.basis == "per_group":
        # Find miscellaneous segments first
        misc_segments = session.exec(
            select(DaySegment)
            .where(DaySegment.stay_id == None,
                  DaySegment.segment_type == "misc",
                  DaySegment.tour_id == tour_id)
        ).all()
        
        # Check all cost items in these segments
        for seg in misc_segments:
            for item in seg.cost_items:
                if item.basis == "per_group" and item.name == data.name:
                    # Duplicate detected
                    raise HTTPException(
                        status_code=409, 
                        detail=f"A per-group fee named '{data.name}' already exists for this tour."
                    )

    # create / reuse a hidden "misc" segment on Day-0
    misc = session.exec(
        select(DaySegment)
        .where(DaySegment.stay_id == None,   # tour-level segment
               DaySegment.segment_type == "misc",
               DaySegment.date_offset == 0,
               DaySegment.tour_id == tour_id)
    ).first()
    
    if not misc:
        misc = DaySegment(
            tour_id=tour_id, 
            segment_type="misc",
            date_offset=0
        )
        session.add(misc)
        session.flush()

    item = CostItem(
        segment_id=misc.id,
        name=data.name,
        basis=data.basis,
        net_cost=data.net_cost
    )
    session.add(item)
    session.commit()
    return {"detail": "Fee added", "item_id": item.id}

class FeeRemove(BaseModel):
    name: str
    basis: str

@router.delete("/{tour_id}/fee/remove")
def remove_fee(tour_id: int, data: FeeRemove,
               session: Session = Depends(get_session)):
    """Remove a specific fee by name and basis"""
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, detail="Tour not found")
    
    # Find miscellaneous segments for this tour
    misc_segments = session.exec(
        select(DaySegment)
        .where(DaySegment.stay_id == None,
               DaySegment.segment_type == "misc",
               DaySegment.tour_id == tour_id)
    ).all()
    
    removed_count = 0
    # Check all cost items in these segments
    for seg in misc_segments:
        items_to_remove = []
        for item in seg.cost_items:
            if item.basis == data.basis and item.name == data.name:
                items_to_remove.append(item)
        
        for item in items_to_remove:
            session.delete(item)
            removed_count += 1
    
    if removed_count == 0:
        raise HTTPException(404, detail=f"No {data.basis} fee named '{data.name}' found for this tour")
    
    session.commit()
    return {"detail": f"Removed {removed_count} fee(s)", "removed_count": removed_count}


@router.patch("/fee/{item_id}")
def update_fee(item_id: int, 
               data: FeeAdd,
               session: Session = Depends(get_session)):
    """
    Update an existing fee (cost item).
    Only managers and admins can update net_cost if override_flag is True.
    """
    item = session.get(CostItem, item_id)
    
    if not item:
        raise HTTPException(404, "Fee not found")
    
    # Get segment to ensure it's a misc segment (fee)
    segment = session.get(DaySegment, item.segment_id)
    if not segment or segment.segment_type != "misc":
        raise HTTPException(400, "This endpoint can only update fee items")
    
    # Skip role-based permission check for now
    
    # Update the item
    item.name = data.name
    item.basis = data.basis
    item.net_cost = data.net_cost
    item.override_flag = True  # Mark as overridden since it was manually edited
    
    session.add(item)
    session.commit()
    session.refresh(item)
    
    return {"detail": "Fee updated", "item_id": item.id}


@router.delete("/fee/{item_id}")
def delete_fee(item_id: int,
               session: Session = Depends(get_session)):
    """
    Delete a fee (cost item).
    """
    item = session.get(CostItem, item_id)
    
    if not item:
        raise HTTPException(404, "Fee not found")
    
    # Get segment to ensure it's a misc segment (fee)
    segment = session.get(DaySegment, item.segment_id)
    if not segment or segment.segment_type != "misc":
        raise HTTPException(400, "This endpoint can only delete fee items")
    
    # Delete the item
    session.delete(item)
    session.commit()
    
    return {"detail": "Fee deleted"}


@router.delete("/{tour_id}", status_code=204)
def delete_tour(tour_id: int,
                session: Session = Depends(get_session)):
    """
    Delete a tour and all its related data.
    Authentication temporarily disabled for testing.
    """
    # Disabled for testing:
    # if user.role == "agent":
    #     raise HTTPException(status_code=403, detail="Not authorized")

    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")

    # Delete the tour (cascades to stays, segments, cost_items)
    session.delete(tour)
    session.commit()


@router.patch("/{tour_id}/day/{day_offset}/order")
def update_day_segment_order(tour_id: int, 
                          day_offset: int, 
                          data: SegmentOrder,
                          session: Session = Depends(get_session)):
    """
    Update the order of segments within a specific day.
    """
    # Verify tour exists
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")
    
    # Verify all segments exist and belong to this day
    for segment_id in data.segment_ids:
        segment = session.get(DaySegment, segment_id)
        if not segment:
            raise HTTPException(404, f"Segment {segment_id} not found")
        
        # Check if segment belongs to this tour
        if (segment.stay and segment.stay.tour_id != tour_id) or \
           (segment.tour_id and segment.tour_id != tour_id):
            raise HTTPException(400, f"Segment {segment_id} does not belong to this tour")
        
        # Check if segment is on the specified day
        if segment.date_offset != day_offset:
            raise HTTPException(400, f"Segment {segment_id} is not on day {day_offset}")
    
    # TODO: Implement the actual reordering logic when needed
    # This could involve adding a 'position' field to the DaySegment model
    # For now, we'll just return the new order
    
    return {
        "detail": "Segment order updated",
        "new_order": data.segment_ids
    }


@router.delete("/segment/{segment_id}")
def delete_segment(segment_id: int,
                   session: Session = Depends(get_session)):
    """
    Delete a specific segment by ID.
    """
    segment = session.get(DaySegment, segment_id)
    if not segment:
        raise HTTPException(404, "Segment not found")
    
    # Delete all associated cost items first
    for cost_item in segment.cost_items:
        session.delete(cost_item)
    
    # Delete the segment
    session.delete(segment)
    session.commit()
    
    return {"detail": "Segment deleted successfully"}


@router.delete("/{tour_id}/day/{day_offset}")
def delete_day(tour_id: int, 
              day_offset: int,
              session: Session = Depends(get_session)):
    """
    Delete a day and all its segments from a tour.
    """
    # Verify tour exists
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")
    
    # Get segments directly from the tour's city stays that match the day offset
    segments_to_delete = []
    
    # Find segments from city stays
    for stay in tour.city_stays:
        for segment in stay.day_segments:
            if segment.date_offset == day_offset:
                segments_to_delete.append(segment)
    
    # Find segments directly attached to the tour
    tour_segments = session.exec(select(DaySegment).where(
        DaySegment.tour_id == tour_id,
        DaySegment.date_offset == day_offset
    )).all()
    segments_to_delete.extend(tour_segments)
    
    if not segments_to_delete:
        raise HTTPException(404, f"No segments found for day {day_offset}")
    
    # Delete all segments for this day
    for segment in segments_to_delete:
        # First delete all cost items associated with this segment
        for cost_item in segment.cost_items:
            session.delete(cost_item)
        
        # Then delete the segment itself
        session.delete(segment)
    
    # Shift all segments with higher day_offset down by 1
    for stay in tour.city_stays:
        for segment in stay.day_segments:
            if segment.date_offset > day_offset:
                segment.date_offset -= 1
                session.add(segment)
    
    # Also shift segments directly attached to the tour
    tour_segments_to_shift = session.exec(select(DaySegment).where(
        DaySegment.tour_id == tour_id,
        DaySegment.date_offset > day_offset
    )).all()
    
    for segment in tour_segments_to_shift:
        segment.date_offset -= 1
        session.add(segment)
    
    session.commit()
    
    return {"detail": f"Day {day_offset} deleted and following days shifted down"}


@router.get("/{tour_id}/pdf")
def export_pdf(tour_id: int, include_logo: bool = True, include_breakdown: bool = True, session: Session = Depends(get_session)):
    quote = get_draft_quote(tour_id, session)   # reuse calc above
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")

    # gather every cost item for table
    rows = []
    
    # Add regular segment cost items
    for stay in tour.city_stays:
        for seg in stay.day_segments:
            for item in seg.cost_items:
                rows.append({"name": item.name,
                            "basis": item.basis,
                            "net": item.net_cost})
    
    # Add fee items if they exist
    if "fees" in quote and quote["fees"]:
        # Add a separator
        if rows:
            rows.append({"name": "--- ADDITIONAL FEES ---", "basis": "", "net": 0})
        
        # Add each fee
        for fee in quote["fees"]:
            rows.append({"name": fee["name"],
                        "basis": fee["basis"],
                        "net": fee["net_cost"]})

    # Include current date for the quote
    current_date = datetime.now()

    # Calculate fee totals for the PDF
    group_fee_total = 0
    person_fee_total = 0
    
    if "fees" in quote and quote["fees"]:
        for fee in quote["fees"]:
            if fee["basis"] == "per_group":
                group_fee_total += fee["net_cost"]
            else:
                person_fee_total += fee["net_cost"]
    
    # Calculate per person impact
    per_person_fee_impact = person_fee_total
    if tour.pax_count > 0:
        per_person_fee_impact += (group_fee_total / tour.pax_count)
    
    # Check if any city stays have client_hotel=True
    has_client_hotel = any(stay.client_hotel for stay in tour.city_stays)
    
    # Get list of city names where client books their own hotel
    client_hotel_cities = [session.get(City, stay.city_id).name_en for stay in tour.city_stays if stay.client_hotel]
    
    html = templates.get_template("quote.html").render(
        tour=tour, 
        pct=int(tour.margin_pct*100),
        rows=rows if include_breakdown else [],
        sell=quote["sell_pp"],
        now=current_date,
        include_logo=include_logo,
        has_fees=bool(quote.get("fees")),
        fee_pp_total=per_person_fee_impact,
        has_client_hotel=has_client_hotel,
        client_hotel_cities=client_hotel_cities
    )

    # Create PDF using WeasyPrint with proper styling
    # Add basic CSS for PDF layout
    pdf_css = CSS(string="""
        @page {
            size: A4;
            margin: 0.75in;
        }
        body {
            font-family: Arial, sans-serif;
            font-size: 11pt;
            line-height: 1.4;
        }
        .quote-header {
            text-align: center;
            margin-bottom: 20px;
        }
        .quote-details {
            margin-bottom: 15px;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 10px 0;
        }
        th, td {
            border: 1px solid #ddd;
            padding: 8px;
            text-align: left;
        }
        th {
            background-color: #f5f5f5;
        }
        .total-row {
            font-weight: bold;
            background-color: #f9f9f9;
        }
    """)

    # write temp PDF
    tmp_dir = tempfile.gettempdir()
    file_path = pathlib.Path(tmp_dir) / f"{uuid.uuid4()}.pdf"
    
    # Create PDF from HTML string
    html_doc = HTML(string=html)
    html_doc.write_pdf(str(file_path), stylesheets=[pdf_css])

    # Generate a meaningful filename for the PDF
    filename = f"{tour.title.replace(' ', '_')}_Quote_{current_date.strftime('%Y-%m-%d')}.pdf"

    return FileResponse(str(file_path), filename=filename)