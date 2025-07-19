# app/routers/packages.py
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse
from sqlmodel import Session, select
from typing import List, Optional
from datetime import date, datetime, timedelta
from ..database import get_session
from ..models import Package, PackageItem, Discount, SeasonalPricing, PackageStatus, DiscountType, SeasonType
from fastapi.templating import Jinja2Templates

templates = Jinja2Templates(directory="app/templates")

router = APIRouter()

# HTML Page Route
@router.get("/packages", response_class=HTMLResponse)
async def packages_page(request: Request, session: Session = Depends(get_session)):
    """Packages & Discounts management page"""
    packages = session.exec(select(Package)).all()
    discounts = session.exec(select(Discount)).all()
    seasonal_pricing = session.exec(select(SeasonalPricing)).all()
    
    return templates.TemplateResponse(
        "packages.html", 
        {
            "request": request,
            "packages": packages,
            "discounts": discounts,
            "seasonal_pricing": seasonal_pricing,
            "package_statuses": [status.value for status in PackageStatus],
            "discount_types": [dt.value for dt in DiscountType],
            "season_types": [st.value for st in SeasonType]
        }
    )

# API Routes
@router.get("/api/packages")
async def get_packages(session: Session = Depends(get_session)):
    """Get all packages with their items"""
    packages = session.exec(select(Package)).all()
    
    packages_data = []
    for package in packages:
        package_dict = package.dict()
        package_dict["package_items"] = [item.dict() for item in package.package_items]
        package_dict["discounts"] = [discount.dict() for discount in package.discounts]
        packages_data.append(package_dict)
    
    return packages_data

@router.post("/api/packages")
async def create_package(package_data: dict, session: Session = Depends(get_session)):
    """Create a new package"""
    try:
        # Extract package items and discounts from the data
        items_data = package_data.pop("items", [])
        discounts_data = package_data.pop("discounts", [])
        
        # Create package
        package = Package(**package_data)
        session.add(package)
        session.commit()
        session.refresh(package)
        
        # Add items
        for item_data in items_data:
            item = PackageItem(package_id=package.id, **item_data)
            session.add(item)
        
        # Add discounts
        for discount_data in discounts_data:
            discount = Discount(package_id=package.id, **discount_data)
            session.add(discount)
        
        session.commit()
        session.refresh(package)
        
        return {"success": True, "package_id": package.id, "message": "Package created successfully"}
        
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to create package: {str(e)}")

@router.get("/api/packages/{package_id}")
async def get_package(package_id: int, session: Session = Depends(get_session)):
    """Get a specific package with items and discounts"""
    package = session.get(Package, package_id)
    if not package:
        raise HTTPException(status_code=404, detail="Package not found")
    
    package_dict = package.dict()
    package_dict["package_items"] = [item.dict() for item in package.package_items]
    package_dict["discounts"] = [discount.dict() for discount in package.discounts]
    
    return package_dict

@router.put("/api/packages/{package_id}")
async def update_package(package_id: int, package_data: dict, session: Session = Depends(get_session)):
    """Update a package"""
    package = session.get(Package, package_id)
    if not package:
        raise HTTPException(status_code=404, detail="Package not found")
    
    try:
        # Extract items and discounts
        items_data = package_data.pop("items", [])
        discounts_data = package_data.pop("discounts", [])
        
        # Update package fields
        for key, value in package_data.items():
            if hasattr(package, key):
                setattr(package, key, value)
        
        package.updated_at = datetime.now()
        
        # Update items (delete old ones and create new ones)
        for item in package.package_items:
            session.delete(item)
        
        for item_data in items_data:
            item = PackageItem(package_id=package.id, **item_data)
            session.add(item)
        
        # Update discounts (delete old ones and create new ones)
        for discount in package.discounts:
            session.delete(discount)
            
        for discount_data in discounts_data:
            discount = Discount(package_id=package.id, **discount_data)
            session.add(discount)
        
        session.commit()
        session.refresh(package)
        
        return {"success": True, "message": "Package updated successfully"}
        
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to update package: {str(e)}")

@router.delete("/api/packages/{package_id}")
async def delete_package(package_id: int, session: Session = Depends(get_session)):
    """Delete a package"""
    package = session.get(Package, package_id)
    if not package:
        raise HTTPException(status_code=404, detail="Package not found")
    
    try:
        session.delete(package)
        session.commit()
        return {"success": True, "message": "Package deleted successfully"}
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to delete package: {str(e)}")

# Discount Management
@router.get("/api/discounts")
async def get_discounts(session: Session = Depends(get_session)):
    """Get all discounts"""
    discounts = session.exec(select(Discount)).all()
    return [discount.dict() for discount in discounts]

@router.post("/api/discounts")
async def create_discount(discount_data: dict, session: Session = Depends(get_session)):
    """Create a new discount"""
    try:
        discount = Discount(**discount_data)
        session.add(discount)
        session.commit()
        session.refresh(discount)
        
        return {"success": True, "discount_id": discount.id, "message": "Discount created successfully"}
        
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to create discount: {str(e)}")

@router.put("/api/discounts/{discount_id}")
async def update_discount(discount_id: int, discount_data: dict, session: Session = Depends(get_session)):
    """Update a discount"""
    discount = session.get(Discount, discount_id)
    if not discount:
        raise HTTPException(status_code=404, detail="Discount not found")
    
    try:
        for key, value in discount_data.items():
            if hasattr(discount, key):
                setattr(discount, key, value)
        
        session.commit()
        return {"success": True, "message": "Discount updated successfully"}
        
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to update discount: {str(e)}")

