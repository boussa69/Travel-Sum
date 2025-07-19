# app/routers/pricing_engine.py
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse
from sqlmodel import Session, select, or_, and_
from typing import List, Optional, Dict, Any
from datetime import date, datetime, timedelta
from ..database import get_session
from ..models import (
    Package, Tour, MarketData, CompetitorPrice, EnhancedPricingRule, 
    PricingOptimization, BookingVelocity, SeasonalDemandPattern, PricingHistory,
    Discount, SeasonalPricing
)
from fastapi.templating import Jinja2Templates
import json
import math

templates = Jinja2Templates(directory="app/templates")
router = APIRouter()

# HTML Page Route
@router.get("/pricing-engine", response_class=HTMLResponse)
async def pricing_engine_page(request: Request, session: Session = Depends(get_session)):
    """Enhanced Pricing Engine management page"""
    # Get current market data
    market_data = session.exec(select(MarketData)).all()
    competitor_prices = session.exec(select(CompetitorPrice).where(CompetitorPrice.is_active == True)).all()
    pricing_rules = session.exec(select(EnhancedPricingRule).where(EnhancedPricingRule.active == True)).all()
    optimizations = session.exec(select(PricingOptimization).where(PricingOptimization.implemented == False)).all()
    
    # Get recent pricing history (simplified for now)
    recent_history = []
    
    return templates.TemplateResponse(
        "pricing_engine.html",
        {
            "request": request,
            "market_data": market_data,
            "competitor_prices": competitor_prices,
            "pricing_rules": pricing_rules,
            "optimizations": optimizations,
            "recent_history": recent_history[:10]  # Last 10 entries
        }
    )

# API Routes
@router.get("/api/market-data")
async def get_market_data(session: Session = Depends(get_session)):
    """Get current market data and demand patterns"""
    market_data = session.exec(select(MarketData)).all()
    return [data.dict() for data in market_data]

@router.post("/api/market-data")
async def create_market_data(data: dict, session: Session = Depends(get_session)):
    """Create or update market data entry"""
    market_data = MarketData(**data)
    session.add(market_data)
    session.commit()
    session.refresh(market_data)
    return market_data.dict()

@router.get("/api/competitor-prices")
async def get_competitor_prices(session: Session = Depends(get_session)):
    """Get active competitor pricing data"""
    competitors = session.exec(select(CompetitorPrice).where(CompetitorPrice.is_active == True)).all()
    return [comp.dict() for comp in competitors]

@router.post("/api/competitor-prices")
async def create_competitor_price(data: dict, session: Session = Depends(get_session)):
    """Add competitor pricing data"""
    # Calculate price differences
    if "our_equivalent_price" in data and "competitor_price" in data:
        our_price = data["our_equivalent_price"]
        competitor_price = data["competitor_price"]
        data["price_difference"] = our_price - competitor_price
        data["price_difference_percentage"] = ((our_price - competitor_price) / competitor_price) * 100 if competitor_price > 0 else 0
    
    competitor = CompetitorPrice(**data)
    session.add(competitor)
    session.commit()
    session.refresh(competitor)
    return competitor.dict()

@router.get("/api/dynamic-pricing-rules")
async def get_pricing_rules(session: Session = Depends(get_session)):
    """Get active dynamic pricing rules"""
    rules = session.exec(select(EnhancedPricingRule).where(EnhancedPricingRule.active == True)).all()
    return [rule.dict() for rule in rules]

@router.post("/api/dynamic-pricing-rules")
async def create_pricing_rule(data: dict, session: Session = Depends(get_session)):
    """Create new dynamic pricing rule"""
    rule = EnhancedPricingRule(**data)
    session.add(rule)
    session.commit()
    session.refresh(rule)
    return rule.dict()

