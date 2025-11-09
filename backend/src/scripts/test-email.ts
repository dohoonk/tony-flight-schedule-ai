/**
 * Test script for Email Service
 * 
 * Tests SendGrid email sending functionality.
 * 
 * Run with: npx tsx src/scripts/test-email.ts <recipient-email>
 * 
 * Note: Requires SENDGRID_API_KEY and SENDGRID_FROM_EMAIL configured.
 */

import { emailService } from '../services/notifications/email.service';

async function testEmail() {
  const recipientEmail = process.argv[2];

  if (!recipientEmail) {
    console.error('\n❌ Error: Recipient email required');
    console.log('Usage: npx tsx src/scripts/test-email.ts <recipient-email>');
    process.exit(1);
  }

  console.log('\n🧪 Testing Email Service...\n');
  console.log(`Recipient: ${recipientEmail}\n`);

  try {
    // Test 1: Weather Conflict Notification
    console.log('📧 Test 1: Weather Conflict Notification...');
    const messageId1 = await emailService.sendWeatherConflictToStudent(
      recipientEmail,
      'Test Student',
      'test-flight-001',
      {
        scheduledDate: new Date('2024-12-15T10:00:00Z'),
        departureLocation: 'KJFK',
        arrivalLocation: 'KLAX',
        riskScore: 85,
        riskLevel: 'HIGH_RISK',
      },
      true
    );

    if (messageId1) {
      console.log(`   ✅ Email sent: ${messageId1}\n`);
    } else {
      console.log(`   ⚠️  Email failed (may be expected if SendGrid not configured)\n`);
    }

    // Test 2: Reschedule Options Ready
    console.log('📧 Test 2: Reschedule Options Ready...');
    const messageId2 = await emailService.sendRescheduleOptionsReady(
      recipientEmail,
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
      console.log(`   ✅ Email sent: ${messageId2}\n`);
    } else {
      console.log(`   ⚠️  Email failed\n`);
    }

    // Test 3: Reschedule Confirmed
    console.log('📧 Test 3: Reschedule Confirmed...');
    const messageId3 = await emailService.sendRescheduleConfirmed(
      recipientEmail,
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
      console.log(`   ✅ Email sent: ${messageId3}\n`);
    } else {
      console.log(`   ⚠️  Email failed\n`);
    }

    console.log('✅ Email service tests completed!\n');
    console.log('💡 Note: If emails failed, verify SendGrid configuration:');
    console.log('   - SENDGRID_API_KEY');
    console.log('   - SENDGRID_FROM_EMAIL\n');
  } catch (error) {
    console.error('\n❌ Email test failed:');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

testEmail();