@router.delete("/api/discounts/{discount_id}")
async def delete_discount(discount_id: int, session: Session = Depends(get_session)):
    """Delete a discount"""
    discount = session.get(Discount, discount_id)
    if not discount:
        raise HTTPException(status_code=404, detail="Discount not found")
    
    try:
        session.delete(discount)
        session.commit()
        return {"success": True, "message": "Discount deleted successfully"}
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to delete discount: {str(e)}")

# Seasonal Pricing Management
@router.get("/api/seasonal-pricing")
async def get_seasonal_pricing(session: Session = Depends(get_session)):
    """Get all seasonal pricing rules"""
    pricing = session.exec(select(SeasonalPricing)).all()
    return [rule.dict() for rule in pricing]

@router.post("/api/seasonal-pricing")
async def create_seasonal_pricing(pricing_data: dict, session: Session = Depends(get_session)):
    """Create seasonal pricing rule"""
    try:
        pricing = SeasonalPricing(**pricing_data)
        session.add(pricing)
        session.commit()
        session.refresh(pricing)
        
        return {"success": True, "pricing_id": pricing.id, "message": "Seasonal pricing created successfully"}
        
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to create seasonal pricing: {str(e)}")

@router.put("/api/seasonal-pricing/{pricing_id}")
async def update_seasonal_pricing(pricing_id: int, pricing_data: dict, session: Session = Depends(get_session)):
    """Update seasonal pricing rule"""
    pricing = session.get(SeasonalPricing, pricing_id)
    if not pricing:
        raise HTTPException(status_code=404, detail="Seasonal pricing not found")
    
    try:
        for key, value in pricing_data.items():
            if hasattr(pricing, key):
                setattr(pricing, key, value)
        
        session.commit()
        return {"success": True, "message": "Seasonal pricing updated successfully"}
        
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to update seasonal pricing: {str(e)}")

@router.delete("/api/seasonal-pricing/{pricing_id}")
async def delete_seasonal_pricing(pricing_id: int, session: Session = Depends(get_session)):
    """Delete seasonal pricing rule"""
    pricing = session.get(SeasonalPricing, pricing_id)
    if not pricing:
        raise HTTPException(status_code=404, detail="Seasonal pricing not found")
    
    try:
        session.delete(pricing)
        session.commit()
        return {"success": True, "message": "Seasonal pricing deleted successfully"}
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Failed to delete seasonal pricing: {str(e)}")

# Pricing calculation utilities
@router.post("/api/calculate-package-price")
async def calculate_package_price(calculation_data: dict, session: Session = Depends(get_session)):
    """Calculate final price for a package with applicable discounts"""
    package_id = calculation_data.get("package_id")
    passengers = calculation_data.get("passengers", 1)
    travel_date = datetime.fromisoformat(calculation_data.get("travel_date")).date()
    
    package = session.get(Package, package_id)
    if not package:
        raise HTTPException(status_code=404, detail="Package not found")
    
    # Start with base price
    base_price = package.base_price * passengers
    
    # Apply seasonal pricing
    seasonal_adjustments = session.exec(
        select(SeasonalPricing).where(
            SeasonalPricing.is_active == True,
            SeasonalPricing.start_date <= travel_date,
            SeasonalPricing.end_date >= travel_date,
            SeasonalPricing.applies_to.in_(["all", "packages"])
        )
    ).all()
    
    seasonal_adjustment = 1.0
    for adjustment in seasonal_adjustments:
        seasonal_adjustment *= (1 + adjustment.price_adjustment)
    
    adjusted_price = base_price * seasonal_adjustment
    
    # Apply applicable discounts
    applicable_discounts = session.exec(
        select(Discount).where(
            Discount.is_active == True,
            Discount.valid_from <= travel_date,
            Discount.valid_to >= travel_date,
            Discount.applies_to.in_(["all", "packages"])
        )
    ).all()
    
    # Filter discounts by passenger count and amount
    valid_discounts = []
    for discount in applicable_discounts:
        if discount.min_passengers and passengers < discount.min_passengers:
            continue
        if discount.max_passengers and passengers > discount.max_passengers:
            continue
        if discount.min_total_amount and adjusted_price < discount.min_total_amount:
            continue
        valid_discounts.append(discount)
    
    # Apply best discount (highest absolute value)
    best_discount = None
    best_discount_amount = 0
    
    for discount in valid_discounts:
        if discount.discount_type == DiscountType.PERCENTAGE:
            discount_amount = adjusted_price * discount.value
        else:  # FIXED_AMOUNT
            discount_amount = discount.value
        
        if discount_amount > best_discount_amount:
            best_discount = discount
            best_discount_amount = discount_amount
    
    final_price = adjusted_price - best_discount_amount
    
    return {
        "package_name": package.name,
        "base_price": base_price,
        "passengers": passengers,
        "seasonal_adjustment": seasonal_adjustment,
        "adjusted_price": adjusted_price,
        "applied_discount": best_discount.name if best_discount else None,
        "discount_amount": best_discount_amount,
        "final_price": max(final_price, 0),  # Ensure price doesn't go negative
        "calculation_breakdown": {
            "base_price_per_person": package.base_price,
            "total_base_price": base_price,
            "seasonal_multiplier": seasonal_adjustment,
            "price_after_seasonal": adjusted_price,
            "discount_applied": best_discount_amount,
            "final_price": max(final_price, 0)
        }
    }