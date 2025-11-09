/**
 * Generate JWT Token for Real Database User
 * 
 * This script generates JWT tokens using actual user IDs from the database.
 * 
 * Usage:
 *   npx tsx src/scripts/generate-token-for-user.ts <role> [userId]
 * 
 * Examples:
 *   npx tsx src/scripts/generate-token-for-user.ts admin
 *   npx tsx src/scripts/generate-token-for-user.ts student
 *   npx tsx src/scripts/generate-token-for-user.ts instructor
 *   npx tsx src/scripts/generate-token-for-user.ts student <student-id>
 */

import { generateToken } from '../api/middleware/auth';
import prisma from '../config/database';

async function main() {
  const role = process.argv[2] as 'student' | 'instructor' | 'admin';
  const userIdArg = process.argv[3];

  if (!role || !['student', 'instructor', 'admin'].includes(role)) {
    console.error('Usage: npx tsx src/scripts/generate-token-for-user.ts <role> [userId]');
    console.error('Roles: student, instructor, admin');
    process.exit(1);
  }

  try {
    let userId: string;
    let email: string;

    if (role === 'admin') {
      // Admin doesn't need to exist in database
      userId = 'admin-001';
      email = 'admin@flightschedulepro.com';
    } else if (userIdArg) {
      // Use provided user ID
      userId = userIdArg;
      if (role === 'student') {
        const student = await prisma.student.findUnique({ where: { id: userId } });
        if (!student) {
          console.error(`Student with ID ${userId} not found`);
          process.exit(1);
        }
        email = student.email;
      } else {
        const instructor = await prisma.instructor.findUnique({ where: { id: userId } });
        if (!instructor) {
          console.error(`Instructor with ID ${userId} not found`);
          process.exit(1);
        }
        email = instructor.email;
      }
    } else {
      // Get first user of the role
      if (role === 'student') {
        const student = await prisma.student.findFirst();
        if (!student) {
          console.error('No students found in database');
          process.exit(1);
        }
        userId = student.id;
        email = student.email;
        console.log(`Using student: ${student.name} (${student.id})`);
      } else {
        const instructor = await prisma.instructor.findFirst();
        if (!instructor) {
          console.error('No instructors found in database');
          process.exit(1);
        }
        userId = instructor.id;
        email = instructor.email;
        console.log(`Using instructor: ${instructor.name} (${instructor.id})`);
      }
    }

    const token = generateToken({
      userId,
      email,
      role,
    });

    console.log('\n✅ Token generated successfully!\n');
    console.log('Token:');
    console.log(token);
    console.log('\n💡 Copy this token and use it in the frontend "Set Token" button\n');

    // Also list available users
    if (role === 'student') {
      const students = await prisma.student.findMany();
      console.log('\nAvailable Students:');
      students.forEach(s => console.log(`  - ${s.id}: ${s.name} (${s.email})`));
    } else if (role === 'instructor') {
      const instructors = await prisma.instructor.findMany();
      console.log('\nAvailable Instructors:');
      instructors.forEach(i => console.log(`  - ${i.id}: ${i.name} (${i.email})`));
    }
  } catch (error) {
    console.error('Error generating token:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();

