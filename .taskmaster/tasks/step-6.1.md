# AWS SNS Setup

**Phase:** PubSub Messaging (AWS SNS/SQS)
**Status:** pending
**ID:** step-6.1

## Description

Set up AWS SNS for event publishing

## Tasks

1. Create `services/messaging/sns.service.ts`
2. Configure SNS client with AWS SDK
3. Create topic for flight events
4. Test topic creation and publishing

## Acceptance Criteria

- [x] SNS client configured
- [x] Topic created
- [x] Publishing works

## Notes

✅ **Implementation Complete**

- Created `services/messaging/sns.service.ts` with SNSService class
- SNS client configuration:
  - Uses AWS SDK v3 (@aws-sdk/client-sns)
  - Configures region and credentials from environment
  - Supports existing topic ARN or auto-creation

- Topic management:
  - `getOrCreateTopic()` - Gets existing topic or creates new one
  - Handles ResourceAlreadyExistsException gracefully
  - Constructs topic ARN if needed
  - Stores topic ARN for reuse

- Message publishing:
  - `publish()` - Publishes messages to topic
  - Supports JSON objects or strings
  - Optional message attributes for filtering
  - Returns message ID on success

- Test script: `test-sns.ts`
  - Tests topic creation
  - Tests message publishing
  - Tests message attributes

- All acceptance criteria met ✅

**Ready for Step 6.2: Event Publishing**
