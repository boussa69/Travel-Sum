# Travel Quote Application

## Overview

The Travel Quote Application is a comprehensive tour pricing and planning software built for travel operators. It provides functionality to create multi-city itineraries, manage transportation quotes, and generate professional PDF documents. The application features a FastAPI backend with PostgreSQL database and a React frontend with drag-and-drop day planning capabilities.

## System Architecture

### Backend Architecture
- **Framework**: FastAPI (Python) with SQLModel ORM
- **Database**: PostgreSQL with schema-per-tenant support for future multi-tenancy
- **Authentication**: JWT-based authentication with role-based access control
- **File Processing**: CSV bulk import capabilities for catalog data
- **PDF Generation**: Server-side PDF generation using Jinja2 templates and pdfkit

### Frontend Architecture
- **Framework**: React 18+ with Vite build system
- **UI Library**: Bootstrap 5 with dark theme support
- **State Management**: React hooks with local state
- **Drag & Drop**: @dnd-kit library for interactive day planning
- **HTTP Client**: Axios for API communication
- **Routing**: React Router for navigation

## Key Components

### Data Models
- **Reference Data**: Cities, vehicle types, segment templates, pricing
- **Tour Management**: Tours, city stays, day segments with flexible itinerary building
- **Cost Calculation**: Automatic vehicle selection and pricing based on passenger count
- **User Management**: Authentication with role-based permissions (admin, manager, agent)

### Core Features
1. **Tour Creation**: Multi-city itinerary builder with automatic vehicle selection
2. **Day Planner**: Drag-and-drop interface for organizing daily activities
3. **Live Pricing**: Real-time cost calculations with margin application
4. **PDF Export**: Professional quote generation with company branding
5. **Bulk Import**: CSV-based data import for catalog management
6. **Guide Services Control**: Optional guide fee management with customizable rates and days
7. **Resource Management**: Complete CRUD system for vehicles, guides, drivers, and equipment with status tracking and availability management
8. **Advanced Scheduling**: Calendar-based scheduling with conflict detection, multiple view modes, availability checking, and automated resolution suggestions
9. **Packages & Discounts**: Comprehensive package management with multi-item bundling, intelligent discount engine with percentage/fixed discounts, seasonal pricing adjustments, and real-time price calculations with detailed breakdowns

### API Structure
- **Authentication**: `/login` endpoint with OAuth2 password flow
- **Tours**: CRUD operations for tour management
- **Planning**: Day planner endpoints for segment management
- **Catalog**: Reference data endpoints for cities, vehicles, attractions
- **Export**: PDF generation endpoints

## Data Flow

1. **User Authentication**: JWT token-based session management
2. **Tour Creation**: Users create tours with passenger count and margin settings
3. **Itinerary Building**: Add city stays with accommodation and activity planning
4. **Cost Calculation**: Automatic vehicle selection and pricing based on passenger count
5. **Live Updates**: Real-time cost recalculation as segments are modified
6. **Export**: Professional PDF quote generation

## External Dependencies

### Python Dependencies
- FastAPI for web framework
- SQLModel for database ORM
- Passlib for password hashing
- Python-JOSE for JWT handling
- PDFKit for PDF generation
- Gunicorn with Uvicorn workers for deployment

### Node.js Dependencies
- React ecosystem (React, React-DOM, React Router)
- @dnd-kit for drag-and-drop functionality
- Axios for HTTP requests
- Bootstrap for UI components

### System Dependencies
- PostgreSQL 16 for database
- wkhtmltopdf for PDF generation (provided by deployment environment)

## Deployment Strategy

### Development Environment
- Replit-based development with hot reload
- Environment variables for database connection
- Dual-port setup (5000 for API, 3000 for frontend)

### Production Deployment
- Gunicorn WSGI server with Uvicorn workers
- PostgreSQL database with connection pooling
- Static file serving for templates and assets
- Autoscaling deployment target configured

### Configuration
- `.replit` file defines Python 3.11, Node.js 20, and PostgreSQL modules
- Parallel workflow execution for development
- Environment-based database URL configuration

