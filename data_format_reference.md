# CSV Data Format Reference

This guide shows the exact format required for each type of CSV file upload.

## Cities CSV Format
**Required columns:** `code`, `name_en`

```csv
code,name_en
CAI,Cairo
LXR,Luxor
ASW,Aswan
```

**Validation rules:**
- `code`: Must be exactly 3 uppercase letters (e.g., CAI, LXR, ASW)
- `name_en`: Cannot be empty

## Vehicles CSV Format
**Required columns:** `name`, `pax_min`, `pax_max`

```csv
name,pax_min,pax_max
Sedan,1,3
Minivan,4,6
Bus,7,25
```

**Validation rules:**
- `name`: Cannot be empty
- `pax_min`: Must be a positive integer
- `pax_max`: Must be a positive integer, greater than or equal to pax_min

## Segments CSV Format
**Required columns:** `origin_code`, `dest_code`, `km`, `duration_min`

```csv
origin_code,dest_code,km,duration_min
CAI,LXR,670,480
LXR,ASW,220,180
ASW,ABU,280,240
```

**Validation rules:**
- `origin_code`: Must be exactly 3 uppercase letters
- `dest_code`: Must be exactly 3 uppercase letters, different from origin_code  
- `km`: Must be a positive integer
- `duration_min`: Must be a positive integer

## Segment Prices CSV Format (Consolidated Routes)
**Required columns:** `origin_code`, `dest_code`, `vehicle_name`, `net_cost`
**Optional columns:** `description`

```csv
origin_code,dest_code,vehicle_name,net_cost,description
CAI,LXR,Sedan,250.00,Cairo to Luxor intercity transfer
CAI,LXR,Minivan,350.00,Cairo to Luxor intercity transfer
CAI,CAI,Sedan,45.00,Airport to hotel transfer
CAI,CAI,Minivan,60.00,Hotel to Pyramids half-day
LXR,LXR,Sedan,30.00,Hotel to Valley of Kings
```

**Validation rules:**
- `origin_code`: Must be exactly 3 uppercase letters
- `dest_code`: Must be exactly 3 uppercase letters (can be same as origin for intra-city routes)
- `vehicle_name`: Cannot be empty
- `net_cost`: Must be a positive number
- `description`: Optional route description, especially useful for intra-city routes

**Route Types:**
- **Intercity routes**: Different origin and destination codes (CAI,LXR)
- **Intra-city routes**: Same origin and destination codes (CAI,CAI) with descriptive text

## Attractions CSV Format
**Required columns:** `city_code`, `name_en`, `net_pp`, `duration`

```csv
city_code,name_en,net_pp,duration
CAI,Pyramids of Giza,25.00,180
LXR,Valley of the Kings,30.00,240
ASW,Philae Temple,20.00,120
```

**Validation rules:**
- `city_code`: Must be exactly 3 uppercase letters
- `name_en`: Cannot be empty
- `net_pp`: Must be a positive number (per person cost)
- `duration`: Must be a positive integer (minutes)

## Meals CSV Format
**Required columns:** `city_code`, `name_en`, `meal_type`, `net_pp`

```csv
city_code,name_en,meal_type,net_pp
CAI,Nile View Restaurant,lunch,15.00
LXR,Sofra Restaurant,dinner,25.00
ASW,Nubian House,breakfast,12.00
```

**Validation rules:**
- `city_code`: Must be exactly 3 uppercase letters
- `name_en`: Cannot be empty
- `meal_type`: Must be one of: breakfast, lunch, dinner
- `net_pp`: Must be a positive number

## Service Fees CSV Format
**Required columns:** `name_en`, `basis`, `net_cost`

```csv
name_en,basis,net_cost
Tour Guide,per_day,50.00
Airport Transfer,per_trip,25.00
Service Charge,per_person,10.00
```

**Validation rules:**
- `name_en`: Cannot be empty
- `basis`: Must be one of: per_person, per_day, per_trip, fixed
- `net_cost`: Must be a positive number

## Accommodations CSV Format
**Required columns:** `city_code`, `name_en`, `category`, `net_per_room`, `breakfast_included`

```csv
city_code,name_en,category,net_per_room,breakfast_included
CAI,Marriott Cairo,5-star,150.00,true
LXR,Sonesta St. George,4-star,120.00,true
ASW,Movenpick Aswan,5-star,180.00,false
```

**Validation rules:**
- `city_code`: Must be exactly 3 uppercase letters
- `name_en`: Cannot be empty
- `category`: Cannot be empty
- `net_per_room`: Must be a positive number
- `breakfast_included`: Must be true or false

## Common Issues and Solutions

1. **Code format errors**: City codes must be exactly 3 uppercase letters (CAI, not cai or Cairo)
2. **Number format errors**: Use numbers without currency symbols (25.00, not $25.00)
3. **Boolean values**: Use true/false (not yes/no or 1/0)
4. **Empty fields**: Required fields cannot be empty or contain only spaces
5. **Special characters**: Avoid special characters in codes, use standard letters only