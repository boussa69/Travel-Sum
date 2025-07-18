# app/routers/analytics.py
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, Request
from fastapi.responses import HTMLResponse
from sqlmodel import Session, select, func, and_, or_
from ..database import get_session
from ..models import (
    Tour, CityStay, DaySegment, CostItem, Resource, ResourceBooking,
    PackageDeal, GroupDiscountTier, SeasonPeriod, City, VehicleType,
    Attraction, Meal, Accommodation, AppUser
)
from datetime import datetime, date, timedelta
import logging
from collections import defaultdict

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/analytics", tags=["analytics"])

# ── Main Analytics Dashboard ──────────────────────────────────────────────────────────

@router.get("/", response_class=HTMLResponse)
async def analytics_dashboard(request: Request, session: Session = Depends(get_session)):
    """Main analytics dashboard with overview metrics"""
    
    # Get basic metrics
    total_tours = session.exec(select(func.count(Tour.id))).first()
    total_resources = session.exec(select(func.count(Resource.id))).first()
    total_bookings = session.exec(select(func.count(ResourceBooking.id))).first()
    active_packages = session.exec(select(func.count(PackageDeal.id)).where(PackageDeal.active == True)).first()
    
    # Get recent activity
    recent_tours = session.exec(
        select(Tour).order_by(Tour.id.desc()).limit(5)
    ).all()
    
    # Get top cities by tour count
    city_stats = session.exec(
        select(City.name_en, func.count(CityStay.id))
        .join(CityStay)
        .group_by(City.name_en)
        .order_by(func.count(CityStay.id).desc())
        .limit(10)
    ).all()
    
    # Get resource utilization
    resource_utilization = session.exec(
        select(Resource.type, func.count(ResourceBooking.id))
        .outerjoin(ResourceBooking)
        .group_by(Resource.type)
    ).all()
    
    from ..main import templates
    return templates.TemplateResponse(
        "analytics.html",
        {
            "request": request,
            "total_tours": total_tours or 0,
            "total_resources": total_resources or 0,
            "total_bookings": total_bookings or 0,
            "active_packages": active_packages or 0,
            "recent_tours": recent_tours,
            "city_stats": city_stats,
            "resource_utilization": resource_utilization,
            "today": date.today()
        }
    )

# ── Financial Analytics ───────────────────────────────────────────────────────────────

@router.get("/api/financial-metrics")
async def get_financial_metrics(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    session: Session = Depends(get_session)
):
    """Get financial analytics data"""
    try:
        # Parse dates
        if start_date:
            start_dt = datetime.strptime(start_date, "%Y-%m-%d").date()
        else:
            start_dt = date.today() - timedelta(days=30)
            
        if end_date:
            end_dt = datetime.strptime(end_date, "%Y-%m-%d").date()
        else:
            end_dt = date.today()
        
        # Calculate total revenue from tours
        tours_query = select(Tour).where(Tour.id.isnot(None))
        tours = session.exec(tours_query).all()
        
        total_revenue = 0
        total_cost = 0
        tour_count = 0
        
        for tour in tours:
            tour_cost = 0
            # Calculate cost from segments
            for stay in tour.city_stays:
                for segment in stay.day_segments:
                    for cost_item in segment.cost_items:
                        if cost_item.basis == "per_group":
                            tour_cost += cost_item.net_cost
                        else:
                            tour_cost += cost_item.net_cost * tour.pax_count
            
            # Apply margin
            tour_revenue = tour_cost * (1 + tour.margin_pct)
            total_revenue += tour_revenue
            total_cost += tour_cost
            tour_count += 1
        
        # Calculate profit
        total_profit = total_revenue - total_cost
        profit_margin = (total_profit / total_revenue * 100) if total_revenue > 0 else 0
        
        # Average metrics
        avg_tour_value = total_revenue / tour_count if tour_count > 0 else 0
        avg_pax_per_tour = sum(tour.pax_count for tour in tours) / tour_count if tour_count > 0 else 0
        
        # Revenue by passenger count (group analysis)
        revenue_by_pax = defaultdict(float)
        for tour in tours:
            tour_cost = 0
            for stay in tour.city_stays:
                for segment in stay.day_segments:
                    for cost_item in segment.cost_items:
                        if cost_item.basis == "per_group":
                            tour_cost += cost_item.net_cost
                        else:
                            tour_cost += cost_item.net_cost * tour.pax_count
            tour_revenue = tour_cost * (1 + tour.margin_pct)
            
            # Group by passenger count ranges
            if tour.pax_count <= 2:
                revenue_by_pax["1-2 pax"] += tour_revenue
            elif tour.pax_count <= 7:
                revenue_by_pax["3-7 pax"] += tour_revenue
            elif tour.pax_count <= 12:
                revenue_by_pax["8-12 pax"] += tour_revenue
            else:
                revenue_by_pax["13+ pax"] += tour_revenue
        
        return {
            "total_revenue": round(total_revenue, 2),
            "total_cost": round(total_cost, 2),
            "total_profit": round(total_profit, 2),
            "profit_margin": round(profit_margin, 2),
            "tour_count": tour_count,
            "avg_tour_value": round(avg_tour_value, 2),
            "avg_pax_per_tour": round(avg_pax_per_tour, 1),
            "revenue_by_pax": dict(revenue_by_pax),
            "period": {
                "start_date": start_dt.isoformat(),
                "end_date": end_dt.isoformat()
            }
        }
        
    except Exception as e:
        logger.error(f"Error getting financial metrics: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get financial metrics: {str(e)}")

