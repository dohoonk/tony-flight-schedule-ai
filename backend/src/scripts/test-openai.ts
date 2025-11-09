/**
 * Test script for OpenAI Service
 * 
 * Tests OpenAI client configuration and prompt templates.
 * 
 * Run with: npx tsx src/scripts/test-openai.ts
 * 
 * Note: Requires OPENAI_API_KEY configured.
 */

import { openAIService } from '../services/ai/openai.service';

async function testOpenAI() {
  console.log('\n🧪 Testing OpenAI Service...\n');

  try {
    // Test 1: Connection Test
    console.log('📡 Test 1: OpenAI Connection...');
    const connected = await openAIService.testConnection();
    if (connected) {
      console.log('   ✅ OpenAI connection successful\n');
    } else {
      console.log('   ❌ OpenAI connection failed\n');
      process.exit(1);
    }

    // Test 2: Reschedule Options Generation
    console.log('📡 Test 2: Generate Reschedule Options...');
    const context = {
      flightId: 'test-flight-001',
      originalDate: new Date('2024-12-15T10:00:00Z'),
      studentName: 'John Smith',
      trainingLevel: 'STUDENT_PILOT',
      instructorName: 'Captain Robert Wilson',
      departureLocation: 'KJFK',
      arrivalLocation: 'KLAX',
      currentRiskScore: 85,
      riskLevel: 'HIGH_RISK',
      availableTimeSlots: [
        {
          date: new Date('2024-12-16T09:00:00Z'),
          startTime: '09:00',
          endTime: '11:00',
          instructorAvailable: true,
        },
        {
          date: new Date('2024-12-16T14:00:00Z'),
          startTime: '14:00',
          endTime: '16:00',
          instructorAvailable: true,
        },
        {
          date: new Date('2024-12-17T10:00:00Z'),
          startTime: '10:00',
          endTime: '12:00',
          instructorAvailable: true,
        },
        {
          date: new Date('2024-12-17T15:00:00Z'),
          startTime: '15:00',
          endTime: '17:00',
          instructorAvailable: true,
        },
        {
          date: new Date('2024-12-18T08:00:00Z'),
          startTime: '08:00',
          endTime: '10:00',
          instructorAvailable: true,
        },
      ],
    };

    const result = await openAIService.generateRescheduleOptions(context);
    
    console.log(`   ✅ Generated ${result.options.length} reschedule options:\n`);
    result.options.forEach((option, index) => {
      console.log(`   Option ${index + 1} (Priority ${option.priority}):`);
      console.log(`      Date: ${option.date.toISOString().split('T')[0]}`);
      console.log(`      Time: ${option.startTime}`);
      console.log(`      Reasoning: ${option.reasoning}`);
      console.log('');
    });

    console.log('✅ All OpenAI tests passed!\n');
  } catch (error) {
    console.error('\n❌ OpenAI test failed:');
    console.error(error instanceof Error ? error.message : error);
    
    if (error instanceof Error && error.message.includes('API key')) {
      console.error('\n💡 Tip: Make sure OPENAI_API_KEY is configured in .env file.');
    }
    
    process.exit(1);
  }
}

testOpenAI();

