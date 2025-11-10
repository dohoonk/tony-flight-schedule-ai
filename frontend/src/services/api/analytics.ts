import { api } from './client';

export interface WeatherStats {
  totalEvaluations: number;
  totalFlights: number;
  riskDistribution: {
    safe: number;
    caution: number;
    highRisk: number;
  };
  averageRiskScore: number;
  riskScoreDistribution: Array<{
    range: string;
    count: number;
    percentage: number;
  }>;
  byTrainingLevel: Array<{
    trainingLevel: string;
    total: number;
    averageScore: number;
    riskDistribution: {
      safe: number;
      caution: number;
      highRisk: number;
    };
  }>;
  byLocationType: Array<{
    locationType: string;
    total: number;
    averageScore: number;
  }>;
  timeSeries: Array<{
    date: string;
    count: number;
    averageScore: number;
  }>;
}

export interface FlightRiskTrend {
  flightId: string;
  evaluations: Array<{
    timestamp: string;
    riskScore: number;
    riskLevel: string;
  }>;
  trend: 'improving' | 'worsening' | 'stable';
  averageScore: number;
  scoreChange: number;
}

export interface HighRiskPatterns {
  totalHighRisk: number;
  commonFactors: {
    thunderstorms: number;
    icing: number;
    lowVisibility: number;
    lowCeiling: number;
    highWind: number;
  };
  byTimeOfDay: Array<{
    hour: number;
    count: number;
    percentage: number;
  }>;
  byDayOfWeek: Array<{
    day: string;
    count: number;
    percentage: number;
  }>;
}

export interface BookingStats {
  totalBookings: number;
  bookingsByDate: Array<{
    date: string;
    count: number;
  }>;
  bookingsByStatus: Array<{
    status: string;
    count: number;
    percentage: number;
  }>;
  bookingsByTrainingLevel: Array<{
    trainingLevel: string;
    count: number;
    percentage: number;
  }>;
  timeSeries: Array<{
    date: string;
    count: number;
  }>;
}

export interface WeatherConflicts {
  totalConflicts: number;
  conflictsByDate: Array<{
    date: string;
    count: number;
  }>;
  conflictsByTrainingLevel: Array<{
    trainingLevel: string;
    count: number;
    percentage: number;
  }>;
  conflictsByStatus: Array<{
    status: string;
    count: number;
    percentage: number;
  }>;
  averageRiskScore: number;
  timeSeries: Array<{
    date: string;
    count: number;
  }>;
}

export interface SuccessfulReschedules {
  totalSuccessful: number;
  reschedulesByDate: Array<{
    date: string;
    count: number;
  }>;
  reschedulesByTrainingLevel: Array<{
    trainingLevel: string;
    count: number;
    percentage: number;
  }>;
  averageTimeToConfirm: number; // in hours
  timeSeries: Array<{
    date: string;
    count: number;
  }>;
}

export interface AverageReschedulingTime {
  averageTimeHours: number;
  averageTimeDays: number;
  totalReschedules: number;
  timeDistribution: Array<{
    range: string;
    count: number;
    percentage: number;
  }>;
}

export interface AnalyticsQueryParams {
  startDate?: string;
  endDate?: string;
  flightId?: string;
  trainingLevel?: string;
  minScore?: number;
}

export const analyticsAPI = {
  /**
   * Get weather evaluation statistics
   */
  async getWeatherStats(params?: AnalyticsQueryParams): Promise<WeatherStats> {
    const queryParams = new URLSearchParams();
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);
    if (params?.flightId) queryParams.append('flightId', params.flightId);
    if (params?.trainingLevel) queryParams.append('trainingLevel', params.trainingLevel);

    const response = await api.get(`/api/analytics/weather/stats?${queryParams.toString()}`);
    return response.data;
  },

  /**
   * Get risk trend for a specific flight
   */
  async getFlightRiskTrend(flightId: string): Promise<FlightRiskTrend> {
    const response = await api.get(`/api/analytics/weather/flight/${flightId}/trend`);
    return response.data;
  },

  /**
   * Get high-risk weather patterns
   */
  async getHighRiskPatterns(params?: AnalyticsQueryParams): Promise<HighRiskPatterns> {
    const queryParams = new URLSearchParams();
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);
    if (params?.minScore) queryParams.append('minScore', params.minScore.toString());

    const response = await api.get(`/api/analytics/weather/high-risk-patterns?${queryParams.toString()}`);
    return response.data;
  },

  /**
   * Get accuracy metrics (admin only)
   */
  async getAccuracyMetrics(): Promise<any> {
    const response = await api.get('/api/analytics/weather/accuracy');
    return response.data;
  },

  /**
   * Get booking statistics
   */
  async getBookingStats(params?: AnalyticsQueryParams): Promise<BookingStats> {
    const queryParams = new URLSearchParams();
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);

    const response = await api.get(`/api/analytics/bookings?${queryParams.toString()}`);
    return response.data;
  },

  /**
   * Get weather conflicts statistics
   */
  async getWeatherConflicts(params?: AnalyticsQueryParams): Promise<WeatherConflicts> {
    const queryParams = new URLSearchParams();
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);

    const response = await api.get(`/api/analytics/weather/conflicts?${queryParams.toString()}`);
    return response.data;
  },

  /**
   * Get successful reschedules statistics
   */
  async getSuccessfulReschedules(params?: AnalyticsQueryParams): Promise<SuccessfulReschedules> {
    const queryParams = new URLSearchParams();
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);

    const response = await api.get(`/api/analytics/reschedules/successful?${queryParams.toString()}`);
    return response.data;
  },

  /**
   * Get average rescheduling time statistics
   */
  async getAverageReschedulingTime(params?: AnalyticsQueryParams): Promise<AverageReschedulingTime> {
    const queryParams = new URLSearchParams();
    if (params?.startDate) queryParams.append('startDate', params.startDate);
    if (params?.endDate) queryParams.append('endDate', params.endDate);

    const response = await api.get(`/api/analytics/reschedules/average-time?${queryParams.toString()}`);
    return response.data;
  },
};