# ── Tour Performance Analytics ────────────────────────────────────────────────────────

@router.get("/api/tour-performance")
async def get_tour_performance(session: Session = Depends(get_session)):
    """Get tour performance analytics"""
    try:
        tours = session.exec(select(Tour)).all()
        
        # Calculate performance metrics for each tour
        tour_performance = []
        for tour in tours:
            # Calculate total cost and revenue
            total_cost = 0
            for stay in tour.city_stays:
                for segment in stay.day_segments:
                    for cost_item in segment.cost_items:
                        if cost_item.basis == "per_group":
                            total_cost += cost_item.net_cost
                        else:
                            total_cost += cost_item.net_cost * tour.pax_count
            
            total_revenue = total_cost * (1 + tour.margin_pct)
            profit = total_revenue - total_cost
            
            # Calculate duration (total days)
            total_days = sum(stay.days for stay in tour.city_stays)
            
            # Calculate cities visited
            cities_visited = len(tour.city_stays)
            
            # Calculate segments count
            segments_count = sum(len(stay.day_segments) for stay in tour.city_stays)
            
            tour_performance.append({
                "tour_id": tour.id,
                "title": tour.title,
                "pax_count": tour.pax_count,
                "total_cost": round(total_cost, 2),
                "total_revenue": round(total_revenue, 2),
                "profit": round(profit, 2),
                "margin_pct": round(tour.margin_pct * 100, 1),
                "total_days": total_days,
                "cities_visited": cities_visited,
                "segments_count": segments_count,
                "revenue_per_pax": round(total_revenue / tour.pax_count, 2) if tour.pax_count > 0 else 0,
                "profit_per_day": round(profit / total_days, 2) if total_days > 0 else 0
            })
        
        # Sort by profit descending
        tour_performance.sort(key=lambda x: x["profit"], reverse=True)
        
        return {
            "tour_performance": tour_performance,
            "summary": {
                "total_tours": len(tours),
                "avg_profit": round(sum(t["profit"] for t in tour_performance) / len(tour_performance), 2) if tour_performance else 0,
                "avg_margin": round(sum(t["margin_pct"] for t in tour_performance) / len(tour_performance), 1) if tour_performance else 0,
                "top_performer": tour_performance[0] if tour_performance else None
            }
        }
        
    except Exception as e:
        logger.error(f"Error getting tour performance: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get tour performance: {str(e)}")

# ── Resource Analytics ────────────────────────────────────────────────────────────────

