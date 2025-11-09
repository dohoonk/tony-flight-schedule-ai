# Corridor Ceiling Estimation

**Phase:** Weather API Integration
**Status:** pending
**ID:** step-2.3

## Description

Implement FAA ceiling estimation formula for flight corridors

## Tasks

1. Create `services/weather/ceiling-estimator.ts`
2. Implement FAA formula: `(Temp_C - Dewpoint_C) * 400`
3. Handle edge cases (negative values, missing data)
4. Unit tests for calculation accuracy

## Acceptance Criteria

- [ ] Formula implemented correctly
- [ ] Edge cases handled
- [ ] Unit tests passing
- [ ] Documentation added

## Notes

(Add implementation notes here)
