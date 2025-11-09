/**
 * Comprehensive Notification System Test
 * 
 * Tests the complete notification system:
 * 1. Email notifications
 * 2. SMS notifications
 * 3. Notification orchestrator escalation logic
 * 4. Database logging
 * 
 * Run with: npx tsx src/scripts/test-notifications.ts
 * 
 * Note: Requires SendGrid and Twilio configured for full testing.
 */

import { emailService } from '../services/notifications/email.service';
import { smsService } from '../services/notifications/sms.service';
import { NotificationOrchestrator } from '../services/notifications/orchestrator';
import { ConflictDetector } from '../services/conflicts/detector';
import prisma from '../config/database';

async function testNotifications() {
  console.log('\n🧪 Testing Notification System...\n');
  console.log('='.repeat(60));

  try {
    // Test 1: Email Service
    console.log('\n📧 Test 1: Email Service...');
    const testEmail = 'test@example.com';
    
    const emailId1 = await emailService.sendWeatherConflictToStudent(
      testEmail,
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
    
    if (emailId1) {
      console.log(`   ✅ Weather conflict email sent: ${emailId1}`);
    } else {
      console.log(`   ⚠️  Email failed (may be expected if SendGrid not configured)`);
    }

    // Test 2: SMS Service
    console.log('\n📱 Test 2: SMS Service...');
    const testPhone = '+1234567890'; // Replace with test number
    
    const smsId1 = await smsService.sendWeatherConflictSMS(
      testPhone,
      'Test Student',
      'test-flight-002',
      {
        scheduledDate: new Date('2024-12-15T10:00:00Z'),
        departureLocation: 'KJFK',
        arrivalLocation: 'KLAX',
        riskScore: 85,
        riskLevel: 'HIGH_RISK',
      }
    );
    
    if (smsId1) {
      console.log(`   ✅ Weather conflict SMS sent: ${smsId1}`);
    } else {
      console.log(`   ⚠️  SMS failed (may be expected if Twilio not configured)`);
    }

    // Test 3: Notification Logging
    console.log('\n📊 Test 3: Notification Logging...');
    const notificationCount = await prisma.notification.count();
    console.log(`   ✅ Total notifications in database: ${notificationCount}`);
    
    if (notificationCount > 0) {
      const recentNotifications = await prisma.notification.findMany({
        take: 5,
        orderBy: { sentAt: 'desc' },
        select: {
          type: true,
          recipientType: true,
          status: true,
          sentAt: true,
        },
      });
      
      console.log(`\n   Recent Notifications:`);
      recentNotifications.forEach((notif, index) => {
        console.log(`   ${index + 1}. ${notif.type} (${notif.recipientType}): ${notif.status} at ${notif.sentAt.toISOString()}`);
      });
    }

    // Test 4: Escalation Logic
    console.log('\n⏰ Test 4: Escalation Logic...');
    
    // Test different escalation levels
    const testConflicts = [
      {
        flightId: 'test-flight-25h',
        riskScore: 70,
        riskLevel: 'HIGH_RISK',
        hoursUntilFlight: 25,
        escalationLevel: 'MONITOR',
        requiresAction: false,
        flight: {
          studentName: 'Test Student',
          instructorName: 'Test Instructor',
          scheduledDate: new Date(Date.now() + 25 * 60 * 60 * 1000),
          departureLocation: 'KJFK',
          arrivalLocation: 'KLAX',
        },
      },
      {
        flightId: 'test-flight-18h',
        riskScore: 75,
        riskLevel: 'HIGH_RISK',
        hoursUntilFlight: 18,
        escalationLevel: 'HIGH',
        requiresAction: true,
        flight: {
          studentName: 'Test Student',
          instructorName: 'Test Instructor',
          scheduledDate: new Date(Date.now() + 18 * 60 * 60 * 1000),
          departureLocation: 'KJFK',
          arrivalLocation: 'KLAX',
        },
      },
      {
        flightId: 'test-flight-8h',
        riskScore: 85,
        riskLevel: 'HIGH_RISK',
        hoursUntilFlight: 8,
        escalationLevel: 'URGENT',
        requiresAction: true,
        flight: {
          studentName: 'Test Student',
          instructorName: 'Test Instructor',
          scheduledDate: new Date(Date.now() + 8 * 60 * 60 * 1000),
          departureLocation: 'KJFK',
          arrivalLocation: 'KLAX',
        },
      },
      {
        flightId: 'test-flight-1h',
        riskScore: 95,
        riskLevel: 'HIGH_RISK',
        hoursUntilFlight: 1,
        escalationLevel: 'CRITICAL',
        requiresAction: true,
        flight: {
          studentName: 'Test Student',
          instructorName: 'Test Instructor',
          scheduledDate: new Date(Date.now() + 1 * 60 * 60 * 1000),
          departureLocation: 'KJFK',
          arrivalLocation: 'KLAX',
        },
      },
    ];

    console.log(`   Testing ${testConflicts.length} escalation scenarios:\n`);
    
    for (const conflict of testConflicts) {
      console.log(`   ${conflict.escalationLevel} (${conflict.hoursUntilFlight}h):`);
      
      try {
        const result = await NotificationOrchestrator.processConflictNotifications(conflict);
        console.log(`      Emails: ${result.emailsSent}, SMS: ${result.smsSent}, Options: ${result.rescheduleOptionsGenerated ? 'Yes' : 'No'}`);
      } catch (error) {
        console.log(`      ⚠️  Error: ${error instanceof Error ? error.message : 'Unknown'}`);
      }
    }

    // Test 5: Process All Conflicts
    console.log('\n🔄 Test 5: Process All Conflicts...');
    try {
      const summary = await NotificationOrchestrator.processAllConflicts(61);
      console.log(`   ✅ Processed ${summary.totalConflicts} conflicts`);
      console.log(`      Emails sent: ${summary.totalEmailsSent}`);
      console.log(`      SMS sent: ${summary.totalSmsSent}`);
      console.log(`      Reschedule options generated: ${summary.rescheduleOptionsGenerated}`);
    } catch (error) {
      console.log(`   ⚠️  Error: ${error instanceof Error ? error.message : 'Unknown'}`);
    }

    // Test 6: Verify Notification Types
    console.log('\n📋 Test 6: Verify Notification Types...');
    const notificationTypes = await prisma.notification.groupBy({
      by: ['type'],
      _count: {
        type: true,
      },
    });
    
    console.log(`   ✅ Notification types in database:`);
    notificationTypes.forEach((nt) => {
      console.log(`      - ${nt.type}: ${nt._count.type} notifications`);
    });

    console.log('\n' + '='.repeat(60));
    console.log('✅ Notification system tests completed!\n');
    console.log('💡 Note: Some tests may fail if SendGrid/Twilio are not configured.');
    console.log('   This is expected in development environments.\n');
  } catch (error) {
    console.error('\n❌ Notification test failed:');
    console.error(error instanceof Error ? error.message : error);
    if (error instanceof Error && error.stack) {
      console.error('\nStack trace:');
      console.error(error.stack);
    }
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testNotifications();

