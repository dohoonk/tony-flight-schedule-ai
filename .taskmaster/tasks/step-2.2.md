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

- [ ] OWM service fetches data successfully
- [ ] Caching implemented with TTL
- [ ] All required fields extracted
- [ ] Error handling implemented

## Notes

(Add implementation notes here)
