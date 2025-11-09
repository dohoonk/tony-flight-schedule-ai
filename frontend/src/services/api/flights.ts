import { api } from './client';

export interface Flight {
  id: string;
  studentId: string;
  instructorId: string;
  scheduledDate: string;
  departureLocation: string;
  departureLat: number;
  departureLon: number;
  arrivalLocation: string;
  arrivalLat: number;
  arrivalLon: number;
  status: string;
  currentRiskScore?: number;
  currentRiskLevel?: string;
  student?: {
    id: string;
    name: string;
    email: string;
    trainingLevel: string;
  };
  instructor?: {
    id: string;
    name: string;
    email: string;
  };
  routeSegments?: Array<{
    id: string;
    sequence: number;
    latitude: number;
    longitude: number;
  }>;
}

export interface FlightListResponse {
  flights: Flight[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface CreateFlightRequest {
  studentId: string;
  instructorId: string;
  scheduledDate: string;
  departureLocation: string;
  departureLat: number;
  departureLon: number;
  arrivalLocation: string;
  arrivalLat: number;
  arrivalLon: number;
}

/**
 * Flight API Service
 */
export const flightAPI = {
  /**
   * List flights with optional filters
   */
  list: async (params?: {
    studentId?: string;
    instructorId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<FlightListResponse> => {
    const response = await api.get<FlightListResponse>('/api/flights', { params });
    return response.data;
  },

  /**
   * Get flight by ID
   */
  get: async (id: string): Promise<Flight> => {
    const response = await api.get<Flight>(`/api/flights/${id}`);
    return response.data;
  },

  /**
   * Create a new flight
   */
  create: async (data: CreateFlightRequest): Promise<Flight> => {
    const response = await api.post<Flight>('/api/flights', data);
    return response.data;
  },

  /**
   * Update a flight
   */
  update: async (id: string, data: Partial<CreateFlightRequest>): Promise<Flight> => {
    const response = await api.put<Flight>(`/api/flights/${id}`, data);
    return response.data;
  },

  /**
   * Cancel a flight
   */
  cancel: async (id: string): Promise<{ message: string; flight: Flight }> => {
    const response = await api.delete<{ message: string; flight: Flight }>(`/api/flights/${id}`);
    return response.data;
  },
};

