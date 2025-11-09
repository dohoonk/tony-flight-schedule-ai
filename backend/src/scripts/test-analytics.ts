/**
 * Test script for Weather Analytics Service
 * 
 * Tests the analytics endpoints and generates sample reports.
 */

import { WeatherAnalyticsService } from '../services/analytics/weather-analytics.service';

async function testAnalytics() {
  console.log('\n📊 Testing Weather Analytics Service...\n');

  try {
    // Test 1: Get overall statistics
    console.log('1️⃣  Overall Statistics:');
    console.log('─'.repeat(50));
    const stats = await WeatherAnalyticsService.getEvaluationStats();
    console.log(`   Total Evaluations: ${stats.totalEvaluations}`);
    console.log(`   Total Flights: ${stats.totalFlights}`);
    console.log(`   Average Risk Score: ${stats.averageRiskScore}`);
    console.log(`   Risk Distribution:`);
    console.log(`     - Safe: ${stats.riskDistribution.safe}`);
    console.log(`     - Caution: ${stats.riskDistribution.caution}`);
    console.log(`     - High Risk: ${stats.riskDistribution.highRisk}`);
    console.log(`\n   Risk Score Distribution:`);
    stats.riskScoreDistribution.forEach((range) => {
      console.log(`     - ${range.range}: ${range.count} (${range.percentage.toFixed(1)}%)`);
    });

    // Test 2: Statistics by training level
    console.log(`\n2️⃣  Statistics by Training Level:`);
    console.log('─'.repeat(50));
    if (stats.byTrainingLevel.length > 0) {
      stats.byTrainingLevel.forEach((level) => {
        console.log(`\n   ${level.trainingLevel}:`);
        console.log(`     Total: ${level.total}`);
        console.log(`     Average Score: ${level.averageScore.toFixed(1)}`);
        console.log(`     Distribution: Safe=${level.riskDistribution.safe}, Caution=${level.riskDistribution.caution}, High Risk=${level.riskDistribution.highRisk}`);
      });
    } else {
      console.log('   No data by training level');
    }

    // Test 3: Statistics by location type
    console.log(`\n3️⃣  Statistics by Location Type:`);
    console.log('─'.repeat(50));
    stats.byLocationType.forEach((location) => {
      console.log(`   ${location.locationType}: ${location.total} evaluations, avg score: ${location.averageScore.toFixed(1)}`);
    });

    // Test 4: Time series
    console.log(`\n4️⃣  Time Series (Last 7 days):`);
    console.log('─'.repeat(50));
    const recentTimeSeries = stats.timeSeries.slice(-7);
    if (recentTimeSeries.length > 0) {
      recentTimeSeries.forEach((point) => {
        console.log(`   ${point.date}: ${point.count} evaluations, avg score: ${point.averageScore.toFixed(1)}`);
      });
    } else {
      console.log('   No time series data');
    }

    // Test 5: High-risk patterns
    console.log(`\n5️⃣  High-Risk Patterns:`);
    console.log('─'.repeat(50));
    const patterns = await WeatherAnalyticsService.getHighRiskPatterns();
    console.log(`   Total High-Risk Evaluations: ${patterns.totalHighRisk}`);
    console.log(`   Common Factors:`);
    console.log(`     - Thunderstorms: ${patterns.commonFactors.thunderstorms}`);
    console.log(`     - Icing: ${patterns.commonFactors.icing}`);
    console.log(`     - Low Visibility: ${patterns.commonFactors.lowVisibility}`);
    console.log(`     - Low Ceiling: ${patterns.commonFactors.lowCeiling}`);
    console.log(`     - High Wind: ${patterns.commonFactors.highWind}`);

    if (patterns.byTimeOfDay.length > 0) {
      console.log(`\n   By Time of Day (Top 3):`);
      patterns.byTimeOfDay
        .sort((a, b) => b.count - a.count)
        .slice(0, 3)
        .forEach((time) => {
          console.log(`     ${time.hour}:00 - ${time.count} occurrences, avg score: ${time.averageScore.toFixed(1)}`);
        });
    }

    if (patterns.byDayOfWeek.length > 0) {
      console.log(`\n   By Day of Week:`);
      patterns.byDayOfWeek.forEach((day) => {
        console.log(`     ${day.day}: ${day.count} occurrences, avg score: ${day.averageScore.toFixed(1)}`);
      });
    }

    // Test 6: Get a flight risk trend (if we have flights)
    console.log(`\n6️⃣  Flight Risk Trends:`);
    console.log('─'.repeat(50));
    const { prisma } = await import('../config/database');
    const flightsWithSnapshots = await prisma.flight.findMany({
      where: {
        weatherSnapshots: {
          some: {},
        },
      },
      take: 3,
    });

    if (flightsWithSnapshots.length > 0) {
      for (const flight of flightsWithSnapshots) {
        try {
          const trend = await WeatherAnalyticsService.getFlightRiskTrend(flight.id);
          console.log(`\n   Flight ${flight.departureLocation} → ${flight.arrivalLocation}:`);
          console.log(`     Evaluations: ${trend.evaluations.length}`);
          console.log(`     Average Score: ${trend.averageScore}`);
          console.log(`     Trend: ${trend.trend} (${trend.scoreChange > 0 ? '+' : ''}${trend.scoreChange})`);
        } catch (error) {
          console.log(`   Error getting trend for flight ${flight.id}: ${error instanceof Error ? error.message : error}`);
        }
      }
    } else {
      console.log('   No flights with multiple evaluations found');
    }

    console.log('\n✅ Analytics tests complete!\n');
  } catch (error) {
    console.error('\n❌ Analytics test failed:');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  } finally {
    const { prisma } = await import('../config/database');
    await prisma.$disconnect();
  }
}

// Run if called directly
if (require.main === module) {
  testAnalytics();
}

export { testAnalytics };

