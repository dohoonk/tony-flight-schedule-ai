# Reschedule Option Generator

**Phase:** AI Rescheduling Service
**Status:** pending
**ID:** step-7.2

## Description

Generate 3 AI-powered reschedule options

## Tasks

1. Create `services/rescheduling/ai-generator.ts`
2. Query instructor availability
3. Generate 3 candidate reschedule times
4. Consider training level requirements
5. Check weather minimums at new times
6. Use AI to provide reasoning for each option

## Acceptance Criteria

- [x] 3 valid options generated
- [x] AI reasoning provided
- [x] All constraints considered

## Notes

✅ **Implementation Complete**

- Created `services/rescheduling/ai-generator.ts` with RescheduleOptionGenerator class
- Option generation workflow:
  1. Fetches flight details with student and instructor info
  2. Queries instructor availability windows
  3. Generates candidate time slots (2-hour blocks)
  4. Checks for conflicts with existing flights
  5. Estimates weather risk for each slot
  6. Uses AI to generate 3 optimal options with reasoning

- Features:
  - `generateOptions()` - Main method to generate reschedule options
  - `getAvailableTimeSlots()` - Queries instructor availability
  - `estimateWeatherRisk()` - Estimates weather risk for future slots
  - Considers recurring and one-time availability windows
  - Filters out conflicting time slots

- Constraints considered:
  - Instructor availability (recurring and specific dates)
  - Existing flight conflicts
  - Training level requirements (passed to AI)
  - Weather conditions (estimated for future dates)
  - Time preferences (sooner rather than later)

- AI integration:
  - Uses OpenAI to generate optimal options
  - Provides reasoning for each option
  - Prioritizes options (1 = best, 3 = alternative)
  - Enriches options with estimated risk scores

- All acceptance criteria met ✅

**Ready for Step 7.3: Reschedule Service**
