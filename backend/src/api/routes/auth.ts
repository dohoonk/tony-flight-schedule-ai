import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { AuthService } from '../../services/auth/auth.service';
import { PasswordResetService } from '../../services/auth/password-reset.service';
import { z } from 'zod';

const router = Router();

/**
 * Validation schemas
 */
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['student', 'instructor', 'admin']),
  name: z.string().min(1, 'Name is required'),
  phone: z.string().optional(),
  trainingLevel: z
    .enum(['STUDENT_PILOT', 'PRIVATE_PILOT', 'INSTRUMENT_RATED'])
    .optional(),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post('/register', async (req: Request, res: Response) => {
  try {
    // Validate input
    const validated = registerSchema.parse(req.body);

    // Validate training level for students
    if (validated.role === 'student' && !validated.trainingLevel) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Training level is required for students',
      });
    }

    // Register user (validated is now guaranteed to have all required fields)
    const result = await AuthService.register({
      email: validated.email,
      password: validated.password,
      role: validated.role,
      name: validated.name,
      phone: validated.phone,
      trainingLevel: validated.trainingLevel,
    });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: result,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error.errors.map((e) => e.message).join(', '),
      });
    }

    if (error.message.includes('already exists')) {
      return res.status(409).json({
        error: 'Conflict',
        message: error.message,
      });
    }

    if (error.message.includes('Password validation')) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error.message,
      });
    }

    console.error('Registration error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to register user',
    });
  }
});

/**
 * POST /api/auth/login
 * Login a user
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    // Validate input
    const validated = loginSchema.parse(req.body);

    // Login user (validated is now guaranteed to have all required fields)
    const result = await AuthService.login({
      email: validated.email,
      password: validated.password,
    });

    res.json({
      success: true,
      message: 'Login successful',
      data: result,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error.errors.map((e) => e.message).join(', '),
      });
    }

    if (
      error.message.includes('Invalid email or password') ||
      error.message.includes('Account is inactive')
    ) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: error.message,
      });
    }

    console.error('Login error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to login',
    });
  }
});

/**
 * GET /api/auth/me
 * Get current user information
 */
router.get('/me', authenticate, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    const user = await AuthService.getCurrentUser(req.user.userId);

    res.json({
      success: true,
      data: user,
    });
  } catch (error: any) {
    if (error.message.includes('not found')) {
      return res.status(404).json({
        error: 'Not Found',
        message: error.message,
      });
    }

    console.error('Get current user error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to get user information',
    });
  }
});

/**
 * POST /api/auth/forgot-password
 * Request password reset
 */
router.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    const validated = forgotPasswordSchema.parse(req.body);
    const result = await PasswordResetService.requestPasswordReset(
      validated.email
    );

    res.json({
      success: result.success,
      message: result.message,
      ...(result.token && { token: result.token }), // Only in development
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error.errors.map((e) => e.message).join(', '),
      });
    }

    console.error('Forgot password error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to process password reset request',
    });
  }
});

/**
 * POST /api/auth/reset-password
 * Reset password using token
 */
router.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const validated = resetPasswordSchema.parse(req.body);
    const result = await PasswordResetService.resetPassword(
      validated.token,
      validated.password
    );

    res.json({
      success: result.success,
      message: result.message,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error.errors.map((e) => e.message).join(', '),
      });
    }

    if (
      error.message.includes('Invalid or expired') ||
      error.message.includes('Password validation')
    ) {
      return res.status(400).json({
        error: 'Bad Request',
        message: error.message,
      });
    }

    console.error('Reset password error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to reset password',
    });
  }
});

/**
 * POST /api/auth/change-password
 * Change password (authenticated users)
 */
router.post('/change-password', authenticate, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    const validated = changePasswordSchema.parse(req.body);
    const result = await PasswordResetService.changePassword(
      req.user.userId,
      validated.currentPassword,
      validated.newPassword
    );

    res.json({
      success: result.success,
      message: result.message,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: error.errors.map((e) => e.message).join(', '),
      });
    }

    if (
      error.message.includes('incorrect') ||
      error.message.includes('Password validation')
    ) {
      return res.status(400).json({
        error: 'Bad Request',
        message: error.message,
      });
    }

    console.error('Change password error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to change password',
    });
  }
});

/**
 * POST /api/auth/verify-email
 * Verify email address (basic implementation)
 */
router.post('/verify-email', authenticate, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
    }

    // Update user email verification status
    const prisma = (await import('../../config/database')).default;
    await prisma.user.update({
      where: { id: req.user.userId },
      data: { emailVerified: true },
    });

    res.json({
      success: true,
      message: 'Email verified successfully',
    });
  } catch (error: any) {
    console.error('Verify email error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to verify email',
    });
  }
});

export default router;