## Changelog
- June 24, 2025: Initial setup
- June 24, 2025: Fixed file upload functionality in data management section
- June 24, 2025: Removed theme switching, converted to dark-mode-only interface
- June 24, 2025: Fixed JavaScript errors in resources page and connected to database
- June 25, 2025: Consolidated routing system - eliminated separate segments table, now using segment prices only
- June 25, 2025: Added support for intra-city routes with same origin/destination codes and optional description field
- July 16, 2025: Added comprehensive guide services control system with optional inclusion/exclusion per tour
- July 16, 2025: Updated segment naming from "Sightseeing" to "Entrance Fees" for better clarity
- July 16, 2025: Major architectural change: converted guide services from tour-level fees to day-specific segments that appear within individual days like other segments
- July 16, 2025: Removed duplicate guide services interface - cleaned up old section and moved guide service creation into segments modal for consistency
- July 16, 2025: Added segment deletion functionality with hover-triggered "×" buttons and proper API endpoints
- July 17, 2025: Fixed entrance fees form submission - resolved dynamic element replacement issue where entranceName input was being replaced with entranceSelect dropdown
- July 17, 2025: Fixed meal segment form JavaScript errors - resolved element access timing issues with DOM element availability in Bootstrap modal context
- July 18, 2025: Implemented comprehensive resource management system with full CRUD operations, filtering, search functionality, and sample data integration
- July 18, 2025: Added advanced scheduling and conflict detection system with calendar integration, multiple view modes (month/week/day), resource availability checking, and automated conflict resolution
- July 18, 2025: Fixed calendar view switching and JavaScript errors - implemented inline functions for proper calendar display and navigation
- July 18, 2025: Connected scheduling modal to database resources - added dynamic resource loading based on selected resource type with proper API integration
- July 18, 2025: Completed Schedule Resource functionality - implemented resource booking creation with API endpoints and real-time calendar updates
- July 18, 2025: Enhanced calendar display system - replaced sample data with live booking data from database across all view modes (month/week/day)
- July 18, 2025: Implemented comprehensive analytics and reporting system with financial metrics, performance analysis, resource utilization tracking, and pricing trends with interactive Chart.js visualizations
- July 18, 2025: Major UX upgrade: Replaced crowded top navigation with professional sidebar navigation system featuring collapsible design, organized sections (Core Operations, Resource Management, Data & Analytics), mobile-responsive hamburger menu, and smooth transitions for enhanced user experience
- July 18, 2025: Fixed Quote Summary readability issues - replaced gray backgrounds and text with high-contrast white background, dark text, and improved segment badge visibility for optimal user experience
- July 19, 2025: **JAVASCRIPT SYNTAX OVERHAUL** - Systematically resolved ALL remaining JavaScript syntax errors in quotes-simple.js using comprehensive regex patterns to fix missing parentheses in modal constructors, getInstance calls, and getElementById statements - eliminated "feather is not defined" errors by adding Feather icons CDN - **COMPLETE SYNTAX RESOLUTION**: All JavaScript errors eliminated and "Unable to connect to the server" error permanently resolved
- July 19, 2025: **QUOTES MANAGEMENT FUNCTIONALITY RESTORED** - Fixed Mixed Content security error blocking JavaScript execution by resolving HTTPS/HTTP protocol mismatch - Updated static file loading from template helpers to direct paths - Quotes management page now fully operational with search, filtering, editing, and API connectivity
- July 19, 2025: **PROFESSIONAL PDF EXPORT SYSTEM** - Implemented comprehensive PDF export functionality with WeasyPrint integration - Created professional PDF template with modern design using Travel2Egypt color palette (#DC834E) and Poppins typography - Enhanced layout with banner header, two-column info grid, zebra-striped segments table, and prominent totals section - Added visual hierarchy with icons, status badges, and section dividers for improved readability and professional presentation
- July 19, 2025: **PACKAGES & DISCOUNTS MODULE IMPLEMENTATION** - Built comprehensive package management system with multi-item package creation (transportation, accommodation, meals, attractions, guides) - Implemented advanced discount engine supporting percentage/fixed amount discounts with passenger requirements and date ranges - Created seasonal pricing system with automatic price adjustments for low/regular/high/peak seasons - Developed intelligent price calculator with real-time discount and seasonal pricing application showing detailed breakdowns - Added professional user interface with Bootstrap cards, statistics dashboard, tabbed navigation, and modal forms - Integrated sample data: Cairo Explorer Package (€299.99), Luxor Heritage Tour (€199.99), group discounts, and seasonal pricing rules
- July 19, 2025: **SIMPLE QUOTE UX ENHANCEMENT** - Restructured simple quote form with improved logical flow: city selection first, then location details - Implemented within-city vs inter-city service distinction with automatic field management - Added service type selector to eliminate redundant city fields for within-city transfers - Enhanced form validation and error handling to prevent false error notifications
- July 20, 2025: **TWO-CITY QUOTE WORKFLOW OVERHAUL** - Replaced single "Service City" with separate Pickup/Drop-off city fields for seamless inter-city routing - Implemented auto-route detection with visual badges distinguishing within-city vs inter-city services - Added smart transfer type suggestions (One Way for inter-city, Round Trip for within-city) - Created inter-city details panel showing distance, duration, and driver accommodation options - Built live route summary sidebar with real-time pricing and Origin → Destination display - Implemented context-aware special services that show/hide based on vehicle type and route characteristics
- July 20, 2025: **BOOKING SYSTEM DATABASE MIGRATION** - Applied database schema enhancement adding booking workflow capabilities - Added accepted_at timestamp column to quote table for status tracking - Confirmed booking and booking_segment tables exist with proper indexes and triggers - Established foundation for quote-to-booking conversion workflow with resource assignment
- July 20, 2025: **BLOCK B BACKEND ROUTES IMPLEMENTATION** - Added Booking and BookingSegment SQLModel classes with proper relationships and status tracking - Created quote promotion endpoint /api/quotes/{id}/accept for converting quotes to bookings - Implemented booking management endpoints /api/bookings/ and /api/bookings/{id} with full CRUD operations - Fixed database foreign key constraints for bookingsegment to reference quotesegment table - Successfully tested complete quote-to-booking workflow with automatic booking code generation and segment copying
- July 20, 2025: **BLOCK D CALENDAR INTEGRATION** - Implemented calendar resource blocking functionality during quote acceptance workflow - Added create_calendar_booking helper function to automatically reserve vehicle resources on calendar - Enhanced booking promotion endpoint to create ResourceBooking entries for each vehicle segment - Integrated with existing calendar service using ResourceBooking model with 9 AM-6 PM default time slots - Added calendar_bookings field to booking response for tracking blocked resources
- July 20, 2025: **ENHANCED LOCATION MANAGEMENT** - Created Location model with city-specific autocomplete functionality - Implemented /api/v1/catalog/locations endpoint with type filtering (airport, hotel, attraction, restaurant, custom) - Added intelligent location selection with 13+ sample locations for Cairo and Alexandria - Built smart form behavior: city selection → location type → specific location dropdowns with autocomplete - Integrated auto-detection for transfer types (same city = within-city, different cities = inter-city)
- July 20, 2025: **COMPREHENSIVE WITHIN-CITY ROUTE EXPANSION** - Added within-city transfer routes for all major tourist destinations (Alexandria, Luxor, Aswan, Hurghada, Giza) - Implemented competitive pricing for 5 vehicle types per city (Sedan, Luxury Van, HiAce, Minivan, Van) - Expanded from 1 to 6 within-city routes covering airport transfers, hotel-to-attraction routes, and local sightseeing - Fixed tour deletion API path mismatch from /api/tours to /api/v1/tours - Established complete route coverage: 17 total routes (6 within-city + 11 inter-city)
- July 21, 2025: **WITHIN-CITY ROUTE DISPLAY ENHANCEMENT** - Fixed transport segment form to properly load within-city routes by correcting city ID parameter passing - Enhanced catalog API to display descriptive route names instead of generic city names for within-city transfers - Added SegmentTemplate description field to data model for better route identification - Updated within-city routes with meaningful descriptions: "Cairo Airport Transfer", "Alexandria Hotel to Attractions", "Luxor Hotel to Sites", "Giza Pyramids Transfer", "Hurghada Resort Transfer" - Transport segment dropdown now shows descriptive route names like "Cairo Airport Transfer (30 km)" instead of confusing "Cairo (30 km)" format
- July 21, 2025: **KANBAN-STYLE ITINERARY BUILDER IMPLEMENTATION** - Created new /itinerary/{tour_id} route with modern Kanban interface for tour planning - Implemented Trip Setup Wizard for configuring city blocks and nights allocation - Built visual timeline with swim lanes for each city block and day-specific service chips - Added drag-and-drop functionality for service components across days and cities - Created live cost sidebar with real-time pricing updates and service breakdown - Integrated Tailwind CSS and Alpine.js for modern responsive design - Added service type color coding (transport=blue, stay=green, meal=amber, entrance=purple, guide=red) - Converted tour planner template from standalone to base template inheritance for consistent sidebar navigation

## Strategic Architecture Review (July 20, 2025)

### System Health Assessment
**Overall Status**: Production-ready with modular architecture and end-to-end visibility

### Key Strengths
- **Modular but Centralized**: All modules share master tables (vehicles, prices, resources)
- **End-to-End Visibility**: Operations ↔ Sales ↔ Finance dashboards use same data
- **Role-Based UI**: Agents, managers, admins see appropriate interfaces

### Priority Action Items
1. **API Consistency**: Implement versioned REST paths (/v1/...) before external integrations
2. **Single Pricing Oracle**: Designate Enhanced Pricing Engine as final pricing authority
3. **Resource-Calendar Sync**: Flag booking conflicts when resources marked "Under Maintenance"
4. **Data Validation**: Add "validate only" mode for large CSV imports
5. **Database Optimization**: Enable WAL mode and vacuum scheduling for SQLite

### Scaling Considerations
- **Heavy Calculations**: Move competitor price scraping to background workers
- **Database Migration**: Plan PostgreSQL migration path for >1GB data or heavy concurrent reads
- **Maps Integration**: Implement Mapbox for distance/time calculations with caching
- **Client Portal**: Create read-only client interface using existing React components

### Strategic Decisions Needed
- **Conversion Workflow**: Implement "Promote/Clone" buttons between quote types
- **Pricing Hierarchy**: Establish single source of truth for pricing calculations

## User Preferences

Preferred communication style: Simple, everyday language.