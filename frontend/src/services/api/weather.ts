import { api } from './client';

export interface WeatherEvaluation {
  flightId: string;
  currentRiskScore?: number;
  currentRiskLevel?: string;
  lastEvaluatedAt?: string;
  weatherSnapshot?: any;
  evaluation: {
    riskScore: number;
    riskLevel: string;
    isWithin24Hours: boolean;
    hoursUntilFlight: number;
  };
}

export interface WeatherRefreshResponse {
  message: string;
  evaluation: {
    riskScore: number;
    riskLevel: string;
    riskTier: string;
    segmentScores: Array<{
      location: string;
      score: number;
      tier: string;
    }>;
    evaluatedAt: string;
  };
  flight: {
    id: string;
    currentRiskScore: number;
    currentRiskLevel: string;
  };
}

/**
 * Weather API Service
 */
export const weatherAPI = {
  /**
   * Get current weather evaluation for a flight
   */
  get: async (flightId: string): Promise<WeatherEvaluation> => {
    const response = await api.get<WeatherEvaluation>(`/api/flights/${flightId}/weather`);
    return response.data;
  },

  /**
   * Manually refresh weather evaluation
   */
  refresh: async (flightId: string): Promise<WeatherRefreshResponse> => {
    const response = await api.post<WeatherRefreshResponse>(`/api/flights/${flightId}/weather/refresh`);
    return response.data;
  },
};

