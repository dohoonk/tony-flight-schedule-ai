import { Router, Request, Response } from 'express';
import { authenticate, requireRole } from '../middleware/auth';
import { WeatherAnalyticsService } from '../../services/analytics/weather-analytics.service';
import { BookingAnalyticsService } from '../../services/analytics/booking-analytics.service';
import { RescheduleAnalyticsService } from '../../services/analytics/reschedule-analytics.service';

const router = Router();

/**
 * GET /api/analytics/weather/stats
 * Get weather evaluation statistics
 * 
 * Query params:
 * - startDate: ISO date string (optional)
 * - endDate: ISO date string (optional)
 * - flightId: Flight ID (optional)
 * - trainingLevel: Training level filter (optional)
 */
router.get('/weather/stats', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, flightId, trainingLevel } = req.query;

    const stats = await WeatherAnalyticsService.getEvaluationStats({
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
      flightId: flightId as string | undefined,
      trainingLevel: trainingLevel as string | undefined,
    });

    res.json(stats);
  } catch (error) {
    console.error('Error fetching weather stats:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch weather statistics',
    });
  }
});

/**
 * GET /api/analytics/weather/flight/:id/trend
 * Get risk trend analysis for a specific flight
 */
router.get('/weather/flight/:id/trend', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const trend = await WeatherAnalyticsService.getFlightRiskTrend(id);

    res.json(trend);
  } catch (error) {
    console.error('Error fetching flight risk trend:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch risk trend',
    });
  }
});

/**
 * GET /api/analytics/weather/high-risk-patterns
 * Get high-risk weather patterns analysis
 * 
 * Query params:
 * - startDate: ISO date string (optional)
 * - endDate: ISO date string (optional)
 * - minScore: Minimum risk score (default: 61)
 */
router.get('/weather/high-risk-patterns', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate, minScore } = req.query;

    const patterns = await WeatherAnalyticsService.getHighRiskPatterns({
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
      minScore: minScore ? parseInt(minScore as string, 10) : undefined,
    });

    res.json(patterns);
  } catch (error) {
    console.error('Error fetching high-risk patterns:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch high-risk patterns',
    });
  }
});

/**
 * GET /api/analytics/weather/accuracy
 * Get accuracy metrics (placeholder for future enhancement)
 */
router.get('/weather/accuracy', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const metrics = await WeatherAnalyticsService.getAccuracyMetrics();
    res.json(metrics);
  } catch (error) {
    console.error('Error fetching accuracy metrics:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch accuracy metrics',
    });
  }
});

/**
 * GET /api/analytics/bookings
 * Get booking statistics
 * 
 * Query params:
 * - startDate: ISO date string (optional)
 * - endDate: ISO date string (optional)
 */
router.get('/bookings', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const stats = await BookingAnalyticsService.getBookingStats({
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
    });

    res.json(stats);
  } catch (error) {
    console.error('Error fetching booking stats:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch booking statistics',
    });
  }
});

/**
 * GET /api/analytics/weather/conflicts
 * Get weather conflicts statistics (HIGH_RISK flights)
 * 
 * Query params:
 * - startDate: ISO date string (optional)
 * - endDate: ISO date string (optional)
 */
router.get('/weather/conflicts', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const conflicts = await WeatherAnalyticsService.getWeatherConflicts({
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
    });

    res.json(conflicts);
  } catch (error) {
    console.error('Error fetching weather conflicts:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch weather conflicts',
    });
  }
});

/**
 * GET /api/analytics/reschedules/successful
 * Get successful reschedules statistics
 * 
 * Query params:
 * - startDate: ISO date string (optional) - filter by confirmation date
 * - endDate: ISO date string (optional) - filter by confirmation date
 */
router.get('/reschedules/successful', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const stats = await RescheduleAnalyticsService.getSuccessfulReschedules({
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
    });

    res.json(stats);
  } catch (error) {
    console.error('Error fetching successful reschedules:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch successful reschedules',
    });
  }
});

/**
 * GET /api/analytics/reschedules/average-time
 * Get average rescheduling time statistics
 * 
 * Query params:
 * - startDate: ISO date string (optional) - filter by confirmation date
 * - endDate: ISO date string (optional) - filter by confirmation date
 */
router.get('/reschedules/average-time', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query;

    const stats = await RescheduleAnalyticsService.getAverageReschedulingTime({
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
    });

    res.json(stats);
  } catch (error) {
    console.error('Error fetching average rescheduling time:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch average rescheduling time',
    });
  }
});

export default router;

