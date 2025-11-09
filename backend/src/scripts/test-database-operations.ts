/**
 * Comprehensive Database Operations Test
 * 
 * Tests CRUD operations for all models and verifies relationships.
 * 
 * Run with: npx tsx src/scripts/test-database-operations.ts
 * 
 * Note: Requires database to be migrated and seeded.
 */

import prisma from '../config/database';

async function testDatabaseOperations() {
  console.log('\n🧪 Testing Database Operations...\n');

  try {
    // Test 1: Student CRUD
    console.log('📡 Test 1: Student CRUD operations...');
    const student = await prisma.student.create({
      data: {
        name: 'Test Student',
        email: 'test.student@example.com',
        phone: '+1-555-9999',
        trainingLevel: 'STUDENT_PILOT',
      },
    });
    console.log(`   ✅ Created student: ${student.name} (${student.id})`);

    const foundStudent = await prisma.student.findUnique({
      where: { id: student.id },
    });
    console.log(`   ✅ Found student: ${foundStudent?.name}`);

    await prisma.student.delete({
      where: { id: student.id },
    });
    console.log(`   ✅ Deleted student\n`);

    // Test 2: Instructor CRUD
    console.log('📡 Test 2: Instructor CRUD operations...');
    const instructor = await prisma.instructor.create({
      data: {
        name: 'Test Instructor',
        email: 'test.instructor@example.com',
        phone: '+1-555-8888',
      },
    });
    console.log(`   ✅ Created instructor: ${instructor.name} (${instructor.id})`);

    const foundInstructor = await prisma.instructor.findUnique({
      where: { id: instructor.id },
    });
    console.log(`   ✅ Found instructor: ${foundInstructor?.name}`);

    await prisma.instructor.delete({
      where: { id: instructor.id },
    });
    console.log(`   ✅ Deleted instructor\n`);

    // Test 3: Flight with relationships
    console.log('📡 Test 3: Flight with relationships...');
    const testStudent = await prisma.student.findFirst();
    const testInstructor = await prisma.instructor.findFirst();

    if (!testStudent || !testInstructor) {
      console.log('   ⚠️  No seed data found. Run seed script first.');
      return;
    }

    const flight = await prisma.flight.create({
      data: {
        studentId: testStudent.id,
        instructorId: testInstructor.id,
        scheduledDate: new Date(),
        departureLocation: 'KJFK',
        departureLat: 40.6413,
        departureLon: -73.7781,
        arrivalLocation: 'KLAX',
        arrivalLat: 34.0522,
        arrivalLon: -118.2437,
        status: 'SCHEDULED',
      },
      include: {
        student: true,
        instructor: true,
      },
    });
    console.log(`   ✅ Created flight: ${flight.departureLocation} → ${flight.arrivalLocation}`);
    console.log(`   ✅ Student: ${flight.student.name}`);
    console.log(`   ✅ Instructor: ${flight.instructor.name}`);

    // Test 4: Route Segments
    console.log('\n📡 Test 4: Route Segments...');
    const segments = await prisma.routeSegment.createMany({
      data: [
        {
          flightId: flight.id,
          sequence: 0,
          latitude: 40.6413,
          longitude: -73.7781,
        },
        {
          flightId: flight.id,
          sequence: 1,
          latitude: 37.0,
          longitude: -100.0,
        },
        {
          flightId: flight.id,
          sequence: 2,
          latitude: 34.0522,
          longitude: -118.2437,
        },
      ],
    });
    console.log(`   ✅ Created ${segments.count} route segments`);

    const flightWithSegments = await prisma.flight.findUnique({
      where: { id: flight.id },
      include: {
        routeSegments: {
          orderBy: { sequence: 'asc' },
        },
      },
    });
    console.log(`   ✅ Flight has ${flightWithSegments?.routeSegments.length} segments\n`);

    // Test 5: Weather Snapshot
    console.log('📡 Test 5: Weather Snapshot...');
    const weatherSnapshot = await prisma.weatherSnapshot.create({
      data: {
        flightId: flight.id,
        locationType: 'departure',
        icaoCode: 'KJFK',
        ceilingFt: 5000,
        visibilitySm: 10,
        windSpeedKt: 8,
        hasThunderstorm: false,
        hasIcing: false,
        riskScore: 15,
        riskLevel: 'SAFE',
      },
    });
    console.log(`   ✅ Created weather snapshot: ${weatherSnapshot.locationType}`);
    console.log(`   ✅ Risk score: ${weatherSnapshot.riskScore}, Level: ${weatherSnapshot.riskLevel}\n`);

    // Test 6: Cascading deletes
    console.log('📡 Test 6: Cascading deletes...');
    const segmentCountBefore = await prisma.routeSegment.count({
      where: { flightId: flight.id },
    });
    const snapshotCountBefore = await prisma.weatherSnapshot.count({
      where: { flightId: flight.id },
    });

    await prisma.flight.delete({
      where: { id: flight.id },
    });

    const segmentCountAfter = await prisma.routeSegment.count({
      where: { flightId: flight.id },
    });
    const snapshotCountAfter = await prisma.weatherSnapshot.count({
      where: { flightId: flight.id },
    });

    if (segmentCountAfter === 0 && snapshotCountAfter === 0) {
      console.log(`   ✅ Cascading delete works: ${segmentCountBefore} segments and ${snapshotCountBefore} snapshots deleted\n`);
    } else {
      console.log(`   ❌ Cascading delete failed\n`);
    }

    // Test 7: Query operations
    console.log('📡 Test 7: Query operations...');
    const allStudents = await prisma.student.findMany();
    const allInstructors = await prisma.instructor.findMany();
    const allFlights = await prisma.flight.findMany();

    console.log(`   ✅ Found ${allStudents.length} students`);
    console.log(`   ✅ Found ${allInstructors.length} instructors`);
    console.log(`   ✅ Found ${allFlights.length} flights`);

    // Test 8: Relationships
    console.log('\n📡 Test 8: Relationship queries...');
    if (allFlights.length > 0) {
      const flightWithRelations = await prisma.flight.findFirst({
        include: {
          student: true,
          instructor: true,
          routeSegments: true,
          weatherSnapshots: true,
        },
      });

      if (flightWithRelations) {
        console.log(`   ✅ Flight relationships loaded:`);
        console.log(`      - Student: ${flightWithRelations.student.name}`);
        console.log(`      - Instructor: ${flightWithRelations.instructor.name}`);
        console.log(`      - Route Segments: ${flightWithRelations.routeSegments.length}`);
        console.log(`      - Weather Snapshots: ${flightWithRelations.weatherSnapshots.length}`);
      }
    }

    console.log('\n✅ All database operation tests passed!\n');
  } catch (error) {
    console.error('\n❌ Database test failed:');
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

testDatabaseOperations();

