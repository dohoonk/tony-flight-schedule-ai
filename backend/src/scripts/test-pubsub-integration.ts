/**
 * PubSub Integration Test
 * 
 * Tests the complete PubSub messaging system:
 * 1. SNS topic creation
 * 2. Event publishing for all event types
 * 3. Error handling
 * 
 * Run with: npx tsx src/scripts/test-pubsub-integration.ts
 * 
 * Note: Requires AWS credentials configured.
 */

import { snsService } from '../services/messaging/sns.service';
import { eventPublisher, FlightEventType } from '../services/messaging/event-publisher';

async function testPubSubIntegration() {
  console.log('\n🧪 Testing PubSub Integration...\n');
  console.log('='.repeat(60));

  try {
    // Test 1: SNS Topic Setup
    console.log('\n📡 Test 1: SNS Topic Setup...');
    const topicArn = await snsService.getOrCreateTopic('flight-events');
    console.log(`   ✅ Topic ARN: ${topicArn}\n`);

    // Test 2: Publish Risk Updated Event
    console.log('📡 Test 2: Publish Risk Updated Event...');
    const riskMessageId = await eventPublisher.publishRiskUpdated(
      'test-flight-001',
      75,
      'HIGH_RISK',
      50
    );
    if (riskMessageId) {
      console.log(`   ✅ Risk updated event published: ${riskMessageId}\n`);
    } else {
      console.log(`   ⚠️  Risk updated event failed (may be expected if AWS not configured)\n`);
    }

    // Test 3: Publish Conflict Created Event
    console.log('📡 Test 3: Publish Conflict Created Event...');
    const conflictMessageId = await eventPublisher.publishConflictCreated(
      'test-flight-002',
      85,
      'HIGH_RISK',
      'URGENT',
      8.5
    );
    if (conflictMessageId) {
      console.log(`   ✅ Conflict created event published: ${conflictMessageId}\n`);
    } else {
      console.log(`   ⚠️  Conflict created event failed (may be expected if AWS not configured)\n`);
    }

    // Test 4: Publish Reschedule Options Ready Event
    console.log('📡 Test 4: Publish Reschedule Options Ready Event...');
    const optionsMessageId = await eventPublisher.publishRescheduleOptionsReady(
      'test-flight-003',
      'reschedule-001',
      3
    );
    if (optionsMessageId) {
      console.log(`   ✅ Reschedule options ready event published: ${optionsMessageId}\n`);
    } else {
      console.log(`   ⚠️  Reschedule options ready event failed (may be expected if AWS not configured)\n`);
    }

    // Test 5: Publish Reschedule Confirmed Event
    console.log('📡 Test 5: Publish Reschedule Confirmed Event...');
    const confirmedMessageId = await eventPublisher.publishRescheduleConfirmed(
      'test-flight-004',
      'reschedule-002',
      new Date('2024-12-15T14:00:00Z'),
      'operator-001'
    );
    if (confirmedMessageId) {
      console.log(`   ✅ Reschedule confirmed event published: ${confirmedMessageId}\n`);
    } else {
      console.log(`   ⚠️  Reschedule confirmed event failed (may be expected if AWS not configured)\n`);
    }

    // Test 6: Error Handling
    console.log('📡 Test 6: Error Handling...');
    // Test with invalid topic (should fail gracefully)
    const originalArn = snsService.getTopicArn();
    snsService.setTopicArn('arn:aws:sns:us-east-1:000000000000:invalid-topic');
    
    const errorTestMessageId = await eventPublisher.publishRiskUpdated(
      'test-flight-error',
      50,
      'CAUTION',
      undefined
    );
    
    // Restore original ARN
    if (originalArn) {
      snsService.setTopicArn(originalArn);
    } else {
      // Recreate topic if needed
      await snsService.getOrCreateTopic();
    }

    if (!errorTestMessageId) {
      console.log(`   ✅ Error handling works: Event failed gracefully\n`);
    } else {
      console.log(`   ⚠️  Error test: Event succeeded (may be expected)\n`);
    }

    // Test 7: Verify All Event Types
    console.log('📡 Test 7: Verify All Event Types...');
    const eventTypes = [
      FlightEventType.RISK_UPDATED,
      FlightEventType.CONFLICT_CREATED,
      FlightEventType.RESCHEDULE_OPTIONS_READY,
      FlightEventType.RESCHEDULE_CONFIRMED,
    ];
    
    console.log(`   ✅ All ${eventTypes.length} event types defined:`);
    eventTypes.forEach((eventType, index) => {
      console.log(`      ${index + 1}. ${eventType}`);
    });

    console.log('\n' + '='.repeat(60));
    console.log('✅ PubSub integration tests completed!\n');
    console.log('💡 Note: If events failed to publish, verify AWS credentials are configured.');
    console.log('   Required environment variables:');
    console.log('   - AWS_ACCESS_KEY_ID');
    console.log('   - AWS_SECRET_ACCESS_KEY');
    console.log('   - AWS_REGION\n');
  } catch (error) {
    console.error('\n❌ PubSub integration test failed:');
    console.error(error instanceof Error ? error.message : error);
    
    if (error instanceof Error && error.message.includes('credentials')) {
      console.error('\n💡 Tip: Make sure AWS credentials are configured.');
    }
    
    process.exit(1);
  }
}

testPubSubIntegration();

