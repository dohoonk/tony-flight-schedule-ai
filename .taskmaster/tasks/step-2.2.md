# OpenWeatherMap OneCall Integration

**Phase:** Weather API Integration
**Status:** pending
**ID:** step-2.2

## Description

Integrate OpenWeatherMap for corridor weather data

## Tasks

1. Create `services/weather/openweather.service.ts`
2. Fetch weather for lat/lon coordinates
3. Extract temperature, dewpoint, cloud cover, visibility
4. Implement coordinate-hour caching (TTL 90 min)
5. Test with sample coordinates

## Acceptance Criteria

- [x] OWM service fetches data successfully
- [x] Caching implemented with TTL
- [x] All required fields extracted
- [x] Error handling implemented

## Notes

✅ **Implementation Complete**

- Created `services/weather/openweather.service.ts` using OpenWeatherMap OneCall API 3.0
- Implemented coordinate-based weather fetching for flight corridors
- Extracted all required fields: temperature, dewpoint (calculated), cloud cover, visibility, wind
- Integrated Redis caching with coordinate-hour granularity (90-minute TTL)
- Implemented batch fetching for multiple waypoints
- Added forecast support for future time windows
- Error handling for 401 (invalid API key), 429 (rate limits), 400 (invalid coordinates)
- Created test script: `npm run test:openweather <LAT> <LON>`
- Unit conversions: m/s to knots (wind), meters to statute miles (visibility)
- Dewpoint calculation using Magnus formula approximation

**API Used:** OpenWeatherMap OneCall API 3.0
- Requires API key (free tier available)
- Provides current weather and hourly forecasts
- Supports lat/lon coordinates for flight corridors
