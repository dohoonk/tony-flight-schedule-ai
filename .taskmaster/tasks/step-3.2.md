# Risk Scoring System

**Phase:** Weather Evaluation Engine
**Status:** pending
**ID:** step-3.2

## Description

Implement risk scoring algorithm (0-100)

## Tasks

1. Create `services/weather/risk-scorer.ts`
2. Score each segment (departure, corridor points, arrival) 0-100
3. Overall score = max(segment scores)
4. Risk tiers: 0-25 (Safe), 26-60 (Caution), 61+ (High Risk)
5. Unit tests for scoring logic

## Acceptance Criteria

- [x] Scoring algorithm implemented
- [x] Risk tiers correctly assigned
- [x] Unit tests passing

## Notes

✅ **Implementation Complete**

- Created `services/weather/risk-scorer.ts` with RiskScorer class
- Scoring algorithm:
  - **0-25 (Safe)**: All conditions meet minimums, minor risk factors may add up to 25 points
  - **26-60 (Caution)**: Conditions below minimums, moderate violations
  - **61-100 (High Risk)**: Severe violations or hard blocks (thunderstorms/icing = 100)
- Segment scoring:
  - Scores each segment (departure, corridor points, arrival) 0-100
  - Considers visibility, ceiling, wind speed, wind gusts
  - Hard blocks (thunderstorms/icing) = immediate 100 score
  - Severity-based scoring for violations
- Overall scoring:
  - Overall score = max(segment scores) - worst segment determines risk
  - Combines factors from all segments
- Features:
  - `scoreSegment()` - Score individual weather segment
  - `scoreOverall()` - Calculate overall risk from multiple segments
  - `getRiskTier()` - Get tier from score
  - `getRiskTierLabel()` - Get display label for tier
- Unit tests: 17 tests, all passing
- Handles edge cases: missing data, unlimited ceiling, severity calculations

**Ready for Step 3.3: Weather Evaluation Service**
