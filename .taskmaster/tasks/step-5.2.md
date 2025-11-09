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

- [x] High-risk flights detected
- [x] Escalation logic applied
- [x] Flights marked for rescheduling

## Notes

✅ **Implementation Complete**

- Created `services/conflicts/detector.ts` with ConflictDetector class
- Conflict detection:
  - Detects flights with risk score >= 61 (High Risk)
  - Only considers flights in 24-hour window
  - Returns detailed conflict information

- Escalation logic (based on hours until flight):
  - **> 24h**: MONITOR - Dashboard display only
  - **12-24h**: HIGH - Notify student + instructor, generate reschedule options
  - **< 12h**: URGENT - Urgent notification
  - **< 2h**: CRITICAL - Auto-cancel (unless instructor overrides)

- Features:
  - `detectConflicts()` - Find all high-risk flights
  - `getEscalationLevel()` - Determine escalation level
  - `requiresAction()` - Check if immediate action needed
  - `markForRescheduling()` - Mark flight for rescheduling workflow
  - `processConflicts()` - Process all conflicts and mark for rescheduling
  - `getFlightConflict()` - Get conflict info for specific flight

- All acceptance criteria met ✅

**Ready for Step 5.3: Job Scheduler**
