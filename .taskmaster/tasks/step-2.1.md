# METAR/TAF Service Integration

**Phase:** Weather API Integration
**Status:** pending
**ID:** step-2.1

## Description

Create METAR/TAF service to fetch airport weather data

## Tasks

1. Create `services/weather/metar.service.ts`
2. Integrate AVWX or CheckWX API
3. Parse METAR data (ceiling, visibility, wind, thunderstorms)
4. Handle TAF forecasts
5. Test with sample airport codes

## Acceptance Criteria

- [x] METAR service fetches data successfully
- [x] All weather fields parsed correctly
- [x] TAF forecasts handled
- [x] Error handling implemented

## Notes

✅ **Implementation Complete**

- Created `services/weather/metar.service.ts` using AVWX API
- Implemented METAR parsing for ceiling, visibility, wind, temperature, dewpoint
- Implemented TAF forecast parsing with time windows
- Added thunderstorm and icing detection
- Error handling for 404, 429 (rate limits), and network errors
- Created test script: `npm run test:metar <ICAO_CODE>`
- Unit conversions: meters to feet (ceiling), m/s to knots (wind), meters to statute miles (visibility)

**API Used:** AVWX REST API (https://avwx.rest/)
- Free tier available (limited requests)
- Supports both METAR and TAF
- Returns structured JSON data
