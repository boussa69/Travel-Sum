from sqlmodel import Session, select
from .models import VehicleType, SegmentVehiclePrice

def pick_vehicle_and_price(session: Session, template_id: int, pax: int):
    """
    Returns vehicle_id, net_cost for the pax count on this segment template.
    """
    # 1. Find suitable vehicle
    vehicle = session.exec(
        select(VehicleType)
        .where(VehicleType.pax_min <= pax, VehicleType.pax_max >= pax)
    ).first()
    if not vehicle:
        raise ValueError("No vehicle fits pax count")

    # 2. Fetch price for that vehicle & template
    price = session.exec(
        select(SegmentVehiclePrice.net_cost)
        .where(
            SegmentVehiclePrice.template_id == template_id,
            SegmentVehiclePrice.vehicle_id == vehicle.id
        )
    ).first()
    if price is None:
        raise ValueError("Price missing for this vehicle/template")

    return vehicle, price


def allocate_rooms(pax: int):
    """
    Returns `twin_rooms`, `single_rooms`
    Rule: 1 twin / 2 pax; if pax is odd ⇒ +1 single.
    """
    twin_rooms = pax // 2
    single_rooms = pax % 2
    return twin_rooms, single_rooms