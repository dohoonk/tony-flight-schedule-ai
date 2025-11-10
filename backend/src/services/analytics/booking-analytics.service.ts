import prisma from '../../config/database';

/**
 * Booking Analytics Service
 * 
 * Provides analytics and insights for flight bookings.
 */
export class BookingAnalyticsService {
  /**
   * Get booking statistics for a time period
   */
  static async getBookingStats(options: {
    startDate?: Date;
    endDate?: Date;
  } = {}): Promise<{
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
  }> {
    const { startDate, endDate } = options;

    // Build where clause
    const where: any = {};
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = startDate;
      if (endDate) where.createdAt.lte = endDate;
    }

    // Get all flights with student data
    const flights = await prisma.flight.findMany({
      where,
      include: {
        student: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    const totalBookings = flights.length;

    // Group by date (day)
    const bookingsByDateMap = new Map<string, number>();
    flights.forEach((flight) => {
      const dateKey = flight.createdAt.toISOString().split('T')[0]; // YYYY-MM-DD
      bookingsByDateMap.set(dateKey, (bookingsByDateMap.get(dateKey) || 0) + 1);
    });

    const bookingsByDate = Array.from(bookingsByDateMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Group by status
    const statusCounts = new Map<string, number>();
    flights.forEach((flight) => {
      statusCounts.set(flight.status, (statusCounts.get(flight.status) || 0) + 1);
    });

    const bookingsByStatus = Array.from(statusCounts.entries())
      .map(([status, count]) => ({
        status,
        count,
        percentage: totalBookings > 0 ? (count / totalBookings) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Group by training level - include all training levels even if 0
    const allTrainingLevels = ['STUDENT_PILOT', 'PRIVATE_PILOT', 'INSTRUMENT_RATED'];
    const trainingLevelCounts = new Map<string, number>();
    
    // Initialize all training levels to 0
    allTrainingLevels.forEach((level) => {
      trainingLevelCounts.set(level, 0);
    });
    
    // Count actual bookings by training level
    flights.forEach((flight) => {
      const level = flight.student.trainingLevel;
      trainingLevelCounts.set(level, (trainingLevelCounts.get(level) || 0) + 1);
    });

    const bookingsByTrainingLevel = Array.from(trainingLevelCounts.entries())
      .map(([trainingLevel, count]) => ({
        trainingLevel,
        count,
        percentage: totalBookings > 0 ? (count / totalBookings) * 100 : 0,
      }))
      .sort((a, b) => {
        // Sort by count (descending), but keep all levels visible
        if (b.count !== a.count) {
          return b.count - a.count;
        }
        // If counts are equal, maintain consistent order
        return allTrainingLevels.indexOf(a.trainingLevel) - allTrainingLevels.indexOf(b.trainingLevel);
      });

    // Time series (daily counts)
    const timeSeriesMap = new Map<string, number>();
    flights.forEach((flight) => {
      const dateKey = flight.createdAt.toISOString().split('T')[0];
      timeSeriesMap.set(dateKey, (timeSeriesMap.get(dateKey) || 0) + 1);
    });

    const timeSeries = Array.from(timeSeriesMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      totalBookings,
      bookingsByDate,
      bookingsByStatus,
      bookingsByTrainingLevel,
      timeSeries,
    };
  }
}

