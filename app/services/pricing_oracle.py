"""
Single Pricing Oracle Service
Centralized pricing authority to avoid multiple discount engines
"""
from typing import Dict, List, Optional, Tuple
from decimal import Decimal
from datetime import datetime
from sqlmodel import Session
from ..models import Tour, Package, Discount, PricingRule, SegmentPrice

class PricingOracle:
    """
    Single source of truth for all pricing calculations
    All other modules should query this service, not each other
    """
    
    def __init__(self, session: Session):
        self.session = session
    
    def calculate_final_price(
        self, 
        base_price: Decimal,
        tour_id: Optional[int] = None,
        package_id: Optional[int] = None,
        passenger_count: int = 1,
        travel_date: Optional[datetime] = None,
        service_type: str = "transportation"
    ) -> Dict:
        """
        Calculate final price applying all applicable discounts and rules
        
        Returns:
        {
            "base_price": Decimal,
            "seasonal_adjustment": Decimal,
            "package_discount": Decimal,
            "volume_discount": Decimal,
            "final_price": Decimal,
            "margin": Decimal,
            "breakdown": List[Dict]
        }
        """
        
        breakdown = []
        current_price = base_price
        
        # 1. Apply seasonal pricing from Enhanced Pricing Engine
        seasonal_adjustment = self._get_seasonal_adjustment(travel_date, service_type)
        if seasonal_adjustment != 0:
            current_price += seasonal_adjustment
            breakdown.append({
                "type": "seasonal",
                "description": "Seasonal pricing adjustment",
                "amount": seasonal_adjustment,
                "running_total": current_price
            })
        
        # 2. Apply package discounts
        package_discount = Decimal('0')
        if package_id:
            package_discount = self._get_package_discount(package_id, passenger_count)
            if package_discount > 0:
                current_price -= package_discount
                breakdown.append({
                    "type": "package_discount",
                    "description": "Package discount applied",
                    "amount": -package_discount,
                    "running_total": current_price
                })
        
        # 3. Apply volume/group discounts
        volume_discount = self._get_volume_discount(passenger_count, current_price)
        if volume_discount > 0:
            current_price -= volume_discount
            breakdown.append({
                "type": "volume_discount", 
                "description": f"Group discount for {passenger_count} passengers",
                "amount": -volume_discount,
                "running_total": current_price
            })
        
        # 4. Apply pricing rules (Enhanced Pricing Engine rules)
        rule_adjustments = self._apply_pricing_rules(current_price, service_type, travel_date)
        for rule_adj in rule_adjustments:
            current_price += rule_adj["amount"]
            breakdown.append(rule_adj)
        
        # 5. Calculate margin (typically added at the end)
        margin = self._calculate_margin(current_price, service_type)
        final_price = current_price + margin
        
        if margin > 0:
            breakdown.append({
                "type": "margin",
                "description": "Profit margin",
                "amount": margin,
                "running_total": final_price
            })
        
        return {
            "base_price": base_price,
            "seasonal_adjustment": seasonal_adjustment,
            "package_discount": package_discount,
            "volume_discount": volume_discount,
            "rule_adjustments": sum(r["amount"] for r in rule_adjustments),
            "margin": margin,
            "final_price": final_price,
            "savings": base_price - (final_price - margin),  # Total savings before margin
            "breakdown": breakdown
        }
    
    def _get_seasonal_adjustment(self, travel_date: Optional[datetime], service_type: str) -> Decimal:
        """Get seasonal pricing adjustment from Enhanced Pricing Engine"""
        if not travel_date:
            return Decimal('0')
        
        # This would query the Enhanced Pricing Engine's seasonal rules
        # For now, simplified logic
        month = travel_date.month
        
        # Peak season (Dec, Jan, Mar)
        if month in [12, 1, 3]:
            return Decimal('50.00')  # Peak season surcharge
        
        # High season (Feb, Apr, Oct, Nov)
        elif month in [2, 4, 10, 11]:
            return Decimal('25.00')  # High season surcharge
        
        # Low season (May, Jun, Jul, Aug, Sep)
        else:
            return Decimal('-15.00')  # Low season discount
    
    def _get_package_discount(self, package_id: int, passenger_count: int) -> Decimal:
        """Get discount from Packages & Discounts module"""
        # Query package discounts
        # This would integrate with the packages system
        return Decimal('0')  # Placeholder
    
    def _get_volume_discount(self, passenger_count: int, current_price: Decimal) -> Decimal:
        """Apply volume discounts based on group size"""
        if passenger_count >= 20:
            return current_price * Decimal('0.15')  # 15% for 20+ passengers
        elif passenger_count >= 10:
            return current_price * Decimal('0.10')  # 10% for 10+ passengers
        elif passenger_count >= 5:
            return current_price * Decimal('0.05')  # 5% for 5+ passengers
        
        return Decimal('0')
    
    def _apply_pricing_rules(self, current_price: Decimal, service_type: str, travel_date: Optional[datetime]) -> List[Dict]:
        """Apply Enhanced Pricing Engine rules"""
        adjustments = []
        
        # This would query active pricing rules from the Enhanced Pricing Engine
        # and apply them in priority order
        
        return adjustments
    
    def _calculate_margin(self, net_price: Decimal, service_type: str) -> Decimal:
        """Calculate profit margin based on service type"""
        margin_rates = {
            "transportation": Decimal('0.20'),  # 20%
            "accommodation": Decimal('0.15'),   # 15%
            "meals": Decimal('0.25'),           # 25%
            "attractions": Decimal('0.30'),     # 30%
            "guides": Decimal('0.35')           # 35%
        }
        
        rate = margin_rates.get(service_type, Decimal('0.20'))
        return net_price * rate
    
    def get_pricing_breakdown_summary(self, calculations: Dict) -> str:
        """Generate human-readable pricing summary"""
        base = calculations["base_price"]
        final = calculations["final_price"]
        savings = calculations["savings"]
        
        summary = f"Base Price: €{base:.2f}\n"
        
        if savings > 0:
            summary += f"Total Savings: €{savings:.2f}\n"
        
        summary += f"Final Price: €{final:.2f}"
        
        return summary

# Service instance
def get_pricing_oracle(session: Session) -> PricingOracle:
    """Get pricing oracle instance"""
    return PricingOracle(session)