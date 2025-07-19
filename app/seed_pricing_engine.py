# app/seed_pricing_engine.py
from sqlmodel import Session
from datetime import datetime, date
from .database import engine
from .models import (
    MarketData, CompetitorPrice, EnhancedPricingRule, PricingOptimization, 
    BookingVelocity, SeasonalDemandPattern
)

def seed_pricing_engine_data():
    """Seed sample data for the Enhanced Pricing Engine"""
    with Session(engine) as session:
        # Check if data already exists
        existing_market_data = session.query(MarketData).first()
        if existing_market_data:
            print("Pricing engine data already seeded")
            return
        
        # 1. Market Data
        market_data_samples = [
            {
                "market_region": "egypt",
                "service_category": "packages",
                "demand_level": "high",
                "demand_score": 0.75,
                "price_sensitivity": 0.6,
                "optimal_margin": 0.28,
                "data_source": "internal"
            },
            {
                "market_region": "egypt",
                "service_category": "tours",
                "demand_level": "medium",
                "demand_score": 0.65,
                "price_sensitivity": 0.7,
                "optimal_margin": 0.25,
                "data_source": "internal"
            },
            {
                "market_region": "middle_east",
                "service_category": "packages",
                "demand_level": "peak",
                "demand_score": 0.9,
                "price_sensitivity": 0.4,
                "optimal_margin": 0.35,
                "data_source": "external_api"
            }
        ]
        
        for data in market_data_samples:
            market_data = MarketData(**data)
            session.add(market_data)
        
        # 2. Competitor Prices
        competitor_samples = [
            {
                "competitor_name": "Egyptian Adventures",
                "competitor_rating": 4.2,
                "service_name": "Cairo Explorer Package",
                "service_category": "packages",
                "competitor_price": 285.00,
                "our_equivalent_price": 299.99,
                "price_difference": 14.99,
                "price_difference_percentage": 5.26,
                "service_quality_score": 0.9,
                "notes": "Well-established competitor with good reputation"
            },
            {
                "competitor_name": "Nile Discoveries",
                "competitor_rating": 3.8,
                "service_name": "Luxor Heritage Experience",
                "service_category": "packages",
                "competitor_price": 220.00,
                "our_equivalent_price": 199.99,
                "price_difference": -20.01,
                "price_difference_percentage": -9.10,
                "service_quality_score": 1.1,
                "notes": "Higher priced but lower quality services"
            },
            {
                "competitor_name": "Desert Dreams",
                "competitor_rating": 4.5,
                "service_name": "Premium Cairo Tour",
                "service_category": "tours",
                "competitor_price": 320.00,
                "our_equivalent_price": 299.99,
                "price_difference": -20.01,
                "price_difference_percentage": -6.25,
                "service_quality_score": 1.0,
                "notes": "Premium competitor with excellent service"
            }
        ]
        
        for comp in competitor_samples:
            competitor = CompetitorPrice(**comp)
            session.add(competitor)
        
        # 3. Enhanced Pricing Rules
        pricing_rules = [
            {
                "rule_name": "High Demand Season Boost",
                "service_type": "all",
                "condition_type": "demand",
                "trigger_condition": "greater_than",
                "trigger_value": 0.8,
                "adjustment_type": "percentage",
                "adjustment_value": 15,
                "max_adjustment": 0.25,
                "min_margin": 0.20,
                "priority": 3
            },
            {
                "rule_name": "Low Season Competitive Pricing",
                "service_type": "packages",
                "condition_type": "season",
                "trigger_condition": "between",
                "trigger_value": 1,  # January
                "trigger_value_max": 3,  # March
                "adjustment_type": "percentage",
                "adjustment_value": -10,
                "max_adjustment": 0.15,
                "min_margin": 0.15,
                "priority": 2
            },
            {
                "rule_name": "Competitor Undercut Protection",
                "service_type": "all",
                "condition_type": "competition",
                "trigger_condition": "greater_than",
                "trigger_value": 1.15,  # When we're 15% more expensive
                "adjustment_type": "percentage",
                "adjustment_value": -8,
                "max_adjustment": 0.12,
                "min_margin": 0.18,
                "priority": 3
            },
            {
                "rule_name": "Large Group Incentive",
                "service_type": "packages",
                "condition_type": "capacity",
                "trigger_condition": "greater_than",
                "trigger_value": 6,  # 6+ passengers
                "adjustment_type": "percentage",
                "adjustment_value": -5,
                "max_adjustment": 0.10,
                "min_margin": 0.20,
                "priority": 1
            }
        ]
        
        for rule in pricing_rules:
            pricing_rule = EnhancedPricingRule(**rule)
            session.add(pricing_rule)
        
        # 4. Seasonal Demand Patterns
        seasonal_patterns = [
            # Winter months (High season for Egypt)
            {"service_category": "packages", "season_month": 12, "historical_demand": 0.85, "price_elasticity": -0.8, "optimal_margin_adjustment": 0.12, "booking_lead_time": 45},
            {"service_category": "packages", "season_month": 1, "historical_demand": 0.9, "price_elasticity": -0.7, "optimal_margin_adjustment": 0.15, "booking_lead_time": 50},
            {"service_category": "packages", "season_month": 2, "historical_demand": 0.88, "price_elasticity": -0.75, "optimal_margin_adjustment": 0.13, "booking_lead_time": 48},
            {"service_category": "packages", "season_month": 3, "historical_demand": 0.75, "price_elasticity": -0.9, "optimal_margin_adjustment": 0.08, "booking_lead_time": 35},
            
            # Spring/Fall (Medium season)
            {"service_category": "packages", "season_month": 4, "historical_demand": 0.6, "price_elasticity": -1.1, "optimal_margin_adjustment": 0.02, "booking_lead_time": 28},
            {"service_category": "packages", "season_month": 5, "historical_demand": 0.55, "price_elasticity": -1.2, "optimal_margin_adjustment": -0.02, "booking_lead_time": 25},
            {"service_category": "packages", "season_month": 10, "historical_demand": 0.65, "price_elasticity": -1.0, "optimal_margin_adjustment": 0.05, "booking_lead_time": 30},
            {"service_category": "packages", "season_month": 11, "historical_demand": 0.7, "price_elasticity": -0.95, "optimal_margin_adjustment": 0.07, "booking_lead_time": 38},
            
            # Summer (Low season - very hot)
            {"service_category": "packages", "season_month": 6, "historical_demand": 0.3, "price_elasticity": -1.6, "optimal_margin_adjustment": -0.15, "booking_lead_time": 20},
            {"service_category": "packages", "season_month": 7, "historical_demand": 0.25, "price_elasticity": -1.8, "optimal_margin_adjustment": -0.20, "booking_lead_time": 18},
            {"service_category": "packages", "season_month": 8, "historical_demand": 0.28, "price_elasticity": -1.7, "optimal_margin_adjustment": -0.18, "booking_lead_time": 19},
            {"service_category": "packages", "season_month": 9, "historical_demand": 0.4, "price_elasticity": -1.4, "optimal_margin_adjustment": -0.10, "booking_lead_time": 22}
        ]
        
        for pattern in seasonal_patterns:
            seasonal_pattern = SeasonalDemandPattern(**pattern)
            session.add(seasonal_pattern)
        
        # 5. Sample Pricing Optimizations
        optimizations = [
            {
                "service_type": "package",
                "service_id": 1,  # Cairo Explorer Package
                "current_price": 299.99,
                "suggested_price": 315.99,
                "optimization_reason": "demand_increase",
                "expected_conversion_change": -0.08,  # 8% decrease in conversion
                "expected_revenue_change": 0.12,  # 12% increase in revenue
                "confidence_score": 0.85,
                "market_position": "competitive",
                "implementation_urgency": "medium"
            },
            {
                "service_type": "package",
                "service_id": 2,  # Luxor Heritage Tour
                "current_price": 199.99,
                "suggested_price": 189.99,
                "optimization_reason": "competitor_undercut",
                "expected_conversion_change": 0.15,  # 15% increase in conversion
                "expected_revenue_change": 0.08,  # 8% increase in revenue
                "confidence_score": 0.92,
                "market_position": "value",
                "implementation_urgency": "high"
            }
        ]
        
        for opt in optimizations:
            optimization = PricingOptimization(**opt)
            session.add(optimization)
        
        # 6. Sample Booking Velocity Data
        booking_velocities = [
            {
                "service_type": "package",
                "service_id": 1,
                "time_period": "weekly",
                "booking_count": 8,
                "inquiry_count": 25,
                "conversion_rate": 0.32,
                "average_booking_value": 1199.96,
                "velocity_score": 0.75,
                "trend": "increasing"
            },
            {
                "service_type": "package",
                "service_id": 2,
                "time_period": "weekly",
                "booking_count": 5,
                "inquiry_count": 20,
                "conversion_rate": 0.25,
                "average_booking_value": 399.98,
                "velocity_score": 0.60,
                "trend": "stable"
            }
        ]
        
        for velocity in booking_velocities:
            booking_velocity = BookingVelocity(**velocity)
            session.add(booking_velocity)
        
        session.commit()
        print("✅ Enhanced Pricing Engine sample data seeded successfully!")

if __name__ == "__main__":
    seed_pricing_engine_data()