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
        # Fallback to first vehicle if no perfect match
        vehicle = session.exec(select(VehicleType)).first()
        if not vehicle:
            raise ValueError("No vehicles found in database")

    # Special case for template_id = 0 (fallback local transfer)
    if template_id == 0:
        # Use predefined price based on vehicle type
        if vehicle.name == "Sedan":
            return vehicle, 45.0
        elif vehicle.name == "HiAce" or "Minivan" in vehicle.name:
            return vehicle, 60.0
        elif vehicle.name == "Coaster" or "Van" in vehicle.name:
            return vehicle, 85.0
        elif vehicle.name == "Coach" or "Bus" in vehicle.name:
            return vehicle, 130.0
        else:
            # Default price for unknown vehicle types
            return vehicle, 75.0

    # 2. Fetch price for that vehicle & template
    price = session.exec(
        select(SegmentVehiclePrice.net_cost)
        .where(
            SegmentVehiclePrice.template_id == template_id,
            SegmentVehiclePrice.vehicle_id == vehicle.id
        )
    ).first()
    
    if price is None:
        # For actual database templates with missing prices, fall back to default pricing
        if vehicle.name == "Sedan":
            price = 45.0
        elif vehicle.name == "HiAce" or "Minivan" in vehicle.name:
            price = 60.0  
        elif vehicle.name == "Coaster" or "Van" in vehicle.name:
            price = 85.0
        elif vehicle.name == "Coach" or "Bus" in vehicle.name:
            price = 130.0
        else:
            # Default fallback price
            price = 75.0
            
    return vehicle, price


def allocate_rooms(pax: int):
    """
    Returns `twin_rooms`, `single_rooms`
    Rule: 1 twin / 2 pax; if pax is odd ⇒ +1 single.
    """
    twin_rooms = pax // 2
    single_rooms = pax % 2
    return twin_rooms, single_rooms