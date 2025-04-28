# app/seed.py
from .database import engine, Session
from .models import City, VehicleType, SegmentTemplate, SegmentVehiclePrice, AppUser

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

        s.commit()