@router.post("/api/calculate-optimal-price")
async def calculate_optimal_price(data: dict, session: Session = Depends(get_session)):
    """Calculate optimal price using enhanced pricing engine"""
    service_type = data.get("service_type")  # package | tour
    service_id = data.get("service_id")
    travel_date = datetime.strptime(data.get("travel_date"), "%Y-%m-%d").date() if data.get("travel_date") else date.today()
    passengers = data.get("passengers", 2)
    
    # Get base service data
    base_price = 0
    service_name = ""
    
    if service_type == "package":
        package = session.get(Package, service_id)
        if not package:
            raise HTTPException(status_code=404, detail="Package not found")
        base_price = package.base_price * passengers
        service_name = package.name
    elif service_type == "tour":
        tour = session.get(Tour, service_id)
        if not tour:
            raise HTTPException(status_code=404, detail="Tour not found")
        base_price = tour.base_cost * passengers  # Assuming tours have base_cost
        service_name = tour.name
    
    # Enhanced pricing calculation
    pricing_result = await _calculate_enhanced_price(
        session, service_type, service_id, service_name, base_price, travel_date, passengers
    )
    
    # Record pricing history
    history = PricingHistory(
        service_type=service_type,
        service_id=service_id,
        service_name=service_name,
        original_price=base_price,
        adjusted_price=pricing_result["final_price"],
        adjustment_reason=pricing_result["primary_adjustment_reason"],
        adjustment_percentage=pricing_result["total_adjustment_percentage"],
        market_data=json.dumps(pricing_result.get("market_analysis", {})),
        competitor_data=json.dumps(pricing_result.get("competitor_analysis", {})),
        profit_margin=pricing_result["profit_margin"]
    )
    session.add(history)
    session.commit()
    
    return pricing_result

