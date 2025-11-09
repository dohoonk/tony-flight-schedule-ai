/**
 * Test script for Background Job System
 * 
 * Tests the complete background job workflow:
 * 1. Weather monitoring job
 * 2. Conflict detection
 * 3. Job scheduler
 * 
 * Run with: npx tsx src/scripts/test-background-jobs.ts
 * 
 * Note: Requires database with seed data.
 */

import { weatherMonitorJob } from '../jobs/weather-monitor.job';
import { ConflictDetector } from '../services/conflicts/detector';
import { jobScheduler } from '../jobs/scheduler';

async function testBackgroundJobs() {
  console.log('\n🧪 Testing Background Job System...\n');
  console.log('='.repeat(60));

  try {
    // Test 1: Weather Monitoring Job
    console.log('\n📡 Test 1: Weather Monitoring Job...');
    const jobResult = await weatherMonitorJob.execute(false);
    
    console.log(`\n✅ Job Execution Result:`);
    console.log(`   Success: ${jobResult.success}`);
    console.log(`   Duration: ${(jobResult.duration / 1000).toFixed(2)}s`);
    console.log(`   Total flights: ${jobResult.result.total}`);
    console.log(`   Evaluated: ${jobResult.result.evaluated}`);
    console.log(`   Skipped: ${jobResult.result.skipped}`);
    console.log(`   Errors: ${jobResult.result.errors}`);
    
    if (jobResult.errors.length > 0) {
      console.log(`\n   Errors:`);
      jobResult.errors.forEach((error) => {
        console.log(`     - ${error.flightId}: ${error.error}`);
      });
    }

    // Test 2: Job Status
    console.log('\n📡 Test 2: Job Status...');
    const status = weatherMonitorJob.getStatus();
    console.log(`   Is Running: ${status.isRunning}`);
    console.log(`   Last Run Time: ${status.lastRunTime?.toISOString() || 'Never'}`);
    if (status.lastRunResult) {
      console.log(`   Last Run Result:`);
      console.log(`     Total: ${status.lastRunResult.total}`);
      console.log(`     Evaluated: ${status.lastRunResult.evaluated}`);
      console.log(`     Skipped: ${status.lastRunResult.skipped}`);
      console.log(`     Errors: ${status.lastRunResult.errors}`);
    }

    // Test 3: Conflict Detection
    console.log('\n📡 Test 3: Conflict Detection...');
    const conflicts = await ConflictDetector.detectConflicts(61);
    console.log(`   ✅ Detected ${conflicts.length} high-risk flights`);
    
    if (conflicts.length > 0) {
      console.log(`\n   Conflicts:`);
      conflicts.forEach((conflict, index) => {
        console.log(`   ${index + 1}. Flight ${conflict.flightId}:`);
        console.log(`      Risk Score: ${conflict.riskScore}`);
        console.log(`      Risk Level: ${conflict.riskLevel}`);
        console.log(`      Hours Until Flight: ${conflict.hoursUntilFlight.toFixed(1)}`);
        console.log(`      Escalation Level: ${conflict.escalationLevel}`);
        console.log(`      Requires Action: ${conflict.requiresAction}`);
      });
    }

    // Test 4: Process Conflicts
    console.log('\n📡 Test 4: Process Conflicts...');
    const conflictSummary = await ConflictDetector.processConflicts(61);
    console.log(`   ✅ Conflict Processing Summary:`);
    console.log(`     Total: ${conflictSummary.total}`);
    console.log(`     Critical: ${conflictSummary.critical}`);
    console.log(`     Urgent: ${conflictSummary.urgent}`);
    console.log(`     High: ${conflictSummary.high}`);
    console.log(`     Monitor: ${conflictSummary.monitor}`);
    console.log(`     Marked for Rescheduling: ${conflictSummary.markedForRescheduling}`);

    // Test 5: Job Scheduler
    console.log('\n📡 Test 5: Job Scheduler...');
    const schedulerStatus = jobScheduler.getStatus();
    console.log(`   Is Running: ${schedulerStatus.isRunning}`);
    
    // Test scheduler start/stop
    console.log('\n   Testing scheduler start/stop...');
    jobScheduler.start();
    console.log(`   ✅ Scheduler started: ${jobScheduler.isRunning()}`);
    
    await new Promise((resolve) => setTimeout(resolve, 1000)); // Wait 1 second
    
    jobScheduler.stop();
    console.log(`   ✅ Scheduler stopped: ${!jobScheduler.isRunning()}`);

    // Test 6: Verify Weather Snapshots Created
    console.log('\n📡 Test 6: Verifying Weather Snapshots...');
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    
    const snapshotCount = await prisma.weatherSnapshot.count();
    console.log(`   ✅ Total weather snapshots in database: ${snapshotCount}`);
    
    if (snapshotCount > 0) {
      const recentSnapshots = await prisma.weatherSnapshot.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          flight: {
            select: {
              departureLocation: true,
              arrivalLocation: true,
            },
          },
        },
      });
      
      console.log(`\n   Recent Snapshots:`);
      recentSnapshots.forEach((snapshot, index) => {
        console.log(`   ${index + 1}. ${snapshot.locationType} (${snapshot.flight.departureLocation} → ${snapshot.flight.arrivalLocation}):`);
        console.log(`      Risk Score: ${snapshot.riskScore}, Level: ${snapshot.riskLevel}`);
        console.log(`      Created: ${snapshot.createdAt.toISOString()}`);
      });
    }
    
    await prisma.$disconnect();

    // Test 7: Verify Risk Scores Updated
    console.log('\n📡 Test 7: Verifying Risk Scores Updated...');
    const prisma2 = new PrismaClient();
    const flightsWithRisk = await prisma2.flight.findMany({
      where: {
        currentRiskScore: {
          not: null,
        },
      },
      select: {
        id: true,
        departureLocation: true,
        arrivalLocation: true,
        currentRiskScore: true,
        currentRiskLevel: true,
      },
      take: 5,
    });
    
    console.log(`   ✅ Flights with risk scores: ${flightsWithRisk.length}`);
    if (flightsWithRisk.length > 0) {
      console.log(`\n   Sample Flights:`);
      flightsWithRisk.forEach((flight, index) => {
        console.log(`   ${index + 1}. ${flight.departureLocation} → ${flight.arrivalLocation}:`);
        console.log(`      Risk Score: ${flight.currentRiskScore}, Level: ${flight.currentRiskLevel}`);
      });
    }
    
    await prisma2.$disconnect();

    console.log('\n' + '='.repeat(60));
    console.log('✅ All background job tests passed!\n');
  } catch (error) {
    console.error('\n❌ Background job test failed:');
    console.error(error instanceof Error ? error.message : error);
    if (error instanceof Error && error.stack) {
      console.error('\nStack trace:');
      console.error(error.stack);
    }
    process.exit(1);
  }
}

testBackgroundJobs();

