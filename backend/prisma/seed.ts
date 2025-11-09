import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...\n');

  // Clear existing data (for development)
  console.log('🧹 Clearing existing data...');
  await prisma.weatherSnapshot.deleteMany();
  await prisma.reschedule.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.routeSegment.deleteMany();
  await prisma.flight.deleteMany();
  await prisma.availabilityWindow.deleteMany();
  await prisma.instructor.deleteMany();
  await prisma.student.deleteMany();
  console.log('   ✅ Existing data cleared\n');

  // Create Students (all training levels)
  console.log('👨‍🎓 Creating students...');
  const student1 = await prisma.student.create({
    data: {
      name: 'John Smith',
      email: 'john.smith@example.com',
      phone: '+1-555-0101',
      trainingLevel: 'STUDENT_PILOT',
    },
  });

  const student2 = await prisma.student.create({
    data: {
      name: 'Sarah Johnson',
      email: 'sarah.johnson@example.com',
      phone: '+1-555-0102',
      trainingLevel: 'PRIVATE_PILOT',
    },
  });

  const student3 = await prisma.student.create({
    data: {
      name: 'Mike Davis',
      email: 'mike.davis@example.com',
      phone: '+1-555-0103',
      trainingLevel: 'INSTRUMENT_RATED',
    },
  });
  console.log(`   ✅ Created ${3} students\n`);

  // Create Instructors
  console.log('👨‍✈️ Creating instructors...');
  const instructor1 = await prisma.instructor.create({
    data: {
      name: 'Captain Robert Wilson',
      email: 'robert.wilson@flightschedulepro.com',
      phone: '+1-555-0201',
    },
  });

  const instructor2 = await prisma.instructor.create({
    data: {
      name: 'Captain Emily Chen',
      email: 'emily.chen@flightschedulepro.com',
      phone: '+1-555-0202',
    },
  });
  console.log(`   ✅ Created ${2} instructors\n`);

  // Create Availability Windows
  console.log('📅 Creating availability windows...');
  
  // Instructor 1: Available weekdays 9 AM - 5 PM
  for (let day = 1; day <= 5; day++) {
    // Monday (1) to Friday (5)
    // Use a fixed date (2024-01-01) for recurring availability - only time matters
    await prisma.availabilityWindow.create({
      data: {
        instructorId: instructor1.id,
        startTime: new Date('2024-01-01T09:00:00Z'),
        endTime: new Date('2024-01-01T17:00:00Z'),
        dayOfWeek: day,
        isRecurring: true,
      },
    });
  }

  // Instructor 2: Available weekends 10 AM - 3 PM
  for (let day = 0; day <= 6; day += 6) {
    // Sunday (0) and Saturday (6)
    // Use a fixed date for recurring availability - only time matters
    await prisma.availabilityWindow.create({
      data: {
        instructorId: instructor2.id,
        startTime: new Date('2024-01-01T10:00:00Z'),
        endTime: new Date('2024-01-01T15:00:00Z'),
        dayOfWeek: day,
        isRecurring: true,
      },
    });
  }
  console.log(`   ✅ Created availability windows\n`);

  // Create Flights
  console.log('✈️ Creating flights...');
  
  // Flight 1: JFK to LAX (Student Pilot) - scheduled for tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);

  const flight1 = await prisma.flight.create({
    data: {
      studentId: student1.id,
      instructorId: instructor1.id,
      scheduledDate: tomorrow,
      departureLocation: 'KJFK',
      departureLat: 40.6413,
      departureLon: -73.7781,
      arrivalLocation: 'KLAX',
      arrivalLat: 34.0522,
      arrivalLon: -118.2437,
      status: 'SCHEDULED',
    },
  });

  // Flight 2: LAX to SFO (Private Pilot) - scheduled for day after tomorrow
  const dayAfterTomorrow = new Date();
  dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);
  dayAfterTomorrow.setHours(14, 0, 0, 0);

  const flight2 = await prisma.flight.create({
    data: {
      studentId: student2.id,
      instructorId: instructor2.id,
      scheduledDate: dayAfterTomorrow,
      departureLocation: 'KLAX',
      departureLat: 34.0522,
      departureLon: -118.2437,
      arrivalLocation: 'KSFO',
      arrivalLat: 37.6213,
      arrivalLon: -122.3790,
      status: 'SCHEDULED',
    },
  });

  // Flight 3: SFO to SEA (Instrument Rated) - scheduled for 3 days from now
  const threeDaysFromNow = new Date();
  threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
  threeDaysFromNow.setHours(8, 0, 0, 0);

  const flight3 = await prisma.flight.create({
    data: {
      studentId: student3.id,
      instructorId: instructor1.id,
      scheduledDate: threeDaysFromNow,
      departureLocation: 'KSFO',
      departureLat: 37.6213,
      departureLon: -122.3790,
      arrivalLocation: 'KSEA',
      arrivalLat: 47.4502,
      arrivalLon: -122.3088,
      status: 'SCHEDULED',
    },
  });
  console.log(`   ✅ Created ${3} flights\n`);

  // Create Route Segments for Flight 1 (JFK to LAX)
  console.log('🗺️ Creating route segments...');
  
  // Generate waypoints along JFK to LAX route
  const jfkToLaxWaypoints = [
    { lat: 40.6413, lon: -73.7781 }, // JFK
    { lat: 41.0, lon: -80.0 },
    { lat: 40.0, lon: -90.0 },
    { lat: 38.0, lon: -100.0 },
    { lat: 36.0, lon: -110.0 },
    { lat: 34.0522, lon: -118.2437 }, // LAX
  ];

  for (let i = 0; i < jfkToLaxWaypoints.length; i++) {
    await prisma.routeSegment.create({
      data: {
        flightId: flight1.id,
        sequence: i,
        latitude: jfkToLaxWaypoints[i].lat,
        longitude: jfkToLaxWaypoints[i].lon,
      },
    });
  }

  // Generate waypoints for Flight 2 (LAX to SFO)
  const laxToSfoWaypoints = [
    { lat: 34.0522, lon: -118.2437 }, // LAX
    { lat: 35.0, lon: -120.0 },
    { lat: 36.0, lon: -121.0 },
    { lat: 37.6213, lon: -122.3790 }, // SFO
  ];

  for (let i = 0; i < laxToSfoWaypoints.length; i++) {
    await prisma.routeSegment.create({
      data: {
        flightId: flight2.id,
        sequence: i,
        latitude: laxToSfoWaypoints[i].lat,
        longitude: laxToSfoWaypoints[i].lon,
      },
    });
  }

  // Generate waypoints for Flight 3 (SFO to SEA)
  const sfoToSeaWaypoints = [
    { lat: 37.6213, lon: -122.3790 }, // SFO
    { lat: 40.0, lon: -123.0 },
    { lat: 43.0, lon: -123.0 },
    { lat: 46.0, lon: -122.0 },
    { lat: 47.4502, lon: -122.3088 }, // SEA
  ];

  for (let i = 0; i < sfoToSeaWaypoints.length; i++) {
    await prisma.routeSegment.create({
      data: {
        flightId: flight3.id,
        sequence: i,
        latitude: sfoToSeaWaypoints[i].lat,
        longitude: sfoToSeaWaypoints[i].lon,
      },
    });
  }
  console.log(`   ✅ Created route segments for all flights\n`);

  console.log('✅ Seed completed successfully!\n');
  console.log('📊 Summary:');
  console.log(`   Students: ${3}`);
  console.log(`   Instructors: ${2}`);
  console.log(`   Flights: ${3}`);
  console.log(`   Route Segments: ${jfkToLaxWaypoints.length + laxToSfoWaypoints.length + sfoToSeaWaypoints.length}`);
  console.log(`   Availability Windows: ${7}\n`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:');
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

