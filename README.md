# Travel Quote Application

## Data Upload Solution

This application supports importing data from CSV files to populate the catalog. The following data types can be imported:

- Cities
- Vehicles
- Segment templates (routes between cities)
- Segment prices (pricing for vehicle types on specific routes)
- Attractions
- Meals
- Service fees

### CSV File Formats

#### cities.csv
```
code,name_en
CAI,Cairo
LXR,Luxor
```

#### vehicles.csv
```
name,pax_min,pax_max
Sedan,1,3
Minivan,4,6
```

#### segments.csv
```
origin_code,dest_code,km,duration_min
CAI,GIZA,25,45
CAI,LXR,670,420
```

#### segment_prices.csv
```
origin_code,dest_code,vehicle_name,net_cost
CAI,GIZA,Sedan,35
CAI,GIZA,Minivan,45
```

#### attractions.csv
```
city_code,name_en,net_pp,duration
CAI,Cairo Museum,20,180
CAI,Pyramids of Giza Tour,35,240
```

#### meals.csv
```
city_code,name_en,meal_type,net_pp
CAI,Breakfast at Nile View Hotel,Breakfast,15
CAI,Local Lunch at Khan El Khalili,Lunch,20
```

#### service_fees.csv
```
name_en,basis,net_cost
Tour Guide (Full Day),per_group,120
Visa Processing Fee,per_person,25
```

### Running the Import Process

To import data from CSV files:

1. Prepare your CSV files following the formats shown above
2. Place them in the root directory of the project
3. Run the import script:

```bash
python import_data.py
```

The import process will:
- Skip any files that don't exist
- Update existing records if the unique identifiers match
- Add new records for new entries
- Report success/failure for each file

### API Endpoints

After importing data, you can access it through the following API endpoints:

- GET `/api/catalog/cities` - List all cities
- GET `/api/catalog/transfers?origin_id=1` - List transfer options from origin city ID
- GET `/api/catalog/attractions?city_id=1` - List attractions in city ID
- GET `/api/catalog/meals?city_id=1` - List meal options in city ID
- GET `/api/catalog/fees` - List all service fees