@router.get("/api/resource-analytics")
async def get_resource_analytics(session: Session = Depends(get_session)):
    """Get resource utilization and performance analytics"""
    try:
        # Get all resources with booking counts
        resources = session.exec(select(Resource)).all()
        
        resource_analytics = []
        for resource in resources:
            # Count bookings for this resource
            booking_count = session.exec(
                select(func.count(ResourceBooking.id))
                .where(ResourceBooking.resource_id == resource.id)
            ).first() or 0
            
            # Get recent bookings
            recent_bookings = session.exec(
                select(ResourceBooking)
                .where(ResourceBooking.resource_id == resource.id)
                .order_by(ResourceBooking.start_datetime.desc())
                .limit(5)
            ).all()
            
            # Calculate utilization rate (simplified)
            # This is a basic calculation - in production you'd want more sophisticated logic
            days_since_creation = 30  # Assume 30 days for calculation
            max_possible_bookings = days_since_creation  # Assume 1 booking per day max
            utilization_rate = (booking_count / max_possible_bookings * 100) if max_possible_bookings > 0 else 0
            
            resource_analytics.append({
                "resource_id": resource.id,
                "name": resource.name,
                "type": resource.type,
                "status": resource.status,
                "booking_count": booking_count,
                "utilization_rate": round(min(utilization_rate, 100), 1),
                "recent_bookings": [
                    {
                        "start_datetime": booking.start_datetime.isoformat(),
                        "end_datetime": booking.end_datetime.isoformat(),
                        "notes": booking.notes
                    }
                    for booking in recent_bookings
                ]
            })
        
        # Group by resource type
        by_type = defaultdict(list)
        for resource in resource_analytics:
            by_type[resource["type"]].append(resource)
        
        # Calculate type-level statistics
        type_stats = {}
        for resource_type, resources_list in by_type.items():
            type_stats[resource_type] = {
                "count": len(resources_list),
                "avg_utilization": round(sum(r["utilization_rate"] for r in resources_list) / len(resources_list), 1) if resources_list else 0,
                "total_bookings": sum(r["booking_count"] for r in resources_list),
                "available_count": len([r for r in resources_list if r["status"] == "available"])
            }
        
        return {
            "resource_analytics": resource_analytics,
            "type_stats": type_stats,
            "summary": {
                "total_resources": len(resources),
                "total_bookings": sum(r["booking_count"] for r in resource_analytics),
                "avg_utilization": round(sum(r["utilization_rate"] for r in resource_analytics) / len(resource_analytics), 1) if resource_analytics else 0,
                "available_resources": len([r for r in resource_analytics if r["status"] == "available"])
            }
        }
        
    except Exception as e:
        logger.error(f"Error getting resource analytics: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get resource analytics: {str(e)}")

# ── Pricing Analytics ─────────────────────────────────────────────────────────────────

