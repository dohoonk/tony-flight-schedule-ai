/**
 * Test script for AWS SNS Service
 * 
 * Tests SNS topic creation and message publishing.
 * 
 * Run with: npx tsx src/scripts/test-sns.ts
 * 
 * Note: Requires AWS credentials configured.
 */

import { snsService } from '../services/messaging/sns.service';

async function testSNS() {
  console.log('\n🧪 Testing AWS SNS Service...\n');

  try {
    // Test 1: Get or create topic
    console.log('📡 Test 1: Get or create topic...');
    const topicArn = await snsService.getOrCreateTopic('flight-events');
    console.log(`   ✅ Topic ARN: ${topicArn}\n`);

    // Test 2: Publish a test message
    console.log('📡 Test 2: Publish test message...');
    const testMessage = {
      eventType: 'test',
      timestamp: new Date().toISOString(),
      data: {
        message: 'This is a test message from the SNS service',
      },
    };

    const messageId = await snsService.publish(
      'Test Event',
      testMessage
    );
    console.log(`   ✅ Message published: ${messageId}\n`);

    // Test 3: Publish with attributes
    console.log('📡 Test 3: Publish with message attributes...');
    const messageWithAttributes = {
      eventType: 'flights.risk.updated',
      flightId: 'test-flight-123',
      riskScore: 75,
      riskLevel: 'HIGH_RISK',
      timestamp: new Date().toISOString(),
    };

    const messageId2 = await snsService.publish(
      'Flight Risk Updated',
      messageWithAttributes,
      {
        eventType: {
          DataType: 'String',
          StringValue: 'flights.risk.updated',
        },
        flightId: {
          DataType: 'String',
          StringValue: 'test-flight-123',
        },
      }
    );
    console.log(`   ✅ Message with attributes published: ${messageId2}\n`);

    console.log('✅ All SNS tests passed!\n');
  } catch (error) {
    console.error('\n❌ SNS test failed:');
    console.error(error instanceof Error ? error.message : error);
    
    if (error instanceof Error && error.message.includes('credentials')) {
      console.error('\n💡 Tip: Make sure AWS credentials are configured:');
      console.error('   - AWS_ACCESS_KEY_ID');
      console.error('   - AWS_SECRET_ACCESS_KEY');
      console.error('   - AWS_REGION');
    }
    
    process.exit(1);
  }
}

testSNS();

