/**
 * Test database connection script
 * 
 * Verifies that the database is accessible and Prisma client works correctly.
 * 
 * Run with: npx tsx src/scripts/test-db-connection.ts
 */

import prisma from '../config/database';

async function testDatabaseConnection() {
  console.log('\n🧪 Testing database connection...\n');

  try {
    // Test 1: Raw query to verify connection
    console.log('📡 Test 1: Raw SQL query...');
    await prisma.$queryRaw`SELECT 1 as test`;
    console.log('   ✅ Database connection successful');

    // Test 2: Check if tables exist
    console.log('\n📡 Test 2: Checking tables...');
    const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public'
      ORDER BY tablename
    `;
    
    console.log(`   ✅ Found ${tables.length} tables:`);
    tables.forEach((table) => {
      console.log(`      - ${table.tablename}`);
    });

    // Test 3: Test Prisma client operations
    console.log('\n📡 Test 3: Testing Prisma client...');
    
    // Try to count students (should work even if table is empty)
    const studentCount = await prisma.student.count();
    console.log(`   ✅ Student count: ${studentCount}`);

    const instructorCount = await prisma.instructor.count();
    console.log(`   ✅ Instructor count: ${instructorCount}`);

    const flightCount = await prisma.flight.count();
    console.log(`   ✅ Flight count: ${flightCount}`);

    console.log('\n✅ All database tests passed!\n');
  } catch (error) {
    console.error('\n❌ Database test failed:');
    console.error(error instanceof Error ? error.message : error);
    
    if (error instanceof Error && error.message.includes('P1001')) {
      console.error('\n💡 Tip: Make sure PostgreSQL is running and DATABASE_URL is configured correctly.');
      console.error('   Check your .env file for DATABASE_URL');
    }
    
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testDatabaseConnection();

