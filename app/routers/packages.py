# app/routers/packages.py
from typing import List, Optional
from fastapi import APIRouter, HTTPException, Depends, Request
from fastapi.responses import HTMLResponse
from sqlmodel import Session, select
from ..database import get_session
from ..models import (
    PackageDeal, PackageItem, GroupDiscountTier, SeasonPeriod, 
    SeasonalPriceAdjustment, Tour, CityStay, DaySegment, CostItem,
    Attraction, Meal, Accommodation, ServiceFee, PartnerBusiness,
    PartnerService, CompetitivePricing, DynamicPricingRule,
    PricingHistory, SmartPackageSuggestion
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


# ── Enhanced Competitive Pricing Engine ──────────────────────────────────────────────────────────

@router.get("/api/competitive-pricing")
async def get_competitive_pricing(session: Session = Depends(get_session)):
    """Get all competitive pricing data"""
    try:
        pricing_data = session.exec(select(CompetitivePricing)).all()
        return {"competitive_pricing": pricing_data}
    except Exception as e:
        logger.error(f"Error getting competitive pricing: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/api/competitive-pricing")
async def create_competitive_pricing(
    pricing_data: dict,
    session: Session = Depends(get_session)
):
    """Add competitive pricing data"""
    try:
        pricing = CompetitivePricing(
            service_type=pricing_data["service_type"],
            service_name=pricing_data["service_name"],
            competitor_name=pricing_data["competitor_name"],
            competitor_price=float(pricing_data["competitor_price"]),
            our_price=float(pricing_data["our_price"]),
            market_position=pricing_data["market_position"],
            last_updated=datetime.now(),
            notes=pricing_data.get("notes")
        )
        
        session.add(pricing)
        session.commit()
        session.refresh(pricing)
        
        return {"message": "Competitive pricing data added", "id": pricing.id}
        
    except Exception as e:
        logger.error(f"Error creating competitive pricing: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/api/pricing-recommendations")
async def get_pricing_recommendations(session: Session = Depends(get_session)):
    """Get AI-powered pricing recommendations based on competitive analysis"""
    try:
        pricing_data = session.exec(select(CompetitivePricing)).all()
        
        recommendations = []
        for item in pricing_data:
            price_difference = item.our_price - item.competitor_price
            price_difference_pct = (price_difference / item.competitor_price) * 100 if item.competitor_price > 0 else 0
            
            recommendation = {
                "service_name": item.service_name,
                "service_type": item.service_type,
                "our_price": item.our_price,
                "competitor_price": item.competitor_price,
                "price_difference": price_difference,
                "price_difference_pct": round(price_difference_pct, 2),
                "current_position": item.market_position,
                "recommendation": "",
                "action": ""
            }
            
            if price_difference_pct > 20:
                recommendation["recommendation"] = "Consider reducing price to stay competitive"
                recommendation["action"] = "reduce"
            elif price_difference_pct < -10:
                recommendation["recommendation"] = "Opportunity to increase margin"
                recommendation["action"] = "increase"
            else:
                recommendation["recommendation"] = "Price is competitive"
                recommendation["action"] = "maintain"
                
            recommendations.append(recommendation)
        
        return {"recommendations": recommendations}
        
    except Exception as e:
        logger.error(f"Error generating pricing recommendations: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── Partner Business Management ──────────────────────────────────────────────────────────

@router.get("/api/partners")
async def get_partners(session: Session = Depends(get_session)):
    """Get all partner businesses"""
    try:
        partners = session.exec(select(PartnerBusiness)).all()
        return {"partners": partners}
    except Exception as e:
        logger.error(f"Error getting partners: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/api/partners")
async def create_partner(
    partner_data: dict,
    session: Session = Depends(get_session)
):
    """Create a new partner business"""
    try:
        partner = PartnerBusiness(
            name=partner_data["name"],
            business_type=partner_data["business_type"],
            contact_email=partner_data.get("contact_email"),
            commission_rate=float(partner_data.get("commission_rate", 0)) / 100,
            description=partner_data.get("description"),
            active=partner_data.get("active", True)
        )
        
        session.add(partner)
        session.commit()
        session.refresh(partner)
        
        return {"message": "Partner created successfully", "id": partner.id}
        
    except Exception as e:
        logger.error(f"Error creating partner: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/api/partners/{partner_id}/services")
async def create_partner_service(
    partner_id: int,
    service_data: dict,
    session: Session = Depends(get_session)
):
    """Add a service for a partner"""
    try:
        service = PartnerService(
            partner_id=partner_id,
            service_name=service_data["service_name"],
            service_type=service_data["service_type"],
            net_cost=float(service_data["net_cost"]),
            our_commission=float(service_data.get("our_commission", 0)),
            partner_commission=float(service_data.get("partner_commission", 0)),
            active=service_data.get("active", True)
        )
        
        session.add(service)
        session.commit()
        session.refresh(service)
        
        return {"message": "Partner service created successfully", "id": service.id}
        
    except Exception as e:
        logger.error(f"Error creating partner service: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── Smart Package Suggestions ──────────────────────────────────────────────────────────

@router.get("/api/smart-suggestions")
async def get_smart_package_suggestions(session: Session = Depends(get_session)):
    """Get AI-generated package suggestions based on booking patterns"""
    try:
        # Analyze tour patterns to generate smart suggestions
        tours = session.exec(select(Tour)).all()
        
        # Simple pattern analysis - in real implementation, this would be more sophisticated
        suggestions = []
        
        # Popular city combinations
        city_combinations = {}
        for tour in tours:
            city_stays = session.exec(
                select(CityStay).where(CityStay.tour_id == tour.id).order_by(CityStay.seq_no)
            ).all()
            
            if len(city_stays) >= 2:
                city_pair = f"{city_stays[0].city_id}-{city_stays[1].city_id}"
                if city_pair not in city_combinations:
                    city_combinations[city_pair] = 0
                city_combinations[city_pair] += 1
        
        # Generate suggestions for popular combinations
        for combo, count in sorted(city_combinations.items(), key=lambda x: x[1], reverse=True):
            if count >= 2:  # At least 2 tours with this combination
                suggestions.append({
                    "package_name": f"Popular Route Package",
                    "description": f"Multi-city package with route {combo}",
                    "confidence_score": min(count / 10, 1.0),  # Scale confidence
                    "profit_potential": count * 50,  # Estimated additional profit
                    "recommended_discount": 10,  # 10% discount for package
                    "based_on_tours": count
                })
        
        return {"suggestions": suggestions[:5]}  # Return top 5 suggestions
        
    except Exception as e:
        logger.error(f"Error generating smart suggestions: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── Dynamic Pricing Rules ──────────────────────────────────────────────────────────

@router.get("/api/pricing-rules")
async def get_pricing_rules(session: Session = Depends(get_session)):
    """Get all dynamic pricing rules"""
    try:
        rules = session.exec(select(DynamicPricingRule)).all()
        return {"pricing_rules": rules}
    except Exception as e:
        logger.error(f"Error getting pricing rules: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/api/pricing-rules")
async def create_pricing_rule(
    rule_data: dict,
    session: Session = Depends(get_session)
):
    """Create a new dynamic pricing rule"""
    try:
        rule = DynamicPricingRule(
            rule_name=rule_data["rule_name"],
            service_type=rule_data["service_type"],
            condition_type=rule_data["condition_type"],
            trigger_value=float(rule_data["trigger_value"]),
            adjustment_type=rule_data["adjustment_type"],
            adjustment_value=float(rule_data["adjustment_value"]),
            max_adjustment=float(rule_data.get("max_adjustment", 0.30)),
            active=rule_data.get("active", True)
        )
        
        session.add(rule)
        session.commit()
        session.refresh(rule)
        
        return {"message": "Pricing rule created successfully", "id": rule.id}
        
    except Exception as e:
        logger.error(f"Error creating pricing rule: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── Advanced Package Calculator ──────────────────────────────────────────────────────────

@router.post("/api/calculate-advanced-package")
async def calculate_advanced_package(
    calculation_data: dict,
    session: Session = Depends(get_session)
):
    """Calculate package pricing with competitive analysis and dynamic adjustments"""
    try:
        tour_id = calculation_data["tour_id"]
        apply_competitive_pricing = calculation_data.get("apply_competitive_pricing", False)
        apply_dynamic_rules = calculation_data.get("apply_dynamic_rules", False)
        
        # Get tour data
        tour = session.exec(select(Tour).where(Tour.id == tour_id)).first()
        if not tour:
            raise HTTPException(status_code=404, detail="Tour not found")
        
        # Calculate base cost
        segments = session.exec(select(DaySegment).where(DaySegment.tour_id == tour_id)).all()
        base_cost = 0
        
        for segment in segments:
            cost_items = session.exec(select(CostItem).where(CostItem.segment_id == segment.id)).all()
            for item in cost_items:
                if item.basis == "per_person":
                    base_cost += item.net_cost * tour.pax_count
                else:
                    base_cost += item.net_cost
        
        # Apply margin
        base_price = base_cost * (1 + tour.margin_pct)
        
        final_price = base_price
        adjustments = []
        
        # Apply competitive pricing adjustments
        if apply_competitive_pricing:
            competitive_data = session.exec(select(CompetitivePricing)).all()
            for comp in competitive_data:
                if comp.service_type in ["tour_package", "all"]:
                    price_diff_pct = ((comp.our_price - comp.competitor_price) / comp.competitor_price) * 100
                    if price_diff_pct > 15:  # We're 15% more expensive
                        adjustment = final_price * -0.05  # 5% reduction
                        final_price += adjustment
                        adjustments.append({
                            "type": "competitive",
                            "reason": f"Competitive adjustment vs {comp.competitor_name}",
                            "amount": adjustment
                        })
        
        # Apply dynamic pricing rules
        if apply_dynamic_rules:
            rules = session.exec(select(DynamicPricingRule).where(DynamicPricingRule.active == True)).all()
            for rule in rules:
                if rule.service_type in ["tour", "all"]:
                    # Example: demand-based pricing
                    if rule.condition_type == "demand" and tour.pax_count >= rule.trigger_value:
                        if rule.adjustment_type == "percentage":
                            adjustment = final_price * (rule.adjustment_value / 100)
                        else:
                            adjustment = rule.adjustment_value
                        
                        # Apply max adjustment limit
                        max_adj = base_price * rule.max_adjustment
                        adjustment = min(adjustment, max_adj)
                        
                        final_price += adjustment
                        adjustments.append({
                            "type": "dynamic",
                            "reason": rule.rule_name,
                            "amount": adjustment
                        })
        
        # Calculate savings and profit
        total_adjustments = sum(adj["amount"] for adj in adjustments)
        savings_pct = (total_adjustments / base_price) * 100 if base_price > 0 else 0
        profit = final_price - base_cost
        profit_margin = (profit / final_price) * 100 if final_price > 0 else 0
        
        return {
            "tour_id": tour_id,
            "base_cost": round(base_cost, 2),
            "base_price": round(base_price, 2),
            "final_price": round(final_price, 2),
            "total_adjustments": round(total_adjustments, 2),
            "savings_percentage": round(savings_pct, 2),
            "profit": round(profit, 2),
            "profit_margin": round(profit_margin, 2),
            "adjustments": adjustments
        }
        
    except Exception as e:
        logger.error(f"Error calculating advanced package: {e}")
        raise HTTPException(status_code=500, detail=str(e))