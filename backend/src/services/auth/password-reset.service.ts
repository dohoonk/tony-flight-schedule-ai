import prisma from '../../config/database';
import { PasswordService } from './password.service';
import crypto from 'crypto';

/**
 * Password Reset Service
 * 
 * Handles password reset token generation and validation
 */
export class PasswordResetService {
  /**
   * Generate a secure random token
   */
  private static generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Request password reset - generates token and stores it
   */
  static async requestPasswordReset(email: string): Promise<{
    success: boolean;
    message: string;
    token?: string; // Only returned in development for testing
  }> {
    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email },
    });

    // Don't reveal if user exists (security best practice)
    if (!user) {
      return {
        success: true,
        message: 'If an account with that email exists, a password reset link has been sent.',
      };
    }

    // Generate reset token
    const resetToken = this.generateToken();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 1); // Token expires in 1 hour

    // Store token in database
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: resetToken,
        passwordResetExpires: expiresAt,
      },
    });

    // In production, send email with reset link
    // For now, we'll return the token in development
    const isDevelopment = process.env.NODE_ENV !== 'production';

    return {
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent.',
      ...(isDevelopment && { token: resetToken }), // Only in dev
    };
  }

  /**
   * Reset password using token
   */
  static async resetPassword(
    token: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    // Validate password strength
    const passwordValidation = PasswordService.validatePasswordStrength(
      newPassword
    );
    if (!passwordValidation.valid) {
      throw new Error(
        `Password validation failed: ${passwordValidation.errors.join(', ')}`
      );
    }

    // Find user by reset token
    const user = await prisma.user.findFirst({
      where: {
        passwordResetToken: token,
        passwordResetExpires: {
          gt: new Date(), // Token must not be expired
        },
      },
    });

    if (!user) {
      throw new Error('Invalid or expired password reset token');
    }

    // Hash new password
    const passwordHash = await PasswordService.hashPassword(newPassword);

    // Update password and clear reset token
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        passwordResetToken: null,
        passwordResetExpires: null,
      },
    });

    return {
      success: true,
      message: 'Password has been reset successfully',
    };
  }

  /**
   * Change password (for authenticated users)
   */
  static async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    // Get user
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Verify current password
    const isValidPassword = await PasswordService.verifyPassword(
      currentPassword,
      user.passwordHash
    );

    if (!isValidPassword) {
      throw new Error('Current password is incorrect');
    }

    // Validate new password strength
    const passwordValidation = PasswordService.validatePasswordStrength(
      newPassword
    );
    if (!passwordValidation.valid) {
      throw new Error(
        `Password validation failed: ${passwordValidation.errors.join(', ')}`
      );
    }

    // Hash new password
    const passwordHash = await PasswordService.hashPassword(newPassword);

    // Update password
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return {
      success: true,
      message: 'Password has been changed successfully',
    };
  }
}

