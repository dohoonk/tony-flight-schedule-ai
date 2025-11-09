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

- [ ] Complete evaluation workflow works
- [ ] 24-hour window enforced
- [ ] Idempotency ensured
- [ ] Integration tests passing

## Notes

(Add implementation notes here)