@router.get("/api/pricing-analytics")
async def get_pricing_analytics(session: Session = Depends(get_session)):
    """Get pricing trends and discount effectiveness analytics"""
    try:
        # Get package deals effectiveness
        package_deals = session.exec(select(PackageDeal)).all()
        package_analytics = []
        
        for package in package_deals:
            # Count how many tours could benefit from this package
            # This is a simplified calculation - in production you'd track actual usage
            estimated_usage = 0  # Would be calculated based on actual tour bookings
            
            package_analytics.append({
                "package_id": package.id,
                "name": package.name,
                "discount_percentage": package.discount_percentage * 100,
                "min_items": package.min_items,
                "active": package.active,
                "estimated_usage": estimated_usage,
                "potential_savings": 0  # Would be calculated based on actual bookings
            })
        
        # Get group discount analytics
        group_discounts = session.exec(select(GroupDiscountTier)).all()
        discount_analytics = []
        
        for discount in group_discounts:
            # Count tours that would qualify for this discount
            qualifying_tours = session.exec(
                select(func.count(Tour.id))
                .where(
                    and_(
                        Tour.pax_count >= discount.min_pax,
                        Tour.pax_count <= discount.max_pax if discount.max_pax else True
                    )
                )
            ).first() or 0
            
            discount_analytics.append({
                "discount_id": discount.id,
                "name": discount.discount_name,
                "min_pax": discount.min_pax,
                "max_pax": discount.max_pax,
                "discount_percentage": discount.discount_percentage * 100,
                "applies_to": discount.applies_to,
                "qualifying_tours": qualifying_tours
            })
        
        # Calculate pricing trends
        tours = session.exec(select(Tour)).all()
        pricing_trends = {
            "margin_distribution": {},
            "price_by_pax_count": {},
            "avg_margin_by_pax_range": {}
        }
        
        # Group tours by margin ranges
        margin_ranges = {"0-10%": 0, "10-20%": 0, "20-30%": 0, "30%+": 0}
        pax_pricing = defaultdict(list)
        
        for tour in tours:
            margin_pct = tour.margin_pct * 100
            
            if margin_pct < 10:
                margin_ranges["0-10%"] += 1
            elif margin_pct < 20:
                margin_ranges["10-20%"] += 1
            elif margin_pct < 30:
                margin_ranges["20-30%"] += 1
            else:
                margin_ranges["30%+"] += 1
            
            # Calculate tour revenue for pricing analysis
            total_cost = 0
            for stay in tour.city_stays:
                for segment in stay.day_segments:
                    for cost_item in segment.cost_items:
                        if cost_item.basis == "per_group":
                            total_cost += cost_item.net_cost
                        else:
                            total_cost += cost_item.net_cost * tour.pax_count
            
            total_revenue = total_cost * (1 + tour.margin_pct)
            price_per_pax = total_revenue / tour.pax_count if tour.pax_count > 0 else 0
            
            pax_pricing[tour.pax_count].append({
                "price_per_pax": price_per_pax,
                "margin_pct": margin_pct
            })
        
        pricing_trends["margin_distribution"] = margin_ranges
        
        # Calculate average pricing by passenger count
        for pax_count, data in pax_pricing.items():
            avg_price = sum(d["price_per_pax"] for d in data) / len(data) if data else 0
            avg_margin = sum(d["margin_pct"] for d in data) / len(data) if data else 0
            
            pricing_trends["price_by_pax_count"][str(pax_count)] = {
                "avg_price_per_pax": round(avg_price, 2),
                "avg_margin_pct": round(avg_margin, 1),
                "tour_count": len(data)
            }
        
        return {
            "package_analytics": package_analytics,
            "discount_analytics": discount_analytics,
            "pricing_trends": pricing_trends,
            "summary": {
                "total_packages": len(package_deals),
                "active_packages": len([p for p in package_deals if p.active]),
                "total_discount_tiers": len(group_discounts),
                "avg_margin": round(sum(tour.margin_pct for tour in tours) / len(tours) * 100, 1) if tours else 0
            }
        }
        
    except Exception as e:
        logger.error(f"Error getting pricing analytics: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get pricing analytics: {str(e)}")

# ── Custom Reports ────────────────────────────────────────────────────────────────────

