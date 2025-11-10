# Performance Debugging Guide

## Current Issue
Flights API is taking ~2 seconds to load 6 flights, which should be instant.

## Performance Monitoring Added

### Backend Logging
Added detailed timing logs in `backend/src/api/routes/flights.ts`:
- `[Performance] Flight query took: Xms` - Time to fetch flights from database
- `[Performance] Snapshot query took: Xms` - Time to fetch weather snapshots
- `[Performance] Mapping took: Xms` - Time to map data
- `[Performance] Total request time: Xms` - Total backend processing time

### Frontend Logging
Added timing logs in `frontend/src/pages/Dashboard.tsx`:
- `[Frontend Performance] API call took: Xms` - Network + backend time
- `[Frontend Performance] setState took: Xms` - React state update time
- `[Frontend Performance] Total loadFlights took: Xms` - Total frontend time

## How to Debug

1. **Open Browser Console** - Check the frontend performance logs
2. **Check Backend Logs** - Look at terminal running the backend server
3. **Compare Times**:
   - If API call time ≈ Total request time → Backend is the bottleneck
   - If API call time << Total request time → Network latency issue
   - If setState time is high → React rendering issue

## Optimizations Already Applied

1. ✅ Removed unnecessary `routeSegments` from query
2. ✅ Changed from `include` to `select` (only fetch needed fields)
3. ✅ Parallel queries (flights + count)
4. ✅ Batch weather snapshot query (1 query instead of N)
5. ✅ Added database index on `[flightId, createdAt]`
6. ✅ Removed query logging in production

## Potential Issues to Check

### 1. Backend Not Restarted
**Fix**: Restart the backend server to pick up new code
```bash
cd backend
npm run dev
```

### 2. Database Connection Pooling
**Check**: DATABASE_URL should include connection pooling:
```
DATABASE_URL="postgresql://user:pass@host:5432/db?connection_limit=10&pool_timeout=20"
```

### 3. Network Latency
**Check**: If running locally, should be < 10ms. If using remote database, network latency could be the issue.

### 4. Database Performance
**Check**: Run this in PostgreSQL to see query performance:
```sql
EXPLAIN ANALYZE 
SELECT f.*, s.name, i.name 
FROM "Flight" f 
LEFT JOIN "Student" s ON f."studentId" = s.id 
LEFT JOIN "Instructor" i ON f."instructorId" = i.id 
LIMIT 6;
```

### 5. Cold Start
**First request** after server restart might be slower due to:
- Prisma client initialization
- Database connection establishment
- Query plan caching

## Expected Performance

With 6 flights:
- **Database queries**: < 50ms
- **Backend processing**: < 100ms
- **Network (local)**: < 10ms
- **Frontend processing**: < 50ms
- **Total**: < 200ms

## Next Steps

1. Restart backend server
2. Check console logs for timing breakdown
3. If still slow, check database query performance
4. Consider adding connection pooling to DATABASE_URL
5. Check if there are any blocking operations in the request pipeline

