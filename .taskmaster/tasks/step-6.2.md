# Event Publishing

**Phase:** PubSub Messaging (AWS SNS/SQS)
**Status:** pending
**ID:** step-6.2

## Description

Implement event publishing for all flight events

## Tasks

1. Create `services/messaging/event-publisher.ts`
2. Implement events: flights.risk.updated, flights.conflict.created, reschedule.options.ready, reschedule.confirmed
3. Publish events from weather job and API endpoints

## Acceptance Criteria

- [ ] All events implemented
- [ ] Events published correctly
- [ ] Integration with services complete

## Notes

(Add implementation notes here)