@router.post("/api/custom-report")
async def generate_custom_report(
    report_config: dict,
    session: Session = Depends(get_session)
):
    """Generate custom analytics report based on user configuration"""
    try:
        report_type = report_config.get("report_type", "summary")
        date_range = report_config.get("date_range", "last_30_days")
        filters = report_config.get("filters", {})
        
        # Calculate date range
        end_date = date.today()
        if date_range == "last_7_days":
            start_date = end_date - timedelta(days=7)
        elif date_range == "last_30_days":
            start_date = end_date - timedelta(days=30)
        elif date_range == "last_90_days":
            start_date = end_date - timedelta(days=90)
        elif date_range == "last_year":
            start_date = end_date - timedelta(days=365)
        else:
            start_date = end_date - timedelta(days=30)
        
        # Build base query
        tours_query = select(Tour)
        
        # Apply filters
        if filters.get("min_pax"):
            tours_query = tours_query.where(Tour.pax_count >= int(filters["min_pax"]))
        if filters.get("max_pax"):
            tours_query = tours_query.where(Tour.pax_count <= int(filters["max_pax"]))
        if filters.get("min_margin"):
            tours_query = tours_query.where(Tour.margin_pct >= float(filters["min_margin"]) / 100)
        
        tours = session.exec(tours_query).all()
        
        # Generate report data based on type
        if report_type == "financial":
            report_data = await generate_financial_report(tours, start_date, end_date)
        elif report_type == "operational":
            report_data = await generate_operational_report(tours, session)
        elif report_type == "customer":
            report_data = await generate_customer_report(tours)
        else:
            report_data = await generate_summary_report(tours, session)
        
        return {
            "report_type": report_type,
            "date_range": {
                "start_date": start_date.isoformat(),
                "end_date": end_date.isoformat()
            },
            "filters": filters,
            "data": report_data,
            "generated_at": datetime.now().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error generating custom report: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate report: {str(e)}")

# ── Report Generation Helpers ─────────────────────────────────────────────────────────

async def generate_financial_report(tours: List[Tour], start_date: date, end_date: date) -> dict:
    """Generate financial performance report"""
    total_revenue = 0
    total_cost = 0
    tour_revenues = []
    
    for tour in tours:
        tour_cost = 0
        for stay in tour.city_stays:
            for segment in stay.day_segments:
                for cost_item in segment.cost_items:
                    if cost_item.basis == "per_group":
                        tour_cost += cost_item.net_cost
                    else:
                        tour_cost += cost_item.net_cost * tour.pax_count
        
        tour_revenue = tour_cost * (1 + tour.margin_pct)
        total_revenue += tour_revenue
        total_cost += tour_cost
        tour_revenues.append(tour_revenue)
    
    return {
        "total_revenue": round(total_revenue, 2),
        "total_cost": round(total_cost, 2),
        "total_profit": round(total_revenue - total_cost, 2),
        "average_tour_revenue": round(sum(tour_revenues) / len(tour_revenues), 2) if tour_revenues else 0,
        "profit_margin": round((total_revenue - total_cost) / total_revenue * 100, 2) if total_revenue > 0 else 0,
        "tour_count": len(tours)
    }

async def generate_operational_report(tours: List[Tour], session: Session) -> dict:
    """Generate operational efficiency report"""
    # Resource utilization
    total_resources = session.exec(select(func.count(Resource.id))).first() or 0
    total_bookings = session.exec(select(func.count(ResourceBooking.id))).first() or 0
    
    # Tour metrics
    total_segments = 0
    total_cities = 0
    total_days = 0
    
    for tour in tours:
        total_cities += len(tour.city_stays)
        total_days += sum(stay.days for stay in tour.city_stays)
        total_segments += sum(len(stay.day_segments) for stay in tour.city_stays)
    
    return {
        "resource_utilization": round(total_bookings / total_resources * 100, 1) if total_resources > 0 else 0,
        "avg_cities_per_tour": round(total_cities / len(tours), 1) if tours else 0,
        "avg_days_per_tour": round(total_days / len(tours), 1) if tours else 0,
        "avg_segments_per_tour": round(total_segments / len(tours), 1) if tours else 0,
        "total_resources": total_resources,
        "total_bookings": total_bookings
    }

async def generate_customer_report(tours: List[Tour]) -> dict:
    """Generate customer analytics report"""
    pax_distribution = defaultdict(int)
    group_sizes = []
    
    for tour in tours:
        group_sizes.append(tour.pax_count)
        
        if tour.pax_count <= 2:
            pax_distribution["Individual/Couple"] += 1
        elif tour.pax_count <= 7:
            pax_distribution["Small Group"] += 1
        elif tour.pax_count <= 12:
            pax_distribution["Medium Group"] += 1
        else:
            pax_distribution["Large Group"] += 1
    
    return {
        "total_customers": sum(tour.pax_count for tour in tours),
        "avg_group_size": round(sum(group_sizes) / len(group_sizes), 1) if group_sizes else 0,
        "group_distribution": dict(pax_distribution),
        "largest_group": max(group_sizes) if group_sizes else 0,
        "smallest_group": min(group_sizes) if group_sizes else 0
    }

async def generate_summary_report(tours: List[Tour], session: Session) -> dict:
    """Generate summary report with key metrics"""
    financial_data = await generate_financial_report(tours, date.today() - timedelta(days=30), date.today())
    operational_data = await generate_operational_report(tours, session)
    customer_data = await generate_customer_report(tours)
    
    return {
        "financial": financial_data,
        "operational": operational_data,
        "customer": customer_data,
        "summary": {
            "total_tours": len(tours),
            "total_revenue": financial_data["total_revenue"],
            "avg_group_size": customer_data["avg_group_size"],
            "resource_utilization": operational_data["resource_utilization"]
        }
    }