/**
 * Comprehensive API Integration Test
 * 
 * Tests all REST API endpoints with authentication.
 * 
 * Run with: npx tsx src/scripts/test-api.ts
 * 
 * Note: Requires backend server running on port 3001
 *       Requires database with seeded data
 */

import axios from 'axios';
import { generateToken } from '../api/middleware/auth';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3001';

async function testAPI() {
  console.log('\n🧪 Testing REST API Endpoints...\n');
  console.log('='.repeat(60));
  console.log(`API Base URL: ${API_BASE_URL}\n`);

  // Generate test tokens
  const studentToken = generateToken({
    userId: 'student-001',
    email: 'student@example.com',
    role: 'student',
  });

  const instructorToken = generateToken({
    userId: 'instructor-001',
    email: 'instructor@example.com',
    role: 'instructor',
  });

  const adminToken = generateToken({
    userId: 'admin-001',
    email: 'admin@example.com',
    role: 'admin',
  });

  const headers = {
    'Content-Type': 'application/json',
  };

  try {
    // Test 1: Health Check
    console.log('🏥 Test 1: Health Check...');
    const healthResponse = await axios.get(`${API_BASE_URL}/health`);
    console.log(`   ✅ Health check: ${JSON.stringify(healthResponse.data)}\n`);

    // Test 2: API Info
    console.log('ℹ️  Test 2: API Info...');
    const apiResponse = await axios.get(`${API_BASE_URL}/api`);
    console.log(`   ✅ API info: ${JSON.stringify(apiResponse.data)}\n`);

    // Test 3: List Flights (with auth)
    console.log('📋 Test 3: List Flights (GET /api/flights)...');
    try {
      const flightsResponse = await axios.get(`${API_BASE_URL}/api/flights`, {
        headers: {
          ...headers,
          Authorization: `Bearer ${adminToken}`,
        },
      });
      console.log(`   ✅ Flights retrieved: ${flightsResponse.data.flights.length} flights`);
      console.log(`   ✅ Pagination: ${JSON.stringify(flightsResponse.data.pagination)}\n`);
    } catch (error: any) {
      console.log(`   ⚠️  Error: ${error.response?.data?.message || error.message}\n`);
    }

    // Test 4: Get Flight Details
    console.log('🔍 Test 4: Get Flight Details (GET /api/flights/:id)...');
    try {
      // First, get a flight ID from the list
      const flightsList = await axios.get(`${API_BASE_URL}/api/flights`, {
        headers: {
          ...headers,
          Authorization: `Bearer ${adminToken}`,
        },
      });

      if (flightsList.data.flights.length > 0) {
        const flightId = flightsList.data.flights[0].id;
        const flightResponse = await axios.get(`${API_BASE_URL}/api/flights/${flightId}`, {
          headers: {
            ...headers,
            Authorization: `Bearer ${adminToken}`,
          },
        });
        console.log(`   ✅ Flight details retrieved: ${flightResponse.data.id}`);
        console.log(`   ✅ Student: ${flightResponse.data.student.name}`);
        console.log(`   ✅ Instructor: ${flightResponse.data.instructor.name}\n`);
      } else {
        console.log(`   ⚠️  No flights found to test\n`);
      }
    } catch (error: any) {
      console.log(`   ⚠️  Error: ${error.response?.data?.message || error.message}\n`);
    }

    // Test 5: Create Flight (requires admin/instructor)
    console.log('➕ Test 5: Create Flight (POST /api/flights)...');
    try {
      const newFlight = {
        studentId: 'student-001',
        instructorId: 'instructor-001',
        scheduledDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24h from now
        departureLocation: 'KJFK',
        departureLat: 40.6413,
        departureLon: -73.7781,
        arrivalLocation: 'KLAX',
        arrivalLat: 33.9425,
        arrivalLon: -118.4081,
      };

      const createResponse = await axios.post(`${API_BASE_URL}/api/flights`, newFlight, {
        headers: {
          ...headers,
          Authorization: `Bearer ${instructorToken}`,
        },
      });
      console.log(`   ✅ Flight created: ${createResponse.data.id}\n`);
    } catch (error: any) {
      console.log(`   ⚠️  Error: ${error.response?.data?.message || error.message}\n`);
    }

    // Test 6: Get Weather (requires flight ID)
    console.log('🌤️  Test 6: Get Weather (GET /api/flights/:id/weather)...');
    try {
      const flightsList = await axios.get(`${API_BASE_URL}/api/flights`, {
        headers: {
          ...headers,
          Authorization: `Bearer ${adminToken}`,
        },
      });

      if (flightsList.data.flights.length > 0) {
        const flightId = flightsList.data.flights[0].id;
        const weatherResponse = await axios.get(`${API_BASE_URL}/api/flights/${flightId}/weather`, {
          headers: {
            ...headers,
            Authorization: `Bearer ${adminToken}`,
          },
        });
        console.log(`   ✅ Weather retrieved for flight: ${weatherResponse.data.flightId}`);
        console.log(`   ✅ Risk Score: ${weatherResponse.data.currentRiskScore}`);
        console.log(`   ✅ Risk Level: ${weatherResponse.data.currentRiskLevel}\n`);
      } else {
        console.log(`   ⚠️  No flights found to test\n`);
      }
    } catch (error: any) {
      console.log(`   ⚠️  Error: ${error.response?.data?.message || error.message}\n`);
    }

    // Test 7: Authentication Required
    console.log('🔒 Test 7: Authentication Required...');
    try {
      await axios.get(`${API_BASE_URL}/api/flights`, { headers });
      console.log('   ❌ Should have required authentication');
    } catch (error: any) {
      if (error.response?.status === 401) {
        console.log(`   ✅ Authentication correctly required: ${error.response.data.message}\n`);
      } else {
        console.log(`   ⚠️  Unexpected error: ${error.message}\n`);
      }
    }

    // Test 8: Role-Based Access Control
    console.log('👤 Test 8: Role-Based Access Control...');
    try {
      // Student trying to create flight (should fail)
      await axios.post(
        `${API_BASE_URL}/api/flights`,
        {
          studentId: 'student-001',
          instructorId: 'instructor-001',
          scheduledDate: new Date().toISOString(),
          departureLocation: 'KJFK',
          departureLat: 40.6413,
          departureLon: -73.7781,
          arrivalLocation: 'KLAX',
          arrivalLat: 33.9425,
          arrivalLon: -118.4081,
        },
        {
          headers: {
            ...headers,
            Authorization: `Bearer ${studentToken}`,
          },
        }
      );
      console.log('   ❌ Student should not be able to create flights');
    } catch (error: any) {
      if (error.response?.status === 403) {
        console.log(`   ✅ RBAC working: ${error.response.data.message}\n`);
      } else {
        console.log(`   ⚠️  Unexpected error: ${error.message}\n`);
      }
    }

    console.log('='.repeat(60));
    console.log('✅ API integration tests completed!\n');
    console.log('💡 Note: Some tests may fail if database is not seeded or server is not running.\n');
  } catch (error) {
    console.error('\n❌ API test failed:');
    console.error(error instanceof Error ? error.message : error);
    if (error instanceof Error && error.stack) {
      console.error('\nStack trace:');
      console.error(error.stack);
    }
    process.exit(1);
  }
}

testAPI();

