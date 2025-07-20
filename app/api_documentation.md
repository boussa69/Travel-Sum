# TravelSum API Documentation

## Overview
TravelSum provides a comprehensive REST API for transportation quote management and booking operations.

## Authentication
All endpoints require JWT authentication. Include the token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

## Base URL
- Development: `http://localhost:5000/api/v1`
- Production: `https://your-domain.replit.app/api/v1`

## Core Endpoints

### Authentication
```http
POST /login
Content-Type: application/json

{
  "username": "user@example.com",
  "password": "your_password"
}
```

### Quotes Management

#### Create Quote
```http
POST /quotes/
Content-Type: application/json

{
  "customer_name": "John Smith",
  "pax_count": 4,
  "travel_date": "2025-08-15",
  "pickup_city_id": 1,
  "pickup_location": "Cairo International Airport",
  "dropoff_city_id": 2,
  "dropoff_location": "Alexandria Hotel",
  "vehicle_type_id": 1,
  "transfer_type": "one_way",
  "margin_percentage": 20.0
}
```

#### Get Quotes
```http
GET /quotes/
GET /quotes/?status=pending
GET /quotes/?customer_name=John
```

#### Accept Quote (Convert to Booking)
```http
POST /quotes/{quote_id}/accept
```

### Booking Management

#### Get Bookings
```http
GET /bookings/
GET /bookings/?status=confirmed
```

#### Update Booking
```http
PUT /bookings/{booking_id}
Content-Type: application/json

{
  "status": "confirmed",
  "notes": "Updated booking details"
}
```

### Catalog Data

#### Get Cities
```http
GET /catalog/cities
```

#### Get Vehicles
```http
GET /catalog/vehicles
```

#### Get Locations
```http
GET /catalog/locations?city_id=1&type=hotel
```

#### Get Route Pricing
```http
GET /catalog/transfers?origin_id=1
```

### Resource Management

#### Get Resources
```http
GET /resources/
GET /resources/?type=vehicle&status=available
```

#### Schedule Resource
```http
POST /resources/{resource_id}/schedule
Content-Type: application/json

{
  "start_date": "2025-08-15",
  "end_date": "2025-08-16", 
  "start_time": "09:00",
  "end_time": "18:00",
  "booking_type": "quote",
  "notes": "Airport transfer"
}
```

### Analytics

#### Get Revenue Summary
```http
GET /analytics/revenue
GET /analytics/revenue?start_date=2025-01-01&end_date=2025-12-31
```

#### Get Resource Utilization
```http
GET /analytics/resources
```

## Response Formats

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation completed successfully"
}
```

### Error Response
```json
{
  "error": "VALIDATION_ERROR",
  "message": "Customer name is required",
  "field": "customer_name"
}
```

## Status Codes
- `200` - Success
- `201` - Created
- `400` - Bad Request (validation error)
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `500` - Internal Server Error

## Rate Limits
- Standard endpoints: 100 requests/minute
- Export endpoints: 10 requests/minute
- Search endpoints: 200 requests/minute

## Data Models

### Quote
```json
{
  "id": 1,
  "customer_name": "John Smith",
  "pax_count": 4,
  "travel_date": "2025-08-15",
  "pickup_city_id": 1,
  "pickup_location": "Cairo Airport",
  "dropoff_city_id": 2, 
  "dropoff_location": "Alexandria Hotel",
  "vehicle_type_id": 1,
  "transfer_type": "one_way",
  "total_cost": 150.00,
  "margin_percentage": 20.0,
  "status": "pending",
  "created_at": "2025-07-20T10:00:00Z"
}
```

### Booking
```json
{
  "id": 1,
  "quote_id": 1,
  "booking_code": "BKG-Q1-ABC123",
  "status": "confirmed",
  "accepted_at": "2025-07-20T11:00:00Z",
  "calendar_bookings": [
    {
      "resource_id": 1,
      "start_datetime": "2025-08-15T09:00:00Z",
      "end_datetime": "2025-08-15T18:00:00Z"
    }
  ]
}
```

## Integration Examples

### JavaScript/React
```javascript
// Create quote
const createQuote = async (quoteData) => {
  const response = await fetch('/api/v1/quotes/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(quoteData)
  });
  
  return response.json();
};
```

### Python
```python
import requests

def create_quote(token, quote_data):
    response = requests.post(
        'http://localhost:5000/api/v1/quotes/',
        headers={
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        },
        json=quote_data
    )
    return response.json()
```

## Webhooks (Future)
TravelSum can send webhooks for key events:
- Quote created
- Quote accepted (booking created)
- Booking confirmed
- Resource conflicts detected

Contact support to configure webhook endpoints.