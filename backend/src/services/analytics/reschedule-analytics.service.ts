import prisma from '../../config/database';

/**
 * Reschedule Analytics Service
 * 
 * Provides analytics and insights for rescheduling operations.
 */
export class RescheduleAnalyticsService {
  /**
   * Get successful reschedules statistics
   * A reschedule is considered successful when status = 'confirmed' and confirmedAt is set
   */
  static async getSuccessfulReschedules(options: {
    startDate?: Date;
    endDate?: Date;
  } = {}): Promise<{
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
  }> {
    const { startDate, endDate } = options;

    // Build where clause for confirmed reschedules
    const where: any = {
      status: 'confirmed',
      confirmedAt: {
        not: null,
      },
    };

    // Filter by confirmation date
    if (startDate || endDate) {
      where.confirmedAt = {
        ...where.confirmedAt,
      };
      if (startDate) {
        where.confirmedAt.gte = startDate;
      }
      if (endDate) {
        where.confirmedAt.lte = endDate;
      }
    }

    // Get all confirmed reschedules with flight and student data
    const confirmedReschedules = await prisma.reschedule.findMany({
      where,
      include: {
        flight: {
          include: {
            student: true,
          },
        },
      },
      orderBy: {
        confirmedAt: 'asc',
      },
    });

    const totalSuccessful = confirmedReschedules.length;

    // Group by date (day) based on confirmedAt
    const reschedulesByDateMap = new Map<string, number>();
    confirmedReschedules.forEach((reschedule) => {
      if (reschedule.confirmedAt) {
        const dateKey = reschedule.confirmedAt.toISOString().split('T')[0]; // YYYY-MM-DD
        reschedulesByDateMap.set(dateKey, (reschedulesByDateMap.get(dateKey) || 0) + 1);
      }
    });

    const reschedulesByDate = Array.from(reschedulesByDateMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Group by training level - include all training levels even if 0
    const allTrainingLevels = ['STUDENT_PILOT', 'PRIVATE_PILOT', 'INSTRUMENT_RATED'];
    const trainingLevelCounts = new Map<string, number>();
    
    // Initialize all training levels to 0
    allTrainingLevels.forEach((level) => {
      trainingLevelCounts.set(level, 0);
    });
    
    // Count actual reschedules by training level
    confirmedReschedules.forEach((reschedule) => {
      const level = reschedule.flight.student.trainingLevel;
      trainingLevelCounts.set(level, (trainingLevelCounts.get(level) || 0) + 1);
    });

    const reschedulesByTrainingLevel = Array.from(trainingLevelCounts.entries())
      .map(([trainingLevel, count]) => ({
        trainingLevel,
        count,
        percentage: totalSuccessful > 0 ? (count / totalSuccessful) * 100 : 0,
      }))
      .sort((a, b) => {
        // Sort by count (descending), but keep all levels visible
        if (b.count !== a.count) {
          return b.count - a.count;
        }
        // If counts are equal, maintain consistent order
        return allTrainingLevels.indexOf(a.trainingLevel) - allTrainingLevels.indexOf(b.trainingLevel);
      });

    // Calculate average time to confirm (from createdAt to confirmedAt)
    let totalTimeToConfirm = 0;
    let validTimeCount = 0;
    
    confirmedReschedules.forEach((reschedule) => {
      if (reschedule.confirmedAt) {
        const timeDiff = reschedule.confirmedAt.getTime() - reschedule.createdAt.getTime();
        const hoursDiff = timeDiff / (1000 * 60 * 60); // Convert to hours
        totalTimeToConfirm += hoursDiff;
        validTimeCount++;
      }
    });

    const averageTimeToConfirm = validTimeCount > 0 ? totalTimeToConfirm / validTimeCount : 0;

    // Time series (daily counts)
    const timeSeriesMap = new Map<string, number>();
    confirmedReschedules.forEach((reschedule) => {
      if (reschedule.confirmedAt) {
        const dateKey = reschedule.confirmedAt.toISOString().split('T')[0];
        timeSeriesMap.set(dateKey, (timeSeriesMap.get(dateKey) || 0) + 1);
      }
    });

    const timeSeries = Array.from(timeSeriesMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalSuccessful,
      reschedulesByDate,
      reschedulesByTrainingLevel,
      averageTimeToConfirm,
      timeSeries,
    };
  }

  /**
   * Get average rescheduling time statistics
   * Calculates the average time from when a reschedule is created to when it's confirmed
   */
  static async getAverageReschedulingTime(options: {
    startDate?: Date;
    endDate?: Date;
  } = {}): Promise<{
    averageTimeHours: number;
    averageTimeDays: number;
    totalReschedules: number;
    timeDistribution: Array<{
      range: string;
      count: number;
      percentage: number;
    }>;
  }> {
    const { startDate, endDate } = options;

    // Build where clause for confirmed reschedules
    const where: any = {
      status: 'confirmed',
      confirmedAt: {
        not: null,
      },
    };

    // Filter by confirmation date
    if (startDate || endDate) {
      where.confirmedAt = {
        ...where.confirmedAt,
      };
      if (startDate) {
        where.confirmedAt.gte = startDate;
      }
      if (endDate) {
        where.confirmedAt.lte = endDate;
      }
    }

    // Get all confirmed reschedules
    const confirmedReschedules = await prisma.reschedule.findMany({
      where,
      select: {
        createdAt: true,
        confirmedAt: true,
      },
    });

    const totalReschedules = confirmedReschedules.length;

    // Calculate time differences
    const timeDifferences: number[] = []; // in hours
    confirmedReschedules.forEach((reschedule) => {
      if (reschedule.confirmedAt) {
        const timeDiff = reschedule.confirmedAt.getTime() - reschedule.createdAt.getTime();
        const hoursDiff = timeDiff / (1000 * 60 * 60); // Convert to hours
        timeDifferences.push(hoursDiff);
      }
    });

    // Calculate average
    const totalHours = timeDifferences.reduce((sum, hours) => sum + hours, 0);
    const averageTimeHours = totalReschedules > 0 ? totalHours / totalReschedules : 0;
    const averageTimeDays = averageTimeHours / 24;

    // Time distribution (0-6h, 6-24h, 24-48h, 48h+)
    const timeRanges = [
      { min: 0, max: 6, label: '0-6 hours' },
      { min: 6, max: 24, label: '6-24 hours' },
      { min: 24, max: 48, label: '24-48 hours' },
      { min: 48, max: Infinity, label: '48+ hours' },
    ];

    const timeDistribution = timeRanges.map((range) => {
      const count = timeDifferences.filter(
        (hours) => hours >= range.min && hours < range.max
      ).length;
      return {
        range: range.label,
        count,
        percentage: totalReschedules > 0 ? (count / totalReschedules) * 100 : 0,
      };
    });

    return {
      averageTimeHours,
      averageTimeDays,
      totalReschedules,
      timeDistribution,
    };
  }
}

