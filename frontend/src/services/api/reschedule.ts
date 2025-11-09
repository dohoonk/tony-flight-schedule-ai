import { api } from './client';

export interface RescheduleOption {
  index: number;
  date: string;
  reasoning: string;
  priority?: number;
  estimatedRiskScore?: number;
}

export interface RescheduleOptionsResponse {
  rescheduleId: string; // The reschedule record ID
  flightId: string;
  originalDate: string;
  status: string;
  options: RescheduleOption[];
  selectedDate?: string;
  confirmedBy?: string;
  confirmedAt?: string;
}

export interface GenerateRescheduleResponse {
  message: string;
  rescheduleId: string;
  options: Array<{
    index: number;
    date: string;
    startTime: string;
    reasoning: string;
    priority: number;
    estimatedRiskScore?: number;
  }>;
}

export interface ConfirmRescheduleRequest {
  rescheduleId: string;
  optionIndex: number;
}

/**
 * Reschedule API Service
 */
export const rescheduleAPI = {
  /**
   * Get reschedule options for a flight
   */
  getOptions: async (flightId: string): Promise<RescheduleOptionsResponse> => {
    const response = await api.get<RescheduleOptionsResponse>(`/api/flights/${flightId}/reschedule-options`);
    return response.data;
  },

  /**
   * Generate new reschedule options
   */
  generate: async (flightId: string, daysAhead: number = 7): Promise<GenerateRescheduleResponse> => {
    const response = await api.post<GenerateRescheduleResponse>(`/api/flights/${flightId}/reschedule/generate`, {
      daysAhead,
    });
    return response.data;
  },

  /**
   * Confirm a reschedule option
   */
  confirm: async (flightId: string, data: ConfirmRescheduleRequest): Promise<{ message: string; flight: any }> => {
    const response = await api.post<{ message: string; flight: any }>(`/api/flights/${flightId}/reschedule/confirm`, data);
    return response.data;
  },
};

