# Route Segment Generation

**Phase:** Database & Data Models
**Status:** pending
**ID:** step-4.3

## Description

Generate waypoints along flight corridors

## Tasks

1. Create `services/routes/route-generator.ts`
2. Generate 5-15 waypoints along flight corridor
3. Store in `route_segments` table
4. Test with sample departure/arrival coordinates

## Acceptance Criteria

- [x] Waypoints generated correctly
- [x] Stored in database
- [x] Tests passing

## Notes

✅ **Implementation Complete**

- Created `services/routes/route-generator.ts` with RouteGenerator class
- Waypoint generation:
  - Generates 5-15 waypoints along great circle route
  - Auto-calculates number based on distance (~1 waypoint per 200-300 km)
  - Uses spherical linear interpolation (slerp) for accurate great circle paths
  - Always includes departure and arrival points

- Features:
  - `generateWaypoints()` - Generate waypoints between two coordinates
  - `generateAndStoreRouteSegments()` - Generate and store in database
  - `generateRouteForFlight()` - Generate route for existing flight
  - Automatically deletes existing segments before creating new ones

- Database integration:
  - Stores waypoints in `route_segments` table
  - Maintains sequence order
  - Links to flight via flightId

- Test script: `test-route-generator.ts`
  - Tests long routes (JFK→LAX: 15 waypoints)
  - Tests short routes (LAX→SFO: 5 waypoints)
  - Tests custom waypoint counts
  - Verifies waypoint count range (5-15)
  - Verifies departure/arrival points match

- All tests passing ✅

**Ready for Step 4.4: Database Test**
