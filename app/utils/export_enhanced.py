# Enhanced export utilities for multiple formats
import json
import csv
from io import StringIO, BytesIO
from typing import List, Dict, Any
from datetime import datetime
import zipfile

def export_quotes_to_csv(quotes: List[Dict[str, Any]]) -> str:
    """Export quotes to CSV format"""
    output = StringIO()
    
    if not quotes:
        return ""
    
    # Define CSV headers
    headers = [
        'Quote ID', 'Customer Name', 'Travel Date', 'Passenger Count',
        'Pickup City', 'Pickup Location', 'Dropoff City', 'Dropoff Location',
        'Vehicle Type', 'Transfer Type', 'Total Cost (EUR)', 'Status', 'Created Date'
    ]
    
    writer = csv.writer(output)
    writer.writerow(headers)
    
    for quote in quotes:
        writer.writerow([
            quote.get('id', ''),
            quote.get('customer_name', ''),
            quote.get('travel_date', ''),
            quote.get('pax_count', ''),
            quote.get('pickup_city_name', ''),
            quote.get('pickup_location', ''),
            quote.get('dropoff_city_name', ''),
            quote.get('dropoff_location', ''),
            quote.get('vehicle_type_name', ''),
            quote.get('transfer_type', ''),
            quote.get('total_cost', ''),
            quote.get('status', ''),
            quote.get('created_at', '')
        ])
    
    return output.getvalue()

def export_analytics_package(data: Dict[str, Any]) -> bytes:
    """Export complete analytics package as ZIP file"""
    zip_buffer = BytesIO()
    
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
        
        # Export quotes data
        if data.get('quotes'):
            quotes_csv = export_quotes_to_csv(data['quotes'])
            zip_file.writestr('quotes.csv', quotes_csv)
        
        # Export revenue summary
        if data.get('revenue_summary'):
            revenue_json = json.dumps(data['revenue_summary'], indent=2)
            zip_file.writestr('revenue_summary.json', revenue_json)
        
        # Export resource utilization
        if data.get('resource_utilization'):
            resources_json = json.dumps(data['resource_utilization'], indent=2)
            zip_file.writestr('resource_utilization.json', resources_json)
        
        # Add export metadata
        metadata = {
            'export_date': datetime.now().isoformat(),
            'export_type': 'analytics_package',
            'data_sections': list(data.keys()),
            'version': '1.0'
        }
        zip_file.writestr('export_metadata.json', json.dumps(metadata, indent=2))
    
    zip_buffer.seek(0)
    return zip_buffer.getvalue()

def format_currency(amount: float, currency: str = 'EUR') -> str:
    """Format currency with proper symbols"""
    symbols = {
        'EUR': '€',
        'USD': '$',
        'GBP': '£',
        'EGP': 'EGP'
    }
    
    symbol = symbols.get(currency, currency)
    return f"{symbol}{amount:,.2f}"

def format_quote_summary(quote: Dict[str, Any]) -> str:
    """Format quote for text-based summary"""
    return f"""
Quote #{quote.get('id', 'N/A')}
Customer: {quote.get('customer_name', 'N/A')}
Travel Date: {quote.get('travel_date', 'N/A')}
Route: {quote.get('pickup_location', 'N/A')} → {quote.get('dropoff_location', 'N/A')}
Passengers: {quote.get('pax_count', 'N/A')}
Vehicle: {quote.get('vehicle_type_name', 'N/A')}
Total: {format_currency(quote.get('total_cost', 0))}
Status: {quote.get('status', 'N/A').title()}
""".strip()