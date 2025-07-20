"""
Conversion Workflow Utilities
Implement "Promote/Clone" functionality between quote types
"""
from typing import Dict, Any, Optional
from sqlmodel import Session
from ..models import Tour, Quote, DaySegment

class QuoteConverter:
    """Handles conversion between different quote types"""
    
    def __init__(self, session: Session):
        self.session = session
    
    def promote_simple_to_multicity(self, quote_id: int) -> Dict[str, Any]:
        """
        Promote a simple quote to multi-city tour
        Returns the created tour data for redirection
        """
        quote = self.session.get(Quote, quote_id)
        if not quote:
            raise ValueError("Quote not found")
        
        # Create a new tour from the quote
        tour_data = {
            "customer_name": quote.customer_name,
            "pax_count": quote.pax_count,
            "travel_date": quote.travel_date,
            "notes": f"Promoted from Simple Quote #{quote.id}\n\n{quote.notes or ''}",
            "margin": 20.0,  # Default margin
            "status": "draft"
        }
        
        tour = Tour(**tour_data)
        self.session.add(tour)
        self.session.commit()
        self.session.refresh(tour)
        
        # Add the quote segments as tour segments
        for segment in quote.segments:
            day_segment = DaySegment(
                tour_id=tour.id,
                day_number=1,
                segment_name=f"Transportation: {self._get_city_name(segment.origin_id)} to {self._get_city_name(segment.dest_id)}",
                segment_type="transportation",
                origin_id=segment.origin_id,
                dest_id=segment.dest_id,
                vehicle_id=segment.vehicle_id,
                sequence=segment.sequence
            )
            self.session.add(day_segment)
        
        self.session.commit()
        
        return {
            "success": True,
            "tour_id": tour.id,
            "message": f"Quote #{quote.id} promoted to Tour #{tour.id}",
            "redirect_url": f"/tour/{tour.id}"
        }
    
    def clone_quote(self, quote_id: int, new_customer_name: Optional[str] = None) -> Dict[str, Any]:
        """
        Clone an existing quote with optional customer name change
        """
        original_quote = self.session.get(Quote, quote_id)
        if not original_quote:
            raise ValueError("Quote not found")
        
        # Create clone data
        clone_data = {
            "customer_name": new_customer_name or f"{original_quote.customer_name} (Copy)",
            "pax_count": original_quote.pax_count,
            "travel_date": original_quote.travel_date,
            "notes": f"Cloned from Quote #{original_quote.id}\n\n{original_quote.notes or ''}",
            "status": "draft"
        }
        
        cloned_quote = Quote(**clone_data)
        self.session.add(cloned_quote)
        self.session.commit()
        self.session.refresh(cloned_quote)
        
        # Clone segments
        for segment in original_quote.segments:
            cloned_segment = type(segment)(
                quote_id=cloned_quote.id,
                origin_id=segment.origin_id,
                dest_id=segment.dest_id,
                vehicle_id=segment.vehicle_id,
                sequence=segment.sequence
            )
            self.session.add(cloned_segment)
        
        self.session.commit()
        
        return {
            "success": True,
            "quote_id": cloned_quote.id,
            "message": f"Quote cloned successfully as #{cloned_quote.id}",
            "redirect_url": f"/quotes/edit/{cloned_quote.id}"
        }
    
    def tour_to_quote(self, tour_id: int) -> Dict[str, Any]:
        """
        Convert a multi-city tour back to a simple quote
        (Takes first transportation segment only)
        """
        tour = self.session.get(Tour, tour_id)
        if not tour:
            raise ValueError("Tour not found")
        
        # Find first transportation segment
        first_transport = None
        for city_stay in tour.city_stays:
            for day_segment in city_stay.day_segments:
                if day_segment.segment_type == "transportation":
                    first_transport = day_segment
                    break
            if first_transport:
                break
        
        if not first_transport:
            raise ValueError("No transportation segments found in tour")
        
        # Create quote from tour
        quote_data = {
            "customer_name": tour.customer_name,
            "pax_count": tour.pax_count,
            "travel_date": tour.travel_date,
            "notes": f"Converted from Tour #{tour.id}\n\n{tour.notes or ''}",
            "status": "draft"
        }
        
        quote = Quote(**quote_data)
        self.session.add(quote)
        self.session.commit()
        self.session.refresh(quote)
        
        # Add the transportation segment
        from ..models import QuoteSegment  # Avoid circular import
        quote_segment = QuoteSegment(
            quote_id=quote.id,
            origin_id=first_transport.origin_id,
            dest_id=first_transport.dest_id,
            vehicle_id=first_transport.vehicle_id,
            sequence=1
        )
        self.session.add(quote_segment)
        self.session.commit()
        
        return {
            "success": True,
            "quote_id": quote.id,
            "message": f"Tour #{tour.id} converted to Quote #{quote.id}",
            "redirect_url": f"/quotes/simple/{quote.id}"
        }
    
    def _get_city_name(self, city_id: int) -> str:
        """Helper to get city name by ID"""
        from ..models import City
        city = self.session.get(City, city_id)
        return city.name_en if city else f"City #{city_id}"

def get_quote_converter(session: Session) -> QuoteConverter:
    """Get quote converter instance"""
    return QuoteConverter(session)