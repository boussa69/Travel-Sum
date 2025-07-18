# app/routers/packages.py
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Depends, Request
from fastapi.responses import HTMLResponse
from sqlmodel import Session, select
from ..database import get_session
from ..models import (
    PackageDeal, PackageItem, GroupDiscountTier, SeasonPeriod, 
    SeasonalPriceAdjustment, Tour, CityStay, DaySegment, CostItem,
    Attraction, Meal, Accommodation, ServiceFee
)
from datetime import datetime, date
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/packages", tags=["packages"])

# ── Package Deals Management ──────────────────────────────────────────────────────────

@router.get("/", response_class=HTMLResponse)
async def packages_page(request: Request, session: Session = Depends(get_session)):
    """Package deals and group discounts management page"""
    
    # Get all package deals
    package_deals = session.exec(select(PackageDeal)).all()
    
    # Get all group discount tiers
    group_discounts = session.exec(select(GroupDiscountTier)).all()
    
    # Get all seasonal adjustments
    seasonal_adjustments = session.exec(
        select(SeasonalPriceAdjustment)
        .join(SeasonPeriod)
        .where(SeasonPeriod.end_date >= date.today())
    ).all()
    
    from ..main import templates
    return templates.TemplateResponse(
        "packages.html",
        {
            "request": request,
            "package_deals": package_deals,
            "group_discounts": group_discounts,
            "seasonal_adjustments": seasonal_adjustments,
            "today": date.today()
        }
    )

@router.post("/api/package-deals")
async def create_package_deal(
    package_data: dict,
    session: Session = Depends(get_session)
):
    """Create a new package deal"""
    try:
        # Create package deal
        package = PackageDeal(
            name=package_data["name"],
            description=package_data["description"],
            discount_percentage=float(package_data["discount_percentage"]) / 100,
            min_items=int(package_data["min_items"]),
            active=package_data.get("active", True)
        )
        
        session.add(package)
        session.commit()
        session.refresh(package)
        
        # Add package items if provided
        if "items" in package_data:
            for item_data in package_data["items"]:
                item = PackageItem(
                    package_id=package.id,
                    item_type=item_data["item_type"],
                    item_id=item_data.get("item_id"),
                    required=item_data.get("required", False)
                )
                session.add(item)
        
        session.commit()
        
        return {
            "message": "Package deal created successfully",
            "package_id": package.id,
            "name": package.name,
            "discount_percentage": package.discount_percentage * 100
        }
        
    except Exception as e:
        logger.error(f"Error creating package deal: {e}")
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create package deal: {str(e)}")

@router.put("/api/package-deals/{package_id}")
async def update_package_deal(
    package_id: int,
    package_data: dict,
    session: Session = Depends(get_session)
):
    """Update an existing package deal"""
    try:
        package = session.get(PackageDeal, package_id)
        if not package:
            raise HTTPException(status_code=404, detail="Package deal not found")
        
        # Update package fields
        package.name = package_data.get("name", package.name)
        package.description = package_data.get("description", package.description)
        package.discount_percentage = float(package_data.get("discount_percentage", package.discount_percentage * 100)) / 100
        package.min_items = int(package_data.get("min_items", package.min_items))
        package.active = package_data.get("active", package.active)
        
        session.add(package)
        session.commit()
        
        return {
            "message": "Package deal updated successfully",
            "package_id": package.id,
            "name": package.name
        }
        
    except Exception as e:
        logger.error(f"Error updating package deal: {e}")
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to update package deal: {str(e)}")

@router.delete("/api/package-deals/{package_id}")
async def delete_package_deal(
    package_id: int,
    session: Session = Depends(get_session)
):
    """Delete a package deal"""
    try:
        package = session.get(PackageDeal, package_id)
        if not package:
            raise HTTPException(status_code=404, detail="Package deal not found")
        
        session.delete(package)
        session.commit()
        
        return {"message": "Package deal deleted successfully"}
        
    except Exception as e:
        logger.error(f"Error deleting package deal: {e}")
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to delete package deal: {str(e)}")

# ── Group Discounts Management ─────────────────────────────────────────────────────────

