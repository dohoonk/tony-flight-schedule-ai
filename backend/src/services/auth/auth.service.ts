import prisma from '../../config/database';
import { PasswordService } from './password.service';
import { generateToken } from '../../api/middleware/auth';
import { UserRole } from '@prisma/client';

export interface RegisterInput {
  email: string;
  password: string;
  role: 'student' | 'instructor' | 'admin';
  name: string;
  phone?: string;
  trainingLevel?: 'STUDENT_PILOT' | 'PRIVATE_PILOT' | 'INSTRUMENT_RATED';
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: {
    id: string;
    email: string;
    role: string;
    studentId?: string | null;
    instructorId?: string | null;
  };
  token: string;
}

/**
 * Authentication Service
 * 
 * Handles user registration, login, and authentication logic
 */
export class AuthService {
  /**
   * Register a new user
   */
  static async register(input: RegisterInput): Promise<AuthResult> {
    // Validate password strength
    const passwordValidation = PasswordService.validatePasswordStrength(
      input.password
    );
    if (!passwordValidation.valid) {
      throw new Error(
        `Password validation failed: ${passwordValidation.errors.join(', ')}`
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: input.email },
    });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Hash password
    const passwordHash = await PasswordService.hashPassword(input.password);

    // Map role to Prisma enum
    const userRole: UserRole =
      input.role === 'student'
        ? UserRole.STUDENT
        : input.role === 'instructor'
        ? UserRole.INSTRUCTOR
        : UserRole.ADMIN;

    // Create user and related entity in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create User
      const user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          role: userRole,
        },
      });

      // Create Student or Instructor if needed
      if (input.role === 'student' && input.trainingLevel) {
        const student = await tx.student.create({
          data: {
            name: input.name,
            email: input.email,
            phone: input.phone,
            trainingLevel: input.trainingLevel,
          },
        });

        // Link User to Student
        await tx.user.update({
          where: { id: user.id },
          data: { studentId: student.id },
        });

        return { user, studentId: student.id, instructorId: null };
      } else if (input.role === 'instructor') {
        const instructor = await tx.instructor.create({
          data: {
            name: input.name,
            email: input.email,
            phone: input.phone,
          },
        });

        // Link User to Instructor
        await tx.user.update({
          where: { id: user.id },
          data: { instructorId: instructor.id },
        });

        return { user, studentId: null, instructorId: instructor.id };
      }

      // Admin users don't need Student/Instructor records
      return { user, studentId: null, instructorId: null };
    });

    // Generate JWT token
    const token = generateToken({
      userId: result.user.id,
      email: result.user.email,
      role: input.role,
    });

    return {
      user: {
        id: result.user.id,
        email: result.user.email,
        role: result.user.role,
        studentId: result.studentId,
        instructorId: result.instructorId,
      },
      token,
    };
  }

  /**
   * Login a user
   */
  static async login(input: LoginInput): Promise<AuthResult> {
    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: {
        student: true,
        instructor: true,
      },
    });

    if (!user) {
      throw new Error('Invalid email or password');
    }

    // Check if user is active
    if (!user.isActive) {
      throw new Error('Account is inactive. Please contact support.');
    }

    // Verify password
    const isValidPassword = await PasswordService.verifyPassword(
      input.password,
      user.passwordHash
    );

    if (!isValidPassword) {
      throw new Error('Invalid email or password');
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Generate JWT token
    const role =
      user.role === UserRole.STUDENT
        ? 'student'
        : user.role === UserRole.INSTRUCTOR
        ? 'instructor'
        : 'admin';

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        studentId: user.studentId,
        instructorId: user.instructorId,
      },
      token,
    };
  }

  /**
   * Get current user information
   */
  static async getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        student: true,
        instructor: true,
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    const role =
      user.role === UserRole.STUDENT
        ? 'student'
        : user.role === UserRole.INSTRUCTOR
        ? 'instructor'
        : 'admin';

    return {
      id: user.id,
      email: user.email,
      role,
      emailVerified: user.emailVerified,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      studentId: user.studentId,
      instructorId: user.instructorId,
      student: user.student
        ? {
            id: user.student.id,
            name: user.student.name,
            trainingLevel: user.student.trainingLevel,
          }
        : null,
      instructor: user.instructor
        ? {
            id: user.instructor.id,
            name: user.instructor.name,
          }
        : null,
    };
  }
}

