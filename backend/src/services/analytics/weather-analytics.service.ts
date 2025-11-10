import prisma from '../../config/database';

/**
 * Weather Analytics Service
 * 
 * Provides analytics and insights from logged weather evaluations.
 */
export class WeatherAnalyticsService {
  /**
   * Get evaluation statistics for a time period
   */
  static async getEvaluationStats(options: {
    startDate?: Date;
    endDate?: Date;
    flightId?: string;
    trainingLevel?: string;
  } = {}): Promise<{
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
  }> {
    const { startDate, endDate, flightId, trainingLevel } = options;

    // Build where clause
    const where: any = {};
    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = startDate;
      if (endDate) where.timestamp.lte = endDate;
    }
    if (flightId) {
      where.flightId = flightId;
    }

    // Get all snapshots with flight and student data
    const snapshots = await prisma.weatherSnapshot.findMany({
      where,
      include: {
        flight: {
          include: {
            student: true,
          },
        },
      },
      orderBy: {
        timestamp: 'asc',
      },
    });

    // Filter by training level if specified
    const filteredSnapshots = trainingLevel
      ? snapshots.filter((s) => s.flight.student.trainingLevel === trainingLevel)
      : snapshots;

    const totalEvaluations = filteredSnapshots.length;
    const uniqueFlights = new Set(filteredSnapshots.map((s) => s.flightId));
    const totalFlights = uniqueFlights.size;

    // Risk distribution
    const riskDistribution = {
      safe: filteredSnapshots.filter((s) => s.riskLevel === 'SAFE').length,
      caution: filteredSnapshots.filter((s) => s.riskLevel === 'CAUTION').length,
      highRisk: filteredSnapshots.filter((s) => s.riskLevel === 'HIGH_RISK').length,
    };

    // Average risk score
    const totalScore = filteredSnapshots.reduce((sum, s) => sum + s.riskScore, 0);
    const averageRiskScore = totalEvaluations > 0 ? totalScore / totalEvaluations : 0;

    // Risk score distribution (0-25, 26-60, 61-100)
    const scoreRanges = [
      { min: 0, max: 25, label: '0-25 (Safe)' },
      { min: 26, max: 60, label: '26-60 (Caution)' },
      { min: 61, max: 100, label: '61-100 (High Risk)' },
    ];

    const riskScoreDistribution = scoreRanges.map((range) => {
      const count = filteredSnapshots.filter(
        (s) => s.riskScore >= range.min && s.riskScore <= range.max
      ).length;
      return {
        range: range.label,
        count,
        percentage: totalEvaluations > 0 ? (count / totalEvaluations) * 100 : 0,
      };
    });

    // By training level
    const byTrainingLevelMap = new Map<string, any>();
    filteredSnapshots.forEach((snapshot) => {
      const level = snapshot.flight.student.trainingLevel;
      if (!byTrainingLevelMap.has(level)) {
        byTrainingLevelMap.set(level, {
          trainingLevel: level,
          total: 0,
          totalScore: 0,
          riskDistribution: { safe: 0, caution: 0, highRisk: 0 },
        });
      }
      const stats = byTrainingLevelMap.get(level)!;
      stats.total++;
      stats.totalScore += snapshot.riskScore;
      if (snapshot.riskLevel === 'SAFE') stats.riskDistribution.safe++;
      else if (snapshot.riskLevel === 'CAUTION') stats.riskDistribution.caution++;
      else if (snapshot.riskLevel === 'HIGH_RISK') stats.riskDistribution.highRisk++;
    });

    const byTrainingLevel = Array.from(byTrainingLevelMap.values()).map((stats) => ({
      trainingLevel: stats.trainingLevel,
      total: stats.total,
      averageScore: stats.total > 0 ? stats.totalScore / stats.total : 0,
      riskDistribution: stats.riskDistribution,
    }));

    // By location type
    const byLocationTypeMap = new Map<string, any>();
    filteredSnapshots.forEach((snapshot) => {
      const type = snapshot.locationType;
      if (!byLocationTypeMap.has(type)) {
        byLocationTypeMap.set(type, { total: 0, totalScore: 0 });
      }
      const stats = byLocationTypeMap.get(type)!;
      stats.total++;
      stats.totalScore += snapshot.riskScore;
    });

    const byLocationType = Array.from(byLocationTypeMap.entries()).map(([type, stats]) => ({
      locationType: type,
      total: stats.total,
      averageScore: stats.total > 0 ? stats.totalScore / stats.total : 0,
    }));

    // Time series (group by date)
    const timeSeriesMap = new Map<string, { count: number; totalScore: number }>();
    filteredSnapshots.forEach((snapshot) => {
      const dateKey = snapshot.timestamp.toISOString().split('T')[0];
      if (!timeSeriesMap.has(dateKey)) {
        timeSeriesMap.set(dateKey, { count: 0, totalScore: 0 });
      }
      const stats = timeSeriesMap.get(dateKey)!;
      stats.count++;
      stats.totalScore += snapshot.riskScore;
    });

