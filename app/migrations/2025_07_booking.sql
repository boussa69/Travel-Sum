-- Migration: Add booking system to TravelSum
-- Date: July 20, 2025
-- Purpose: Enhance quotes with booking workflow and resource assignment

-- Check if accepted_at column exists in quote table, add if missing
-- SQLite doesn't support IF NOT EXISTS for ALTER TABLE, so we'll use a safer approach

-- First, let's add the accepted_at column only if it doesn't exist
-- We'll create a simple script that checks the schema first