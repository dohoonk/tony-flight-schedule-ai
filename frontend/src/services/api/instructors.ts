import { api } from './client';

export interface Instructor {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  availability: {
    id: string;
    startTime: string;
    endTime: string;
    dayOfWeek: number | null;
    isRecurring: boolean;
  }[];
}

export interface InstructorsResponse {
  success: boolean;
  data: Instructor[];
}

export interface TimeSlot {
  date: string; // ISO date string (YYYY-MM-DD)
  time: string; // Time string (e.g., "11:00 AM")
  datetime: string; // Full ISO datetime string
}

export interface InstructorAvailabilityResponse {
  success: boolean;
  instructor: {
    id: string;
    name: string;
    email: string;
  };
  dateRange: {
    start: string;
    end: string;
  };
  slots: TimeSlot[];
  slotsByDate: Record<string, string[]>; // Date -> array of time strings
}

/**
 * Instructors API Service
 */
export const instructorsAPI = {
  /**
   * Get list of available instructors
   */
  async list(): Promise<InstructorsResponse> {
    const response = await api.get<InstructorsResponse>('/api/instructors');
    return response.data;
  },

  /**
   * Get available time slots for an instructor
   */
  async getAvailability(
    instructorId: string,
    startDate: string,
    endDate: string,
    durationHours?: number
  ): Promise<InstructorAvailabilityResponse> {
    const params = new URLSearchParams();
    params.append('startDate', startDate);
    params.append('endDate', endDate);
    if (durationHours) {
      params.append('durationHours', durationHours.toString());
    }

    const response = await api.get<InstructorAvailabilityResponse>(
      `/api/instructors/${instructorId}/availability?${params.toString()}`
    );
    return response.data;
  },
};