    const timeSeries = Array.from(timeSeriesMap.entries())
      .map(([date, stats]) => ({
        date,
        count: stats.count,
        averageScore: stats.count > 0 ? stats.totalScore / stats.count : 0,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalEvaluations,
      totalFlights,
      riskDistribution,
      averageRiskScore: Math.round(averageRiskScore * 100) / 100,
      riskScoreDistribution,
      byTrainingLevel,
      byLocationType,
      timeSeries,
    };
  }

  /**
   * Get risk trend analysis for a flight
   */
  static async getFlightRiskTrend(flightId: string): Promise<{
    flightId: string;
    evaluations: Array<{
      timestamp: Date;
      riskScore: number;
      riskLevel: string;
      locationType: string;
    }>;
    trend: 'improving' | 'worsening' | 'stable';
    averageScore: number;
    scoreChange: number; // Change from first to last evaluation
  }> {
    const snapshots = await prisma.weatherSnapshot.findMany({
      where: { flightId },
      orderBy: { timestamp: 'asc' },
    });

    if (snapshots.length === 0) {
      throw new Error(`No evaluations found for flight ${flightId}`);
    }

    const evaluations = snapshots.map((s) => ({
      timestamp: s.timestamp,
      riskScore: s.riskScore,
      riskLevel: s.riskLevel,
      locationType: s.locationType,
    }));

    const firstScore = snapshots[0].riskScore;
    const lastScore = snapshots[snapshots.length - 1].riskScore;
    const scoreChange = lastScore - firstScore;

    // Determine trend
    let trend: 'improving' | 'worsening' | 'stable' = 'stable';
    if (scoreChange < -5) trend = 'improving';
    else if (scoreChange > 5) trend = 'worsening';

    const totalScore = snapshots.reduce((sum, s) => sum + s.riskScore, 0);
    const averageScore = totalScore / snapshots.length;

    return {
      flightId,
      evaluations,
      trend,
      averageScore: Math.round(averageScore * 100) / 100,
      scoreChange: Math.round(scoreChange * 100) / 100,
    };
  }

  /**
   * Get high-risk patterns analysis
   */
  static async getHighRiskPatterns(options: {
    startDate?: Date;
    endDate?: Date;
    minScore?: number;
  } = {}): Promise<{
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
      averageScore: number;
    }>;
    byDayOfWeek: Array<{
      day: string;
      count: number;
      averageScore: number;
    }>;
  }> {
    const { startDate, endDate, minScore = 61 } = options;

    const where: any = {
      riskScore: { gte: minScore },
    };

    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = startDate;
      if (endDate) where.timestamp.lte = endDate;
    }

    const snapshots = await prisma.weatherSnapshot.findMany({
      where,
      orderBy: { timestamp: 'desc' },
    });

    const totalHighRisk = snapshots.length;

    // Common factors
    const commonFactors = {
      thunderstorms: snapshots.filter((s) => s.hasThunderstorm).length,
      icing: snapshots.filter((s) => s.hasIcing).length,
      lowVisibility: snapshots.filter((s) => (s.visibilitySm || s.visibilityMeters) && 
        (s.visibilitySm ? s.visibilitySm < 3 : (s.visibilityMeters! / 1609.34) < 3)).length,
      lowCeiling: snapshots.filter((s) => (s.ceilingFt || s.estimatedCeilingFt) && 
        (s.ceilingFt || s.estimatedCeilingFt)! < 1000).length,
      highWind: snapshots.filter((s) => s.windSpeedKt && s.windSpeedKt > 20).length,
    };

    // By time of day
    const byHourMap = new Map<number, { count: number; totalScore: number }>();
    snapshots.forEach((s) => {
      const hour = s.timestamp.getHours();
      if (!byHourMap.has(hour)) {
        byHourMap.set(hour, { count: 0, totalScore: 0 });
      }
      const stats = byHourMap.get(hour)!;
      stats.count++;
      stats.totalScore += s.riskScore;
    });

    const byTimeOfDay = Array.from(byHourMap.entries())
      .map(([hour, stats]) => ({
        hour,
        count: stats.count,
        averageScore: stats.count > 0 ? stats.totalScore / stats.count : 0,
      }))
      .sort((a, b) => a.hour - b.hour);

    // By day of week
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const byDayMap = new Map<number, { count: number; totalScore: number }>();
    snapshots.forEach((s) => {
      const day = s.timestamp.getDay();
      if (!byDayMap.has(day)) {
        byDayMap.set(day, { count: 0, totalScore: 0 });
      }
      const stats = byDayMap.get(day)!;
      stats.count++;
      stats.totalScore += s.riskScore;
    });