async def _calculate_enhanced_price(session: Session, service_type: str, service_id: int, 
                                  service_name: str, base_price: float, travel_date: date, 
                                  passengers: int) -> Dict[str, Any]:
    """Core enhanced pricing calculation logic"""
    
    # Initialize calculation result
    result = {
        "service_name": service_name,
        "base_price": base_price,
        "passengers": passengers,
        "travel_date": travel_date.isoformat(),
        "adjustments": [],
        "final_price": base_price,
        "total_adjustment_percentage": 0.0,
        "profit_margin": 0.25,  # Default 25% margin
        "primary_adjustment_reason": "no_adjustment",
        "market_analysis": {},
        "competitor_analysis": {},
        "confidence_score": 1.0
    }
    
    adjusted_price = base_price
    
    # 1. Seasonal Demand Analysis
    month = travel_date.month
    seasonal_pattern = session.exec(
        select(SeasonalDemandPattern)
        .where(and_(
            SeasonalDemandPattern.service_category == service_type,
            SeasonalDemandPattern.season_month == month
        ))
    ).first()
    
    if seasonal_pattern:
        seasonal_adjustment = seasonal_pattern.optimal_margin_adjustment
        seasonal_price = adjusted_price * (1 + seasonal_adjustment)
        result["adjustments"].append({
            "type": "seasonal_demand",
            "description": f"Month {month} demand pattern",
            "adjustment_percentage": seasonal_adjustment * 100,
            "price_before": adjusted_price,
            "price_after": seasonal_price,
            "reason": f"Historical demand: {seasonal_pattern.historical_demand:.1%}"
        })
        adjusted_price = seasonal_price
        result["market_analysis"]["seasonal_demand"] = seasonal_pattern.historical_demand
    
    # 2. Market Demand Analysis
    market_data = session.exec(
        select(MarketData)
        .where(MarketData.service_category == service_type)
        .order_by(MarketData.last_updated.desc())
    ).first()
    
    if market_data:
        demand_adjustment = 0
        if market_data.demand_level == "high":
            demand_adjustment = 0.15  # 15% increase for high demand
        elif market_data.demand_level == "peak":
            demand_adjustment = 0.25  # 25% increase for peak demand
        elif market_data.demand_level == "low":
            demand_adjustment = -0.10  # 10% decrease for low demand
        
        if demand_adjustment != 0:
            demand_price = adjusted_price * (1 + demand_adjustment)
            result["adjustments"].append({
                "type": "market_demand",
                "description": f"Market demand level: {market_data.demand_level}",
                "adjustment_percentage": demand_adjustment * 100,
                "price_before": adjusted_price,
                "price_after": demand_price,
                "reason": f"Demand score: {market_data.demand_score:.1f}"
            })
            adjusted_price = demand_price
            result["market_analysis"]["demand_level"] = market_data.demand_level
            result["market_analysis"]["demand_score"] = market_data.demand_score
    
    # 3. Competitor Price Analysis
    competitors = session.exec(
        select(CompetitorPrice)
        .where(and_(
            CompetitorPrice.service_category == service_type,
            CompetitorPrice.is_active == True
        ))
    ).all()
    
    if competitors:
        avg_competitor_price = sum(c.competitor_price * c.service_quality_score for c in competitors) / len(competitors)
        price_position = (adjusted_price / avg_competitor_price) if avg_competitor_price > 0 else 1.0
        
        competitor_adjustment = 0
        if price_position > 1.2:  # We're 20% more expensive
            competitor_adjustment = -0.08  # Reduce price by 8%
            adjustment_reason = "Competitor undercut protection"
        elif price_position < 0.9:  # We're significantly cheaper
            competitor_adjustment = 0.05  # Increase price by 5%
            adjustment_reason = "Market positioning optimization"
        
        if competitor_adjustment != 0:
            competitor_price = adjusted_price * (1 + competitor_adjustment)
            result["adjustments"].append({
                "type": "competitor_analysis",
                "description": adjustment_reason,
                "adjustment_percentage": competitor_adjustment * 100,
                "price_before": adjusted_price,
                "price_after": competitor_price,
                "reason": f"Price position: {price_position:.1%} of market average"
            })
            adjusted_price = competitor_price
        
        result["competitor_analysis"]["average_competitor_price"] = avg_competitor_price
        result["competitor_analysis"]["price_position"] = price_position
        result["competitor_analysis"]["competitors_analyzed"] = len(competitors)
    
    # 4. Dynamic Pricing Rules Application
    pricing_rules = session.exec(
        select(EnhancedPricingRule)
        .where(and_(
            EnhancedPricingRule.active == True,
            or_(
                EnhancedPricingRule.service_type == "all",
                EnhancedPricingRule.service_type == service_type
            )
        ))
        .order_by(EnhancedPricingRule.priority.desc())
    ).all()
    
    for rule in pricing_rules:
        if _evaluate_pricing_rule_condition(rule, session, service_id, travel_date, passengers):
            rule_adjustment = rule.adjustment_value / 100 if rule.adjustment_type == "percentage" else rule.adjustment_value
            
            # Apply max adjustment limit
            if abs(rule_adjustment) > rule.max_adjustment:
                rule_adjustment = rule.max_adjustment if rule_adjustment > 0 else -rule.max_adjustment
            
            rule_price = adjusted_price * (1 + rule_adjustment) if rule.adjustment_type == "percentage" else adjusted_price + rule_adjustment
            
            # Ensure minimum margin is maintained
            cost_estimate = base_price * 0.75  # Assume 75% of base price is cost
            min_price = cost_estimate * (1 + rule.min_margin)
            
            if rule_price >= min_price:
                result["adjustments"].append({
                    "type": "dynamic_rule",
                    "description": rule.rule_name,
                    "adjustment_percentage": rule_adjustment * 100 if rule.adjustment_type == "percentage" else (rule_adjustment / adjusted_price) * 100,
                    "price_before": adjusted_price,
                    "price_after": rule_price,
                    "reason": f"Rule condition: {rule.condition_type} {rule.trigger_condition} {rule.trigger_value}"
                })
                adjusted_price = rule_price
                result["primary_adjustment_reason"] = rule.rule_name
            
    # 5. Apply existing discounts and seasonal pricing (legacy compatibility)
    discounts = session.exec(
        select(Discount)
        .where(and_(
            Discount.is_active == True,
            Discount.valid_from <= travel_date,
            Discount.valid_to >= travel_date,
            or_(
                Discount.min_passengers.is_(None),
                Discount.min_passengers <= passengers
            ),
            or_(
                Discount.max_passengers.is_(None),
                Discount.max_passengers >= passengers
            )
        ))
    ).all()
    
    best_discount = None
    max_discount_value = 0
    
    for discount in discounts:
        if discount.applies_to == "all" or discount.applies_to == service_type:
            discount_value = discount.value if discount.discount_type == "fixed" else adjusted_price * discount.value
            if discount_value > max_discount_value:
                max_discount_value = discount_value
                best_discount = discount
    
    if best_discount:
        discount_amount = best_discount.value if best_discount.discount_type == "fixed" else adjusted_price * best_discount.value
        discounted_price = adjusted_price - discount_amount
        result["adjustments"].append({
            "type": "promotional_discount",
            "description": f"Applied discount: {best_discount.name}",
            "adjustment_percentage": -(discount_amount / adjusted_price) * 100,
            "price_before": adjusted_price,
            "price_after": discounted_price,
            "reason": f"Discount value: {best_discount.value}"
        })
        adjusted_price = discounted_price
    
    # Calculate final metrics
    result["final_price"] = round(adjusted_price, 2)
    result["total_adjustment_percentage"] = round(((adjusted_price - base_price) / base_price) * 100, 2)
    
    # Calculate profit margin estimate
    estimated_cost = base_price * 0.75  # Rough cost estimate
    result["profit_margin"] = max(0, (adjusted_price - estimated_cost) / adjusted_price)
    
    # Set confidence score based on available data
    confidence_factors = [
        1.0 if seasonal_pattern else 0.7,
        1.0 if market_data else 0.8,
        1.0 if competitors else 0.6,
        1.0 if pricing_rules else 0.9
    ]
    result["confidence_score"] = round(sum(confidence_factors) / len(confidence_factors), 2)
    
    return result

