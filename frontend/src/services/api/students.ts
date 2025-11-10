import { api } from './client';

export interface StudentProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  trainingLevel: 'STUDENT_PILOT' | 'PRIVATE_PILOT' | 'INSTRUMENT_RATED';
  createdAt: string;
  updatedAt: string;
}

export interface UpdateStudentProfileInput {
  name?: string;
  trainingLevel?: 'STUDENT_PILOT' | 'PRIVATE_PILOT' | 'INSTRUMENT_RATED';
  phone?: string;
}

export const studentsAPI = {
  /**
   * Get current student's profile
   */
  async getProfile(): Promise<StudentProfile> {
    const response = await api.get<StudentProfile>('/api/students/profile');
    return response.data;
  },

  /**
   * Update current student's profile
   */
  async updateProfile(data: UpdateStudentProfileInput): Promise<StudentProfile> {
    const response = await api.put<StudentProfile>('/api/students/profile', data);
    return response.data;
  },
};

