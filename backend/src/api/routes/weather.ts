import { Router, Request, Response } from 'express';
import prisma from '../../config/database';
import { authenticate } from '../middleware/auth';
import { WeatherEvaluationService } from '../../services/weather/evaluation.service';

const router = Router();

/**
 * GET /api/flights/:id/weather
 * Get current weather evaluation for a flight
 */
router.get('/:id/weather', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Get flight
    const flight = await prisma.flight.findUnique({
      where: { id },
      include: {
        student: true,
        weatherSnapshots: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 1, // Latest snapshot
        },
      },
    });

    if (!flight) {
      res.status(404).json({
        error: 'Not Found',
        message: `Flight ${id} not found`,
      });
      return;
    }

    // Role-based access control
    if (req.user?.role === 'student' && flight.studentId !== req.user.userId) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only view weather for your own flights',
      });
      return;
    }

    // Return current weather evaluation
    res.json({
      flightId: flight.id,
      currentRiskScore: flight.currentRiskScore,
      currentRiskLevel: flight.currentRiskLevel,
      lastEvaluatedAt: flight.weatherSnapshots[0]?.timestamp || null,
      weatherSnapshot: flight.weatherSnapshots[0] || null,
      evaluation: {
        riskScore: flight.currentRiskScore,
        riskLevel: flight.currentRiskLevel,
        isWithin24Hours: flight.scheduledDate.getTime() - Date.now() <= 24 * 60 * 60 * 1000,
        hoursUntilFlight: (flight.scheduledDate.getTime() - Date.now()) / (1000 * 60 * 60),
      },
    });
  } catch (error) {
    console.error('Error fetching weather:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch weather',
    });
  }
});

/**
 * POST /api/flights/:id/weather/refresh
 * Manually trigger weather evaluation for a flight
 */
router.post('/:id/weather/refresh', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Get flight
    const flight = await prisma.flight.findUnique({
      where: { id },
      include: {
        student: true,
      },
    });

    if (!flight) {
      res.status(404).json({
        error: 'Not Found',
        message: `Flight ${id} not found`,
      });
      return;
    }

    // Role-based access control
    if (req.user?.role === 'student' && flight.studentId !== req.user.userId) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only refresh weather for your own flights',
      });
      return;
    }

    // Check if flight is within 7-day window (extended for testing)
    const hoursUntilFlight = (flight.scheduledDate.getTime() - Date.now()) / (1000 * 60 * 60);
    const daysUntilFlight = hoursUntilFlight / 24;
    
    if (daysUntilFlight > 7) {
      res.status(400).json({
        error: 'Bad Request',
        message: `Weather evaluation is only available for flights within 7 days. This flight is scheduled in ${Math.round(daysUntilFlight)} days.`,
        daysUntilFlight: Math.round(daysUntilFlight),
      });
      return;
    }

    if (hoursUntilFlight < 0) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Cannot evaluate weather for past flights',
        hoursUntilFlight: Math.round(hoursUntilFlight),
      });
      return;
    }

    // Trigger weather evaluation
    const evaluation = await WeatherEvaluationService.evaluateFlight(flight.id);

    // Map evaluation result to response
    const riskScore = evaluation.overallScore;
    // Map RiskTier enum (lowercase) to RiskLevel string (uppercase)
    const riskLevelMap: Record<string, string> = {
      'safe': 'SAFE',
      'caution': 'CAUTION',
      'high-risk': 'HIGH_RISK',
    };
    const riskLevel = riskLevelMap[evaluation.overallTier] || 'UNKNOWN';

    res.json({
      message: 'Weather evaluation completed',
      evaluation: {
        riskScore: evaluation.overallScore,
        riskLevel: riskLevel,
        riskTier: evaluation.overallTier,
        segmentScores: evaluation.segmentScores,
        evaluatedAt: evaluation.evaluatedAt,
      },
      flight: {
        id: flight.id,
        currentRiskScore: riskScore,
        currentRiskLevel: riskLevel,
      },
    });
  } catch (error) {
    console.error('Error refreshing weather:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to refresh weather',
    });
  }
});

export default router;

