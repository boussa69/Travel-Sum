from sqlmodel import Session, select
from datetime import date
from .models import VehicleType, SegmentVehiclePrice, SeasonPeriod, SeasonalPriceAdjustment, GroupDiscountTier, PackageDeal, PackageItem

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


def get_seasonal_adjustment(session: Session, travel_date: date, item_type: str = "all"):
    """
    Returns the seasonal adjustment factor for a given date and item type.
    - travel_date: The date of travel
    - item_type: Type of item to adjust (all, transport, accommodation, attraction, meal)
    Returns a multiplier, e.g., 1.2 for 20% increase, 0.9 for 10% discount
    """
    # Find if the travel date falls into any defined season period
    season = session.exec(
        select(SeasonPeriod)
        .where(
            SeasonPeriod.start_date <= travel_date,
            SeasonPeriod.end_date >= travel_date
        )
    ).first()
    
    if not season:
        # No specific season defined for this date, use regular season (no adjustment)
        return 1.0
    
    # Find adjustment for this season and item type
    adjustment = session.exec(
        select(SeasonalPriceAdjustment)
        .where(
            SeasonalPriceAdjustment.season_id == season.id,
            (SeasonalPriceAdjustment.applies_to == item_type) | 
            (SeasonalPriceAdjustment.applies_to == "all")
        )
    ).first()
    
    if not adjustment:
        # No specific adjustment for this season/item type, use default
        if season.season_type == "low":
            return 0.9  # 10% discount for low season
        elif season.season_type == "high":
            return 1.1  # 10% increase for high season
        elif season.season_type == "peak":
            return 1.2  # 20% increase for peak season
        else:  # regular season
            return 1.0
    
    return adjustment.adjustment_percentage


def get_group_discount(session: Session, pax_count: int, item_type: str = "all"):
    """
    Returns the group discount factor for a given group size and item type.
    - pax_count: Number of passengers in the group
    - item_type: Type of item to discount (all, transport, accommodation, attraction, meal)
    Returns a multiplier, e.g., 0.95 for 5% discount
    """
    # Find applicable discount tier for this group size and item type
    discount_tier = session.exec(
        select(GroupDiscountTier)
        .where(
            GroupDiscountTier.min_pax <= pax_count,
            (GroupDiscountTier.max_pax >= pax_count) | (GroupDiscountTier.max_pax.is_(None)),
            (GroupDiscountTier.applies_to == item_type) | (GroupDiscountTier.applies_to == "all")
        )
        .order_by(GroupDiscountTier.discount_percentage)  # Smallest discount first
    ).first()
    
    if not discount_tier:
        # No discount tier defined for this group size/item type
        return 1.0
    
    # Return the discount multiplier (1 - discount percentage)
    return 1.0 - discount_tier.discount_percentage


def check_package_deal(session: Session, item_types_and_ids: list):
    """
    Checks if a collection of items qualifies for any package deals.
    - item_types_and_ids: List of tuples (item_type, item_id)
    Returns the package deal discount percentage if qualified, or 0 if not
    """
    # Get all active package deals
    package_deals = session.exec(
        select(PackageDeal)
        .where(PackageDeal.active == True)
    ).all()
    
    for deal in package_deals:
        # Get all items in this package
        package_items = session.exec(
            select(PackageItem)
            .where(PackageItem.package_id == deal.id)
        ).all()
        
        # Check if we have the required items
        required_items = [item for item in package_items if item.required]
        all_required_present = True
        
        for req_item in required_items:
            found = False
            for user_item_type, user_item_id in item_types_and_ids:
                if req_item.item_type == user_item_type:
                    if req_item.item_id is None or req_item.item_id == user_item_id:
                        found = True
                        break
            
            if not found:
                all_required_present = False
                break
        
        if not all_required_present:
            continue
        
        # Count how many optional items match
        optional_items = [item for item in package_items if not item.required]
        matching_optional_count = 0
        
        for opt_item in optional_items:
            for user_item_type, user_item_id in item_types_and_ids:
                if opt_item.item_type == user_item_type:
                    if opt_item.item_id is None or opt_item.item_id == user_item_id:
                        matching_optional_count += 1
                        break
        
        # Check if we have enough items to qualify for the deal
        total_matching = len(required_items) + matching_optional_count
        if total_matching >= deal.min_items:
            # Qualified for this package deal!
            return deal.discount_percentage
    
    # No qualifying package deals found
    return 0.0


def apply_price_adjustments(base_price: float, travel_date: date, pax_count: int, 
                          item_type: str, session: Session):
    """
    Apply all price adjustments (seasonal, group discount, package deals) to a base price.
    - base_price: Original net price
    - travel_date: Date of travel
    - pax_count: Number of passengers
    - item_type: Type of item (transport, accommodation, attraction, meal)
    - session: Database session
    Returns the adjusted price
    """
    # Apply seasonal adjustment
    seasonal_factor = get_seasonal_adjustment(session, travel_date, item_type)
    adjusted_price = base_price * seasonal_factor
    
    # Apply group discount
    group_discount_factor = get_group_discount(session, pax_count, item_type)
    adjusted_price = adjusted_price * group_discount_factor
    
    # Package deals would typically be applied at the quote/tour level, not individual items
    
    return adjusted_price