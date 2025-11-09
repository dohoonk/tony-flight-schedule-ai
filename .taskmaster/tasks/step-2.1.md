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

- [ ] METAR service fetches data successfully
- [ ] All weather fields parsed correctly
- [ ] TAF forecasts handled
- [ ] Error handling implemented

## Notes

(Add implementation notes here)