@router.post("/api/group-discounts")
async def create_group_discount(
    discount_data: dict,
    session: Session = Depends(get_session)
):
    """Create a new group discount tier"""
    try:
        discount = GroupDiscountTier(
            min_pax=int(discount_data["min_pax"]),
            max_pax=int(discount_data["max_pax"]) if discount_data.get("max_pax") else None,
            discount_percentage=float(discount_data["discount_percentage"]) / 100,
            discount_name=discount_data["discount_name"],
            applies_to=discount_data.get("applies_to", "all")
        )
        
        session.add(discount)
        session.commit()
        session.refresh(discount)
        
        return {
            "message": "Group discount created successfully",
            "discount_id": discount.id,
            "discount_name": discount.discount_name,
            "discount_percentage": discount.discount_percentage * 100
        }
        
    except Exception as e:
        logger.error(f"Error creating group discount: {e}")
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create group discount: {str(e)}")

@router.put("/api/group-discounts/{discount_id}")
async def update_group_discount(
    discount_id: int,
    discount_data: dict,
    session: Session = Depends(get_session)
):
    """Update an existing group discount tier"""
    try:
        discount = session.get(GroupDiscountTier, discount_id)
        if not discount:
            raise HTTPException(status_code=404, detail="Group discount not found")
        
        # Update discount fields
        discount.min_pax = int(discount_data.get("min_pax", discount.min_pax))
        discount.max_pax = int(discount_data.get("max_pax")) if discount_data.get("max_pax") else None
        discount.discount_percentage = float(discount_data.get("discount_percentage", discount.discount_percentage * 100)) / 100
        discount.discount_name = discount_data.get("discount_name", discount.discount_name)
        discount.applies_to = discount_data.get("applies_to", discount.applies_to)
        
        session.add(discount)
        session.commit()
        
        return {
            "message": "Group discount updated successfully",
            "discount_id": discount.id,
            "discount_name": discount.discount_name
        }
        
    except Exception as e:
        logger.error(f"Error updating group discount: {e}")
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to update group discount: {str(e)}")

@router.delete("/api/group-discounts/{discount_id}")
async def delete_group_discount(
    discount_id: int,
    session: Session = Depends(get_session)
):
    """Delete a group discount tier"""
    try:
        discount = session.get(GroupDiscountTier, discount_id)
        if not discount:
            raise HTTPException(status_code=404, detail="Group discount not found")
        
        session.delete(discount)
        session.commit()
        
        return {"message": "Group discount deleted successfully"}
        
    except Exception as e:
        logger.error(f"Error deleting group discount: {e}")
        session.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to delete group discount: {str(e)}")

# ── Pricing Calculator with Discounts ─────────────────────────────────────────────────

@router.post("/api/calculate-discounts")
async def calculate_tour_discounts(
    calculation_data: dict,
    session: Session = Depends(get_session)
):
    """Calculate applicable discounts for a tour"""
    try:
        tour_id = calculation_data["tour_id"]
        pax_count = calculation_data["pax_count"]
        travel_date = datetime.strptime(calculation_data["travel_date"], "%Y-%m-%d").date()
        
        # Get tour details
        tour = session.get(Tour, tour_id)
        if not tour:
            raise HTTPException(status_code=404, detail="Tour not found")
        
        # Calculate base cost
        base_cost = calculate_base_tour_cost(tour, session)
        
        # Apply group discounts
        group_discount = calculate_group_discount(pax_count, session)
        
        # Apply seasonal adjustments
        seasonal_adjustment = calculate_seasonal_adjustment(travel_date, session)
        
        # Apply package deals
        package_discount = calculate_package_discount(tour, session)
        
        # Calculate final pricing
        discounted_cost = base_cost
        
        # Apply group discount
        if group_discount:
            discounted_cost *= (1 - group_discount["discount_percentage"])
        
        # Apply seasonal adjustment
        if seasonal_adjustment:
            discounted_cost *= seasonal_adjustment["adjustment_percentage"]
        
        # Apply package discount
        if package_discount:
            discounted_cost *= (1 - package_discount["discount_percentage"])
        
        total_savings = base_cost - discounted_cost
        
        return {
            "base_cost": base_cost,
            "discounted_cost": discounted_cost,
            "total_savings": total_savings,
            "savings_percentage": (total_savings / base_cost * 100) if base_cost > 0 else 0,
            "applied_discounts": {
                "group_discount": group_discount,
                "seasonal_adjustment": seasonal_adjustment,
                "package_discount": package_discount
            }
        }
        
    except Exception as e:
        logger.error(f"Error calculating discounts: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to calculate discounts: {str(e)}")

