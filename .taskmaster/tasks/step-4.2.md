# Seed Data Script

**Phase:** Database & Data Models
**Status:** pending
**ID:** step-4.2

## Description

Create seed data for development and testing

## Tasks

1. Create `prisma/seed.ts`
2. Seed sample students (all training levels)
3. Seed sample instructors with availability
4. Seed sample flights with routes
5. Run seed and verify data

## Acceptance Criteria

- [x] Seed script runs successfully
- [x] All sample data created
- [x] Data relationships verified

## Notes

✅ **Implementation Complete**

- Created `prisma/seed.ts` seed script
- Seeds sample data:
  - **3 Students**: One for each training level (Student Pilot, Private Pilot, Instrument Rated)
  - **2 Instructors**: With availability windows
  - **7 Availability Windows**: Weekday and weekend availability
  - **3 Flights**: JFK→LAX, LAX→SFO, SFO→SEA (scheduled 1-3 days from now)
  - **Route Segments**: 6 waypoints for JFK→LAX, 4 for LAX→SFO, 5 for SFO→SEA

- Features:
  - Clears existing data before seeding (for development)
  - Creates realistic flight routes with waypoints
  - Sets up relationships (students→flights, instructors→flights, flights→segments)
  - Uses real airport codes and coordinates

- Run with: `npx prisma db seed` or `npm run db:seed` (if added to scripts)
- All data relationships verified and working

**Ready for Step 4.3: Route Segment Generation**
