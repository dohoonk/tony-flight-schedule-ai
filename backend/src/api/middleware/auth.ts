import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../../config/env';

/**
 * JWT Payload interface
 */
export interface JWTPayload {
  userId: string;
  email: string;
  role: 'student' | 'instructor' | 'admin';
  iat?: number;
  exp?: number;
}

/**
 * Extend Express Request to include user info
 */
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

/**
 * Authentication Middleware
 * 
 * Validates JWT tokens and attaches user info to request.
 */
export const authenticate = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'No authorization token provided',
      });
      return;
    }

    // Extract token from "Bearer <token>"
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : authHeader;

    if (!token) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid authorization header format',
      });
      return;
    }

    // Verify token
    if (!config.jwtSecret) {
      console.error('JWT_SECRET not configured');
      res.status(500).json({
        error: 'Server Error',
        message: 'Authentication not configured',
      });
      return;
    }

    const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;

    // Attach user info to request
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid or expired token',
      });
      return;
    }

    console.error('Authentication error:', error);
    res.status(500).json({
      error: 'Server Error',
      message: 'Authentication failed',
    });
  }
};

/**
 * Optional Authentication Middleware
 * 
 * Attaches user info if token is present, but doesn't require it.
 */
export const optionalAuthenticate = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader) {
      const token = authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : authHeader;

      if (token && config.jwtSecret) {
        try {
          const decoded = jwt.verify(token, config.jwtSecret) as JWTPayload;
          req.user = {
            userId: decoded.userId,
            email: decoded.email,
            role: decoded.role,
          };
        } catch (error) {
          // Invalid token, but continue without user
          req.user = undefined;
        }
      }
    }

    next();
  } catch (error) {
    // Continue without authentication
    next();
  }
};

/**
 * Role-based Access Control Middleware
 * 
 * Restricts access to specific roles.
 */
export const requireRole = (...allowedRoles: Array<'student' | 'instructor' | 'admin'>) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: 'Forbidden',
        message: `Access denied. Required roles: ${allowedRoles.join(', ')}`,
      });
      return;
    }

    next();
  };
};

/**
 * Generate JWT Token
 * 
 * Utility function to generate tokens (for testing or login endpoints).
 */
export const generateToken = (payload: {
  userId: string;
  email: string;
  role: 'student' | 'instructor' | 'admin';
}): string => {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET not configured');
  }

  return jwt.sign(
    {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
    },
    config.jwtSecret,
    {
      expiresIn: config.jwtExpiresIn || '7d',
    } as jwt.SignOptions
  );
};