# ── Helper Functions ──────────────────────────────────────────────────────────────────

def calculate_base_tour_cost(tour: Tour, session: Session) -> float:
    """Calculate the base cost of a tour without discounts"""
    total_cost = 0.0
    
    # Calculate cost from all segments
    for stay in tour.city_stays:
        for segment in stay.day_segments:
            for cost_item in segment.cost_items:
                if cost_item.basis == "per_group":
                    total_cost += cost_item.net_cost
                else:
                    total_cost += cost_item.net_cost * tour.pax_count
    
    # Add tour-level misc segments
    misc_segments = session.exec(
        select(DaySegment).where(
            DaySegment.tour_id == tour.id,
            DaySegment.segment_type == "misc"
        )
    ).all()
    
    for segment in misc_segments:
        for cost_item in segment.cost_items:
            if cost_item.basis == "per_group":
                total_cost += cost_item.net_cost
            else:
                total_cost += cost_item.net_cost * tour.pax_count
    
    return total_cost

def calculate_group_discount(pax_count: int, session: Session) -> Optional[dict]:
    """Calculate applicable group discount based on passenger count"""
    discount = session.exec(
        select(GroupDiscountTier).where(
            GroupDiscountTier.min_pax <= pax_count,
            (GroupDiscountTier.max_pax >= pax_count) | (GroupDiscountTier.max_pax.is_(None))
        ).order_by(GroupDiscountTier.discount_percentage.desc())
    ).first()
    
    if discount:
        return {
            "discount_id": discount.id,
            "discount_name": discount.discount_name,
            "discount_percentage": discount.discount_percentage,
            "min_pax": discount.min_pax,
            "max_pax": discount.max_pax
        }
    
    return None

def calculate_seasonal_adjustment(travel_date: date, session: Session) -> Optional[dict]:
    """Calculate seasonal price adjustment for travel date"""
    adjustment = session.exec(
        select(SeasonalPriceAdjustment)
        .join(SeasonPeriod)
        .where(
            SeasonPeriod.start_date <= travel_date,
            SeasonPeriod.end_date >= travel_date
        )
    ).first()
    
    if adjustment:
        return {
            "adjustment_id": adjustment.id,
            "adjustment_percentage": adjustment.adjustment_percentage,
            "season_name": adjustment.season.name,
            "season_type": adjustment.season.season_type
        }
    
    return None

def calculate_package_discount(tour: Tour, session: Session) -> Optional[dict]:
    """Calculate applicable package discount for a tour"""
    # This is a simplified implementation
    # In a real scenario, you'd analyze the tour's segments to see if they qualify for packages
    
    # For now, return None (no package discount)
    # You could extend this to analyze tour segments and match them against package items
    return None

# ── Analytics and Reporting ───────────────────────────────────────────────────────────

@router.get("/api/discount-analytics")
async def get_discount_analytics(
    session: Session = Depends(get_session)
):
    """Get analytics on discount usage and effectiveness"""
    try:
        # Get all group discounts
        group_discounts = session.exec(select(GroupDiscountTier)).all()
        
        # Get all package deals
        package_deals = session.exec(select(PackageDeal)).all()
        
        # Get all seasonal adjustments
        seasonal_adjustments = session.exec(select(SeasonalPriceAdjustment)).all()
        
        # Calculate some basic statistics
        total_discounts = len(group_discounts) + len(package_deals) + len(seasonal_adjustments)
        active_packages = len([p for p in package_deals if p.active])
        
        return {
            "total_discounts": total_discounts,
            "group_discount_tiers": len(group_discounts),
            "package_deals": len(package_deals),
            "active_packages": active_packages,
            "seasonal_adjustments": len(seasonal_adjustments),
            "discount_types": {
                "group_discounts": [
                    {
                        "id": d.id,
                        "name": d.discount_name,
                        "min_pax": d.min_pax,
                        "max_pax": d.max_pax,
                        "discount_percentage": d.discount_percentage * 100
                    }
                    for d in group_discounts
                ],
                "package_deals": [
                    {
                        "id": p.id,
                        "name": p.name,
                        "discount_percentage": p.discount_percentage * 100,
                        "active": p.active
                    }
                    for p in package_deals
                ]
            }
        }
        
    except Exception as e:
        logger.error(f"Error getting discount analytics: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get analytics: {str(e)}")