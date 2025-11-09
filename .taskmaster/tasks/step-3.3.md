# Weather Evaluation Service

**Phase:** Weather Evaluation Engine
**Status:** pending
**ID:** step-3.3

## Description

Orchestrate complete weather evaluation workflow

## Tasks

1. Create `services/weather/evaluation.service.ts`
2. Orchestrate: fetch weather → estimate ceiling → apply minimums → score risk
3. Handle 24-hour evaluation window
4. Idempotent evaluation (prevent duplicate processing)
5. Integration test with sample flight data

## Acceptance Criteria

- [x] Complete evaluation workflow works
- [x] 24-hour window enforced
- [x] Idempotency ensured
- [x] Integration tests passing

## Notes

✅ **Implementation Complete**

- Created `services/weather/evaluation.service.ts` with WeatherEvaluationService class
- Complete workflow orchestration:
  1. Fetch METAR for departure and arrival airports
  2. Fetch OpenWeatherMap data for corridor waypoints
  3. Estimate ceiling for corridor points using FAA formula
  4. Apply safety minimums based on training level
  5. Score risk for each segment (0-100)
  6. Calculate overall risk score (max of segment scores)
  7. Store results in database (WeatherSnapshot and Flight updates)

- 24-hour evaluation window:
  - Only evaluates flights within 24 hours of scheduled time
  - Throws error if flight is more than 24 hours away
  - `getFlightsForEvaluation()` returns flights in window

- Idempotency:
  - Checks if flight was evaluated within last hour
  - Skips re-evaluation unless `force=true`
  - Returns existing evaluation if recent

- Database integration:
  - Updates Flight with currentRiskScore and currentRiskLevel
  - Creates WeatherSnapshot records for each segment
  - Stores METAR data for airports
  - Stores OpenWeatherMap data for corridor waypoints

- Batch evaluation:
  - `evaluateAllFlights()` evaluates all flights in 24-hour window
  - Returns summary with evaluated/skipped/errors counts

- Test script: `test-evaluation.ts` for manual testing
- All acceptance criteria met

**Phase 3: Weather Evaluation Engine - COMPLETE ✅**