def _evaluate_pricing_rule_condition(rule: EnhancedPricingRule, session: Session, 
                                   service_id: int, travel_date: date, passengers: int) -> bool:
    """Evaluate if a pricing rule condition is met"""
    
    if rule.condition_type == "demand":
        # Check booking velocity or demand score
        booking_velocity = session.exec(
            select(BookingVelocity)
            .where(and_(
                BookingVelocity.service_id == service_id,
                BookingVelocity.recorded_date >= date.today() - timedelta(days=7)
            ))
        ).first()
        
        if booking_velocity:
            value = booking_velocity.velocity_score
        else:
            return False
            
    elif rule.condition_type == "season":
        # Use month as season indicator
        value = travel_date.month
        
    elif rule.condition_type == "capacity":
        # Use passenger count
        value = passengers
        
    elif rule.condition_type == "booking_velocity":
        # Check recent booking trends
        booking_velocity = session.exec(
            select(BookingVelocity)
            .where(and_(
                BookingVelocity.service_id == service_id,
                BookingVelocity.recorded_date >= date.today() - timedelta(days=7)
            ))
        ).first()
        
        if booking_velocity:
            value = booking_velocity.conversion_rate
        else:
            return False
    else:
        return False
    
    # Evaluate condition
    if rule.trigger_condition == "greater_than":
        return value > rule.trigger_value
    elif rule.trigger_condition == "less_than":
        return value < rule.trigger_value
    elif rule.trigger_condition == "between":
        return rule.trigger_value <= value <= (rule.trigger_value_max or rule.trigger_value)
    elif rule.trigger_condition == "equals":
        return abs(value - rule.trigger_value) < 0.01
    
    return False

@router.get("/api/pricing-optimizations")
async def get_pricing_optimizations(session: Session = Depends(get_session)):
    """Get current pricing optimization suggestions"""
    optimizations = session.exec(
        select(PricingOptimization)
        .where(PricingOptimization.implemented == False)
        .order_by(PricingOptimization.confidence_score.desc())
    ).all()
    return [opt.dict() for opt in optimizations]

@router.post("/api/apply-pricing-optimization")
async def apply_pricing_optimization(data: dict, session: Session = Depends(get_session)):
    """Apply a pricing optimization suggestion"""
    optimization_id = data.get("optimization_id")
    optimization = session.get(PricingOptimization, optimization_id)
    
    if not optimization:
        raise HTTPException(status_code=404, detail="Optimization not found")
    
    # Mark as implemented
    optimization.implemented = True
    optimization.implementation_date = datetime.now()
    
    # Update the actual service price (this would need service-specific logic)
    # For now, we'll just record the implementation
    
    session.add(optimization)
    session.commit()
    
    return {"message": "Pricing optimization applied successfully", "optimization": optimization.dict()}

@router.get("/api/pricing-analytics")
async def get_pricing_analytics(session: Session = Depends(get_session)):
    """Get pricing analytics and performance metrics"""
    
    # Recent pricing history analysis
    recent_history = session.exec(
        select(PricingHistory)
        .where(PricingHistory.created_at >= datetime.now() - timedelta(days=30))
    ).all()
    
    analytics = {
        "total_price_adjustments": len(recent_history),
        "average_adjustment_percentage": sum(h.adjustment_percentage for h in recent_history) / len(recent_history) if recent_history else 0,
        "adjustment_breakdown": {},
        "revenue_impact": 0,
        "competitor_analysis": {}
    }
    
    # Breakdown by adjustment reason
    for history in recent_history:
        reason = history.adjustment_reason
        if reason not in analytics["adjustment_breakdown"]:
            analytics["adjustment_breakdown"][reason] = {"count": 0, "avg_adjustment": 0}
        analytics["adjustment_breakdown"][reason]["count"] += 1
        analytics["adjustment_breakdown"][reason]["avg_adjustment"] = (
            (analytics["adjustment_breakdown"][reason]["avg_adjustment"] * (analytics["adjustment_breakdown"][reason]["count"] - 1) + 
             history.adjustment_percentage) / analytics["adjustment_breakdown"][reason]["count"]
        )
    
    return analytics