    const byDayOfWeek = Array.from(byDayMap.entries())
      .map(([day, stats]) => ({
        day: days[day],
        count: stats.count,
        averageScore: stats.count > 0 ? stats.totalScore / stats.count : 0,
      }))
      .sort((a, b) => days.indexOf(a.day) - days.indexOf(b.day));

    return {
      totalHighRisk,
      commonFactors,
      byTimeOfDay,
      byDayOfWeek,
    };
  }

  /**
   * Get evaluation accuracy metrics (comparing predictions vs actual outcomes)
   * This would require tracking actual flight outcomes, which we don't have yet
   * but we can prepare the structure for future enhancement
   */
  static async getAccuracyMetrics(): Promise<{
    message: string;
    note: string;
  }> {
    return {
      message: 'Accuracy metrics require tracking actual flight outcomes',
      note: 'This feature requires storing flight completion status and comparing predicted vs actual weather conditions. Future enhancement.',
    };
  }

  /**
   * Get weather conflicts statistics (HIGH_RISK flights)
   */
  static async getWeatherConflicts(options: {
    startDate?: Date;
    endDate?: Date;
  } = {}): Promise<{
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
  }> {
    const { startDate, endDate } = options;

    // Build where clause for flights with HIGH_RISK
    const where: any = {
      currentRiskLevel: 'HIGH_RISK',
    };

    // Filter by when the conflict was detected (using scheduledDate)
    if (startDate || endDate) {
      where.scheduledDate = {};
      if (startDate) where.scheduledDate.gte = startDate;
      if (endDate) where.scheduledDate.lte = endDate;
    }

    // Get all HIGH_RISK flights with student data
    const highRiskFlights = await prisma.flight.findMany({
      where,
      include: {
        student: true,
      },
      orderBy: {
        scheduledDate: 'asc',
      },
    });

    const totalConflicts = highRiskFlights.length;

    // Group by date (day) based on scheduledDate
    const conflictsByDateMap = new Map<string, number>();
    highRiskFlights.forEach((flight) => {
      const dateKey = flight.scheduledDate.toISOString().split('T')[0]; // YYYY-MM-DD
      conflictsByDateMap.set(dateKey, (conflictsByDateMap.get(dateKey) || 0) + 1);
    });

    const conflictsByDate = Array.from(conflictsByDateMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Group by training level - include all training levels even if 0
    const allTrainingLevels = ['STUDENT_PILOT', 'PRIVATE_PILOT', 'INSTRUMENT_RATED'];
    const trainingLevelCounts = new Map<string, number>();
    
    // Initialize all training levels to 0
    allTrainingLevels.forEach((level) => {
      trainingLevelCounts.set(level, 0);
    });
    
    // Count actual conflicts by training level
    highRiskFlights.forEach((flight) => {
      const level = flight.student.trainingLevel;
      trainingLevelCounts.set(level, (trainingLevelCounts.get(level) || 0) + 1);
    });

    const conflictsByTrainingLevel = Array.from(trainingLevelCounts.entries())
      .map(([trainingLevel, count]) => ({
        trainingLevel,
        count,
        percentage: totalConflicts > 0 ? (count / totalConflicts) * 100 : 0,
      }))
      .sort((a, b) => {
        // Sort by count (descending), but keep all levels visible)
        if (b.count !== a.count) {
          return b.count - a.count;
        }
        // If counts are equal, maintain consistent order
        return allTrainingLevels.indexOf(a.trainingLevel) - allTrainingLevels.indexOf(b.trainingLevel);
      });

    // Group by status
    const statusCounts = new Map<string, number>();
    highRiskFlights.forEach((flight) => {
      statusCounts.set(flight.status, (statusCounts.get(flight.status) || 0) + 1);
    });

    const conflictsByStatus = Array.from(statusCounts.entries())
      .map(([status, count]) => ({
        status,
        count,
        percentage: totalConflicts > 0 ? (count / totalConflicts) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Average risk score
    const totalScore = highRiskFlights.reduce((sum, flight) => sum + (flight.currentRiskScore || 0), 0);
    const averageRiskScore = totalConflicts > 0 ? totalScore / totalConflicts : 0;

    // Time series (daily counts)
    const timeSeriesMap = new Map<string, number>();
    highRiskFlights.forEach((flight) => {
      const dateKey = flight.scheduledDate.toISOString().split('T')[0];
      timeSeriesMap.set(dateKey, (timeSeriesMap.get(dateKey) || 0) + 1);
    });

    const timeSeries = Array.from(timeSeriesMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalConflicts,
      conflictsByDate,
      conflictsByTrainingLevel,
      conflictsByStatus,
      averageRiskScore,
      timeSeries,
    };
  }
}

