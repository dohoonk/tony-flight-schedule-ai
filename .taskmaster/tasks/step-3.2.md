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

- [ ] Scoring algorithm implemented
- [ ] Risk tiers correctly assigned
- [ ] Unit tests passing

## Notes

(Add implementation notes here)
