import { api } from './client';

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

export interface AuthResponse {
  success: boolean;
  message: string;
  data: {
    user: {
      id: string;
      email: string;
      role: string;
      studentId?: string | null;
      instructorId?: string | null;
    };
    token: string;
  };
}

export interface UserInfo {
  id: string;
  email: string;
  role: string;
  emailVerified: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
  studentId: string | null;
  instructorId: string | null;
  student: {
    id: string;
    name: string;
    trainingLevel: string;
  } | null;
  instructor: {
    id: string;
    name: string;
  } | null;
}

/**
 * Authentication API
 */
export const authAPI = {
  /**
   * Register a new user
   */
  async register(input: RegisterInput): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/api/auth/register', input);
    return response.data;
  },

  /**
   * Login a user
   */
  async login(input: LoginInput): Promise<AuthResponse> {
    const response = await api.post<AuthResponse>('/api/auth/login', input);
    return response.data;
  },

  /**
   * Get current user information
   */
  async getCurrentUser(): Promise<{ success: boolean; data: UserInfo }> {
    const response = await api.get<{ success: boolean; data: UserInfo }>(
      '/api/auth/me'
    );
    return response.data;
  },

  /**
   * Request password reset
   */
  async forgotPassword(email: string): Promise<{ success: boolean; message: string; token?: string }> {
    const response = await api.post<{ success: boolean; message: string; token?: string }>(
      '/api/auth/forgot-password',
      { email }
    );
    return response.data;
  },

  /**
   * Reset password with token
   */
  async resetPassword(token: string, password: string): Promise<{ success: boolean; message: string }> {
    const response = await api.post<{ success: boolean; message: string }>(
      '/api/auth/reset-password',
      { token, password }
    );
    return response.data;
  },

  /**
   * Change password (authenticated)
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    const response = await api.post<{ success: boolean; message: string }>(
      '/api/auth/change-password',
      { currentPassword, newPassword }
    );
    return response.data;
  },
};

