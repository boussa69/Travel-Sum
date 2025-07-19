# app/seed.py
from .database import engine, Session
from .models import (
    City, VehicleType, SegmentTemplate, SegmentVehiclePrice, AppUser, 
    PackageDeal, PackageItem, GroupDiscountTier, SeasonPeriod, SeasonalPriceAdjustment,
    PartnerBusiness, PartnerService, CompetitivePricing, EnhancedPricingRule, 
    PricingHistory, SmartPackageSuggestion
)
from datetime import datetime

def run():
    with Session(engine) as s:
        # Create admin user even if other data exists
        admin_exists = s.query(AppUser).filter(AppUser.email == "admin@example.com").count() > 0
        
        if not admin_exists:
            # Add admin user
            admin = AppUser(
                email="admin@example.com",
                full_name="Admin",
                hashed_pw=AppUser.hash_pw("secret"),
                role="admin"
            )
            s.add(admin)
            s.commit()
            print("Admin user created.")
        
        # Skip if other data already exists
        if s.query(City).count() > 0:
            return
            
        # ── Cities (minimal to start) ─────────────────
        cai = City(code="CAI", name_en="Cairo")
        lxr = City(code="LXR", name_en="Luxor")
        asw = City(code="ASW", name_en="Aswan")
        s.add_all([cai, lxr, asw])
        s.flush()  # to get IDs

        # ── Vehicles ─────────────────────────────────
        sedan  = VehicleType(name="Sedan",  pax_min=1, pax_max=2)
        hiace  = VehicleType(name="HiAce",  pax_min=3, pax_max=7)
        coaster= VehicleType(name="Coaster",pax_min=8, pax_max=12)
        coach  = VehicleType(name="Coach",  pax_min=13, pax_max=35)
        s.add_all([sedan, hiace, coaster, coach])
        s.flush()  # to get IDs

        # ── Transfer templates ───────────────
        # Cairo local transfer
        cai_giza = SegmentTemplate(origin_id=cai.id, dest_id=cai.id,
                                  km_distance=30, default_duration=60)
        
        # Cairo to Luxor
        cai_lxr = SegmentTemplate(origin_id=cai.id, dest_id=lxr.id,
                                 km_distance=650, default_duration=480)
        
        # Luxor to Aswan
        lxr_asw = SegmentTemplate(origin_id=lxr.id, dest_id=asw.id,
                                 km_distance=220, default_duration=180)
        
        # Aswan to Cairo
        asw_cai = SegmentTemplate(origin_id=asw.id, dest_id=cai.id,
                                 km_distance=870, default_duration=600)
        
        s.add_all([cai_giza, cai_lxr, lxr_asw, asw_cai])
        s.flush()  # get template IDs

        # Prices per vehicle for Cairo local transfer
        s.add_all([
            SegmentVehiclePrice(template_id=cai_giza.id, vehicle_id=sedan.id,  net_cost=45),
            SegmentVehiclePrice(template_id=cai_giza.id, vehicle_id=hiace.id,  net_cost=60),
            SegmentVehiclePrice(template_id=cai_giza.id, vehicle_id=coaster.id, net_cost=85),
            SegmentVehiclePrice(template_id=cai_giza.id, vehicle_id=coach.id,  net_cost=130),
        ])
        
        # Prices for Cairo to Luxor
        s.add_all([
            SegmentVehiclePrice(template_id=cai_lxr.id, vehicle_id=sedan.id,  net_cost=250),
            SegmentVehiclePrice(template_id=cai_lxr.id, vehicle_id=hiace.id,  net_cost=350),
            SegmentVehiclePrice(template_id=cai_lxr.id, vehicle_id=coaster.id, net_cost=450),
            SegmentVehiclePrice(template_id=cai_lxr.id, vehicle_id=coach.id,  net_cost=650),
        ])
        
        # Prices for Luxor to Aswan
        s.add_all([
            SegmentVehiclePrice(template_id=lxr_asw.id, vehicle_id=sedan.id,  net_cost=120),
            SegmentVehiclePrice(template_id=lxr_asw.id, vehicle_id=hiace.id,  net_cost=160),
            SegmentVehiclePrice(template_id=lxr_asw.id, vehicle_id=coaster.id, net_cost=220),
            SegmentVehiclePrice(template_id=lxr_asw.id, vehicle_id=coach.id,  net_cost=320),
        ])
        
        # Prices for Aswan to Cairo
        s.add_all([
            SegmentVehiclePrice(template_id=asw_cai.id, vehicle_id=sedan.id,  net_cost=320),
            SegmentVehiclePrice(template_id=asw_cai.id, vehicle_id=hiace.id,  net_cost=420),
            SegmentVehiclePrice(template_id=asw_cai.id, vehicle_id=coaster.id, net_cost=520),
            SegmentVehiclePrice(template_id=asw_cai.id, vehicle_id=coach.id,  net_cost=750),
        ])

        # ── Package Deals & Group Discounts ──────────────────────────────────
        # Create sample package deals
        city_explorer = PackageDeal(
            name="City Explorer Bundle",
            description="Perfect for exploring multiple attractions in one city with transport included",
            discount_percentage=0.15,  # 15% discount
            min_items=3,
            active=True
        )
        
        luxury_package = PackageDeal(
            name="Luxury Travel Package",
            description="Premium accommodations and dining with exclusive attractions",
            discount_percentage=0.20,  # 20% discount
            min_items=2,
            active=True
        )
        
        family_package = PackageDeal(
            name="Family Adventure Package",
            description="Family-friendly activities and accommodations with group transport",
            discount_percentage=0.12,  # 12% discount
            min_items=4,
            active=True
        )
        
        s.add_all([city_explorer, luxury_package, family_package])
        s.flush()  # Get package IDs
        
        # Add package items
        s.add_all([
            # City Explorer Bundle items
            PackageItem(package_id=city_explorer.id, item_type="attraction", required=True),
            PackageItem(package_id=city_explorer.id, item_type="transport", required=True),
            PackageItem(package_id=city_explorer.id, item_type="meal", required=False),
            
            # Luxury Package items
            PackageItem(package_id=luxury_package.id, item_type="accommodation", required=True),
            PackageItem(package_id=luxury_package.id, item_type="meal", required=True),
            
            # Family Package items
            PackageItem(package_id=family_package.id, item_type="attraction", required=True),
            PackageItem(package_id=family_package.id, item_type="transport", required=True),
            PackageItem(package_id=family_package.id, item_type="meal", required=False),
            PackageItem(package_id=family_package.id, item_type="accommodation", required=False),
        ])
        
        # Create group discount tiers
        s.add_all([
            GroupDiscountTier(
                discount_name="Small Group Discount",
                min_pax=5,
                max_pax=9,
                discount_percentage=0.05,  # 5% discount
                applies_to="all"
            ),
            GroupDiscountTier(
                discount_name="Medium Group Discount",
                min_pax=10,
                max_pax=19,
                discount_percentage=0.10,  # 10% discount
                applies_to="all"
            ),
            GroupDiscountTier(
                discount_name="Large Group Discount",
                min_pax=20,
                max_pax=None,  # No upper limit
                discount_percentage=0.15,  # 15% discount
                applies_to="all"
            ),
            GroupDiscountTier(
                discount_name="Transport Group Discount",
                min_pax=8,
                max_pax=None,
                discount_percentage=0.08,  # 8% discount on transport only
                applies_to="transport"
            ),
        ])
        
        # Create seasonal periods and adjustments
        from datetime import date, timedelta
        
        # Summer season (higher prices)
        summer_season = SeasonPeriod(
            name="Summer 2025",
            start_date=date(2025, 6, 1),
            end_date=date(2025, 8, 31),
            season_type="high",
            description="Summer high season with increased demand"
        )
        
        # Winter season (lower prices)  
        winter_season = SeasonPeriod(
            name="Winter 2025",
            start_date=date(2025, 12, 1),
            end_date=date(2026, 2, 28),
            season_type="low",
            description="Winter low season with reduced demand"
        )
        
        s.add_all([summer_season, winter_season])
        s.flush()  # Get season IDs
        
        # Add seasonal adjustments
        s.add_all([
            SeasonalPriceAdjustment(
                season_id=summer_season.id,
                adjustment_percentage=1.25,  # 25% increase
                applies_to="all"
            ),
            SeasonalPriceAdjustment(
                season_id=winter_season.id,
                adjustment_percentage=0.85,  # 15% decrease
                applies_to="all"
            ),
        ])

        s.commit()
