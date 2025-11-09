/**
 * Test script for SMS Service
 * 
 * Tests Twilio SMS sending functionality.
 * 
 * Run with: npx tsx src/scripts/test-sms.ts <phone-number>
 * 
 * Note: Requires Twilio credentials configured.
 * Phone number must be in E.164 format: +1234567890
 */

import { smsService } from '../services/notifications/sms.service';

async function testSMS() {
  const phoneNumber = process.argv[2];

  if (!phoneNumber) {
    console.error('\n❌ Error: Phone number required');
    console.log('Usage: npx tsx src/scripts/test-sms.ts <phone-number>');
    console.log('Phone number must be in E.164 format: +1234567890');
    process.exit(1);
  }

  console.log('\n🧪 Testing SMS Service...\n');
  console.log(`Recipient: ${phoneNumber}\n`);

  try {
    // Test 1: Weather Conflict SMS
    console.log('📱 Test 1: Weather Conflict SMS...');
    const messageId1 = await smsService.sendWeatherConflictSMS(
      phoneNumber,
      'Test Student',
      'test-flight-001',
      {
        scheduledDate: new Date('2024-12-15T10:00:00Z'),
        departureLocation: 'KJFK',
        arrivalLocation: 'KLAX',
        riskScore: 85,
        riskLevel: 'HIGH_RISK',
      }
    );

    if (messageId1) {
      console.log(`   ✅ SMS sent: ${messageId1}\n`);
    } else {
      console.log(`   ⚠️  SMS failed (may be expected if Twilio not configured)\n`);
    }

    // Test 2: Reschedule Options Ready
    console.log('📱 Test 2: Reschedule Options Ready SMS...');
    const messageId2 = await smsService.sendRescheduleOptionsReadySMS(
      phoneNumber,
      'Test Student',
      'student',
      'test-flight-002',
      {
        originalDate: new Date('2024-12-15T10:00:00Z'),
        departureLocation: 'KJFK',
        arrivalLocation: 'KLAX',
        optionCount: 3,
      }
    );

    if (messageId2) {
      console.log(`   ✅ SMS sent: ${messageId2}\n`);
    } else {
      console.log(`   ⚠️  SMS failed\n`);
    }

    // Test 3: Reschedule Confirmed
    console.log('📱 Test 3: Reschedule Confirmed SMS...');
    const messageId3 = await smsService.sendRescheduleConfirmedSMS(
      phoneNumber,
      'Test Student',
      'student',
      'test-flight-003',
      {
        originalDate: new Date('2024-12-15T10:00:00Z'),
        newDate: new Date('2024-12-16T09:00:00Z'),
        departureLocation: 'KJFK',
        arrivalLocation: 'KLAX',
      }
    );

    if (messageId3) {
      console.log(`   ✅ SMS sent: ${messageId3}\n`);
    } else {
      console.log(`   ⚠️  SMS failed\n`);
    }

    // Test 4: Urgent Notification
    console.log('📱 Test 4: Urgent Notification SMS...');
    const messageId4 = await smsService.sendUrgentNotification(
      phoneNumber,
      'Test Student',
      'student',
      'test-flight-004',
      {
        scheduledDate: new Date('2024-12-15T10:00:00Z'),
        departureLocation: 'KJFK',
        arrivalLocation: 'KLAX',
        riskScore: 90,
        hoursUntilFlight: 8.5,
      }
    );

    if (messageId4) {
      console.log(`   ✅ SMS sent: ${messageId4}\n`);
    } else {
      console.log(`   ⚠️  SMS failed\n`);
    }

    console.log('✅ SMS service tests completed!\n');
    console.log('💡 Note: If SMS failed, verify Twilio configuration:');
    console.log('   - TWILIO_ACCOUNT_SID');
    console.log('   - TWILIO_AUTH_TOKEN');
    console.log('   - TWILIO_PHONE_NUMBER\n');
  } catch (error) {
    console.error('\n❌ SMS test failed:');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

testSMS();

