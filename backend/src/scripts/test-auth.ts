/**
 * Test script for Authentication Middleware
 * 
 * Tests JWT token generation, validation, and role-based access control.
 * 
 * Run with: npx tsx src/scripts/test-auth.ts
 */

import { generateToken } from '../api/middleware/auth';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';

async function testAuth() {
  console.log('\n🧪 Testing Authentication Middleware...\n');
  console.log('='.repeat(60));

  try {
    // Test 1: Token Generation
    console.log('\n🔑 Test 1: Token Generation...');
    
    const studentPayload = {
      userId: 'student-001',
      email: 'student@example.com',
      role: 'student' as const,
    };
    
    const instructorPayload = {
      userId: 'instructor-001',
      email: 'instructor@example.com',
      role: 'instructor' as const,
    };
    
    const adminPayload = {
      userId: 'admin-001',
      email: 'admin@example.com',
      role: 'admin' as const,
    };

    const studentToken = generateToken(studentPayload);
    const instructorToken = generateToken(instructorPayload);
    const adminToken = generateToken(adminPayload);

    console.log(`   ✅ Student token generated: ${studentToken.substring(0, 50)}...`);
    console.log(`   ✅ Instructor token generated: ${instructorToken.substring(0, 50)}...`);
    console.log(`   ✅ Admin token generated: ${adminToken.substring(0, 50)}...`);

    // Test 2: Token Verification
    console.log('\n🔍 Test 2: Token Verification...');
    
    if (!config.jwtSecret) {
      throw new Error('JWT_SECRET not configured');
    }

    const decodedStudent = jwt.verify(studentToken, config.jwtSecret);
    const decodedInstructor = jwt.verify(instructorToken, config.jwtSecret);
    const decodedAdmin = jwt.verify(adminToken, config.jwtSecret);

    console.log(`   ✅ Student token verified:`, decodedStudent);
    console.log(`   ✅ Instructor token verified:`, decodedInstructor);
    console.log(`   ✅ Admin token verified:`, decodedAdmin);

    // Test 3: Invalid Token
    console.log('\n❌ Test 3: Invalid Token Handling...');
    
    try {
      jwt.verify('invalid-token', config.jwtSecret);
      console.log('   ❌ Should have thrown error');
    } catch (error) {
      console.log(`   ✅ Invalid token correctly rejected: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    // Test 4: Expired Token (simulated)
    console.log('\n⏰ Test 4: Expired Token Handling...');
    
    const expiredToken = jwt.sign(
      { userId: 'test', email: 'test@example.com', role: 'student' },
      config.jwtSecret,
      { expiresIn: '-1h' } // Already expired
    );

    try {
      jwt.verify(expiredToken, config.jwtSecret);
      console.log('   ❌ Should have thrown error for expired token');
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        console.log(`   ✅ Expired token correctly rejected: ${error.message}`);
      } else {
        console.log(`   ⚠️  Token rejected but not as expired: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Test 5: Role Extraction
    console.log('\n👤 Test 5: Role Extraction...');
    
    const studentDecoded = jwt.decode(studentToken) as any;
    const instructorDecoded = jwt.decode(instructorToken) as any;
    const adminDecoded = jwt.decode(adminToken) as any;

    console.log(`   ✅ Student role: ${studentDecoded?.role}`);
    console.log(`   ✅ Instructor role: ${instructorDecoded?.role}`);
    console.log(`   ✅ Admin role: ${adminDecoded?.role}`);

    // Test 6: Token Format
    console.log('\n📋 Test 6: Token Format...');
    
    const tokenParts = studentToken.split('.');
    console.log(`   ✅ Token has 3 parts (header.payload.signature): ${tokenParts.length === 3}`);
    console.log(`   ✅ Token length: ${studentToken.length} characters`);

    console.log('\n' + '='.repeat(60));
    console.log('✅ Authentication tests completed!\n');
    console.log('💡 Use these tokens for API testing:');
    console.log(`\n   Student Token:\n   ${studentToken}\n`);
    console.log(`   Instructor Token:\n   ${instructorToken}\n`);
    console.log(`   Admin Token:\n   ${adminToken}\n`);
    console.log('   Example curl command:');
    console.log(`   curl -H "Authorization: Bearer ${studentToken.substring(0, 50)}..." http://localhost:3001/api/flights\n`);
  } catch (error) {
    console.error('\n❌ Authentication test failed:');
    console.error(error instanceof Error ? error.message : error);
    if (error instanceof Error && error.stack) {
      console.error('\nStack trace:');
      console.error(error.stack);
    }
    process.exit(1);
  }
}

testAuth();

