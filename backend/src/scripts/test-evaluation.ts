/**
 * Test script for Weather Evaluation Service
 * 
 * This script tests the complete weather evaluation workflow.
 * Note: Requires database with sample flight data.
 * 
 * Run with: npx tsx src/scripts/test-evaluation.ts <FLIGHT_ID>
 */

import { WeatherEvaluationService } from '../services/weather/evaluation.service';

async function testEvaluation() {
  const flightId = process.argv[2];

  if (!flightId) {
    console.error('\n❌ Error: Flight ID required');
    console.log('Usage: npx tsx src/scripts/test-evaluation.ts <FLIGHT_ID>');
    console.log('\nTo test with all flights in 24-hour window:');
    console.log('  npx tsx src/scripts/test-evaluation.ts --all');
    process.exit(1);
  }

  if (flightId === '--all') {
    console.log('\n🧪 Testing evaluation for all flights in 24-hour window...\n');
    
    try {
      const result = await WeatherEvaluationService.evaluateAllFlights(false);
      
      console.log('✅ Evaluation Summary:');
      console.log(`   Total flights: ${result.total}`);
      console.log(`   Evaluated: ${result.evaluated}`);
      console.log(`   Skipped: ${result.skipped}`);
      console.log(`   Errors: ${result.errors}`);
      
      if (result.results.length > 0) {
        console.log('\n📊 Results:');
        result.results.forEach((r) => {
          if (r.success) {
            console.log(`   ✓ ${r.flightId}: Score ${r.score}, Tier ${r.tier}`);
          } else {
            console.log(`   ✗ ${r.flightId}: ${r.error}`);
          }
        });
      }
      
      console.log('\n✅ Test complete!\n');
    } catch (error) {
      console.error('\n❌ Test failed:');
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  } else {
    console.log(`\n🧪 Testing weather evaluation for flight ${flightId}...\n`);

    try {
      const result = await WeatherEvaluationService.evaluateFlight(flightId, false);
      
      console.log('✅ Evaluation Result:');
      console.log(`   Flight ID: ${result.flightId}`);
      console.log(`   Overall Score: ${result.overallScore}/100`);
      console.log(`   Overall Tier: ${result.overallTier}`);
      console.log(`   Evaluated At: ${result.evaluatedAt.toISOString()}`);
      
      if (result.segmentScores.length > 0) {
        console.log('\n📊 Segment Scores:');
        result.segmentScores.forEach((segment, index) => {
          console.log(`   ${index + 1}. ${segment.location}:`);
          console.log(`      Score: ${segment.score}/100`);
          console.log(`      Tier: ${segment.tier}`);
        });
      }
      
      console.log('\n✅ Test passed!\n');
    } catch (error) {
      console.error('\n❌ Test failed:');
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    }
  }
}

testEvaluation();

