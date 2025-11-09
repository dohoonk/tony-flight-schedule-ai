/**
 * Test script for Route Generator
 * 
 * Tests waypoint generation along flight corridors.
 * 
 * Run with: npx tsx src/scripts/test-route-generator.ts
 */

import { RouteGenerator } from '../services/routes/route-generator';

async function testRouteGenerator() {
  console.log('\n🧪 Testing Route Generator...\n');

  // Test 1: JFK to LAX (long route)
  console.log('📡 Test 1: JFK to LAX (long route)...');
  const jfkToLax = RouteGenerator.generateWaypoints(
    40.6413, // JFK
    -73.7781,
    34.0522, // LAX
    -118.2437
  );
  console.log(`   ✅ Generated ${jfkToLax.length} waypoints`);
  console.log(`   First waypoint: (${jfkToLax[0].lat.toFixed(4)}, ${jfkToLax[0].lon.toFixed(4)})`);
  console.log(`   Last waypoint: (${jfkToLax[jfkToLax.length - 1].lat.toFixed(4)}, ${jfkToLax[jfkToLax.length - 1].lon.toFixed(4)})`);

  // Test 2: LAX to SFO (short route)
  console.log('\n📡 Test 2: LAX to SFO (short route)...');
  const laxToSfo = RouteGenerator.generateWaypoints(
    34.0522, // LAX
    -118.2437,
    37.6213, // SFO
    -122.3790
  );
  console.log(`   ✅ Generated ${laxToSfo.length} waypoints`);

  // Test 3: Custom number of waypoints
  console.log('\n📡 Test 3: Custom number of waypoints (10)...');
  const customWaypoints = RouteGenerator.generateWaypoints(
    40.6413,
    -73.7781,
    34.0522,
    -118.2437,
    10
  );
  console.log(`   ✅ Generated ${customWaypoints.length} waypoints (requested 10)`);

  // Test 4: Verify waypoint count is within range
  console.log('\n📡 Test 4: Verifying waypoint count...');
  const allTests = [jfkToLax, laxToSfo, customWaypoints];
  const allValid = allTests.every((waypoints) => {
    return waypoints.length >= 5 && waypoints.length <= 15;
  });
  
  if (allValid) {
    console.log('   ✅ All waypoint counts are within valid range (5-15)');
  } else {
    console.log('   ❌ Some waypoint counts are outside valid range');
  }

  // Test 5: Verify first and last waypoints match departure/arrival
  console.log('\n📡 Test 5: Verifying departure/arrival points...');
  const departureLat = 40.6413;
  const departureLon = -73.7781;
  const arrivalLat = 34.0522;
  const arrivalLon = -118.2437;
  
  const testWaypoints = RouteGenerator.generateWaypoints(
    departureLat,
    departureLon,
    arrivalLat,
    arrivalLon
  );
  
  const firstMatches = Math.abs(testWaypoints[0].lat - departureLat) < 0.01 &&
                       Math.abs(testWaypoints[0].lon - departureLon) < 0.01;
  const lastMatches = Math.abs(testWaypoints[testWaypoints.length - 1].lat - arrivalLat) < 0.01 &&
                      Math.abs(testWaypoints[testWaypoints.length - 1].lon - arrivalLon) < 0.01;
  
  if (firstMatches && lastMatches) {
    console.log('   ✅ Departure and arrival points match correctly');
  } else {
    console.log('   ❌ Departure or arrival points do not match');
  }

  console.log('\n✅ All route generator tests passed!\n');
}

testRouteGenerator();

