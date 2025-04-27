from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from ..database import get_session
from ..models import Tour, CityStay, DaySegment, CostItem, City
from ..utils import pick_vehicle_and_price

router = APIRouter(prefix="/tours", tags=["tours"])


# ── DTO Pydantic models (FastAPI handles) ─────────────────────────
from pydantic import BaseModel

class TourCreate(BaseModel):
    title: str
    pax_count: int
    margin_pct: float | None = 0.18

class CityAdd(BaseModel):
    city_code: str
    nights: int
    seq_no: int

class TransportAdd(BaseModel):
    stay_id: int
    template_id: int
    date_offset: int


# ── Endpoints ─────────────────────────────────────────────────────
@router.post("/", response_model=Tour)
def create_tour(data: TourCreate, session: Session = Depends(get_session)):
    tour = Tour(**data.dict())
    session.add(tour)
    session.commit()
    session.refresh(tour)
    return tour


@router.post("/{tour_id}/cities", response_model=CityStay)
def add_city(tour_id: int, data: CityAdd, session: Session = Depends(get_session)):
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")

    city = session.exec(select(City).where(City.code == data.city_code)).first()
    if not city:
        raise HTTPException(400, "City code invalid")

    stay = CityStay(
        tour_id=tour_id,
        city_id=city.id,
        nights=data.nights,
        seq_no=data.seq_no
    )
    session.add(stay)
    session.commit()
    session.refresh(stay)
    return stay


@router.post("/segment/transport", response_model=DaySegment)
def add_transport_seg(data: TransportAdd, session: Session = Depends(get_session)):
    stay = session.get(CityStay, data.stay_id)
    if not stay:
        raise HTTPException(404, "Stay not found")

    tour = stay.tour
    vehicle, price = pick_vehicle_and_price(session, data.template_id, tour.pax_count)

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


@router.get("/{tour_id}/draft")
def get_draft_quote(tour_id: int, session: Session = Depends(get_session)):
    tour = session.get(Tour, tour_id)
    if not tour:
        raise HTTPException(404, "Tour not found")

    group_total = 0.0
    person_total = 0.0

    for stay in tour.city_stays:
        for seg in stay.day_segments:
            for item in seg.cost_items:
                if item.basis == "per_group":
                    group_total += item.net_cost
                else:
                    person_total += item.net_cost

    net_pp = person_total + (group_total / tour.pax_count if tour.pax_count else 0)
    sell_pp = net_pp * (1 + tour.margin_pct)

    return {
        "tour_id": tour.id,
        "net_pp": round(net_pp, 2),
        "sell_pp": round(sell_pp, 2)
    }