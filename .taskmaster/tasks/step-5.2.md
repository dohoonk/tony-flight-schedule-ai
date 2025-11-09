# Conflict Detection

**Phase:** Background Job System
**Status:** pending
**ID:** step-5.2

## Description

Detect high-risk flights and trigger rescheduling

## Tasks

1. Create `services/conflicts/detector.ts`
2. Detect high-risk flights (score >= 61)
3. Apply escalation logic based on time before flight
4. Mark flights for rescheduling workflow

## Acceptance Criteria

- [ ] High-risk flights detected
- [ ] Escalation logic applied
- [ ] Flights marked for rescheduling

## Notes

(Add implementation notes here)
