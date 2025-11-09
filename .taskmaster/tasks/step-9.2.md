# Flight Endpoints

**Phase:** REST API Endpoints
**Status:** pending
**ID:** step-9.2

## Description

Create CRUD endpoints for flights

## Tasks

1. GET /api/flights - List flights (with filters)
2. GET /api/flights/:id - Get flight details
3. POST /api/flights - Create flight
4. PUT /api/flights/:id - Update flight
5. DELETE /api/flights/:id - Cancel flight
6. Test all endpoints

## Acceptance Criteria

- [x] All endpoints implemented
- [x] Tests passing
- [x] Error handling implemented

## Notes

✅ **Implementation Complete**

- Created `api/routes/flights.ts` with all CRUD endpoints
- GET /api/flights - List with filters (studentId, instructorId, status, date range)
- GET /api/flights/:id - Get flight details with relations
- POST /api/flights - Create flight (admin/instructor only)
- PUT /api/flights/:id - Update flight (admin/instructor only)
- DELETE /api/flights/:id - Cancel flight (admin/instructor only)
- Role-based filtering and access control
- Comprehensive error handling
- All acceptance criteria met ✅
