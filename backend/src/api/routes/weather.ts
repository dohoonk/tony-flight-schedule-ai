import { Router, Request, Response } from 'express';
import prisma from '../../config/database';
import { authenticate } from '../middleware/auth';
import { WeatherEvaluationService } from '../../services/weather/evaluation.service';
import { RiskScorer } from '../../services/weather/risk-scorer';
import { SafetyMinimums, TrainingLevel } from '../../services/weather/safety-minimums';
import { WeatherEvaluation } from '../../services/weather/types';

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
    if (req.user?.role === 'student') {
      // Get studentId from User record
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { studentId: true },
      });

      if (!user || !user.studentId || flight.studentId !== user.studentId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only view weather for your own flights',
        });
        return;
      }
    }

    // Get all weather snapshots for detailed breakdown
    // Group by the most recent evaluation (all snapshots created in the same transaction have same createdAt)
    const allSnapshots = await prisma.weatherSnapshot.findMany({
      where: { flightId: flight.id },
      orderBy: { createdAt: 'desc' },
    });

    if (allSnapshots.length === 0) {
      // No snapshots yet
      return res.json({
        flightId: flight.id,
        currentRiskScore: flight.currentRiskScore,
        currentRiskLevel: flight.currentRiskLevel,
        lastEvaluatedAt: null,
        weatherSnapshot: null,
        evaluation: {
          riskScore: flight.currentRiskScore,
          riskLevel: flight.currentRiskLevel,
          isWithin24Hours: flight.scheduledDate.getTime() - Date.now() <= 24 * 60 * 60 * 1000,
          hoursUntilFlight: (flight.scheduledDate.getTime() - Date.now()) / (1000 * 60 * 60),
          segments: [],
          scoreExplanation: {
            calculation: 'Overall score is the maximum (worst) segment score',
            worstSegment: null,
          },
        },
      });
    }

    // Group snapshots by evaluation - find the most recent evaluation timestamp
    // All snapshots from the same evaluation have the same createdAt (within transaction)
    const mostRecentTimestamp = allSnapshots[0].createdAt.getTime();
    
    // Get all snapshots from the most recent evaluation
    // Use a small time window (1 second) to account for any timing differences
    const latestEvaluation = allSnapshots.filter(
      (s) => Math.abs(s.createdAt.getTime() - mostRecentTimestamp) < 1000
    );

    // Debug logging
    console.log(`[Weather API] Found ${allSnapshots.length} total snapshots, ${latestEvaluation.length} in latest evaluation`);
    console.log(`[Weather API] Latest evaluation segments:`, latestEvaluation.map(s => ({
      locationType: s.locationType,
      icaoCode: s.icaoCode,
      riskScore: s.riskScore,
    })));

    // Sort by locationType to ensure consistent order: departure, corridor, arrival
    latestEvaluation.sort((a, b) => {
      const order = { departure: 0, corridor: 1, arrival: 2 };
      return (order[a.locationType as keyof typeof order] ?? 99) - (order[b.locationType as keyof typeof order] ?? 99);
    });

    // Map training level from Prisma enum to TrainingLevel enum
    const mapTrainingLevel = (prismaLevel: string): TrainingLevel => {
      switch (prismaLevel) {
        case 'STUDENT_PILOT':
          return TrainingLevel.STUDENT;
        case 'PRIVATE_PILOT':
          return TrainingLevel.PRIVATE;
        case 'INSTRUMENT_RATED':
          return TrainingLevel.INSTRUMENT_RATED;
        default:
          return TrainingLevel.STUDENT;
      }
    };

    const trainingLevel = mapTrainingLevel(flight.student.trainingLevel);
    const minimums = SafetyMinimums.getMinimums(trainingLevel);

    // Build detailed segment breakdown with contributing factors
    const segments = latestEvaluation.map((snapshot) => {
      // Reconstruct WeatherEvaluation object from snapshot
      const weatherEval: WeatherEvaluation = {
        location: snapshot.icaoCode || `Corridor ${snapshot.locationType}`,
        lat: snapshot.latitude || undefined,
        lon: snapshot.longitude || undefined,
        ceiling: snapshot.ceilingFt || snapshot.estimatedCeilingFt || undefined,
        visibility: snapshot.visibilitySm || undefined,
        windSpeed: snapshot.windSpeedKt || undefined,
        windGusts: undefined, // Not stored in snapshot, would need to add
        hasThunderstorms: snapshot.hasThunderstorm,
        hasIcing: snapshot.hasIcing,
        source: snapshot.icaoCode ? 'metar' : 'estimated',
        timestamp: snapshot.timestamp,
      };

      // Recalculate risk score with factors
      const riskScoreResult = RiskScorer.scoreSegment(weatherEval, trainingLevel);

      // Determine location name based on locationType and icaoCode
      let locationName: string;
      if (snapshot.locationType === 'departure' && snapshot.icaoCode) {
        locationName = snapshot.icaoCode;
      } else if (snapshot.locationType === 'arrival' && snapshot.icaoCode) {
        locationName = snapshot.icaoCode;
      } else if (snapshot.locationType === 'corridor') {
        locationName = snapshot.icaoCode || `Corridor (${snapshot.latitude?.toFixed(2)}, ${snapshot.longitude?.toFixed(2)})`;
      } else {
        locationName = snapshot.icaoCode || `Location (${snapshot.latitude?.toFixed(2)}, ${snapshot.longitude?.toFixed(2)})`;
      }

      return {
        location: locationName,
        locationType: snapshot.locationType,
        riskScore: snapshot.riskScore,
        riskLevel: snapshot.riskLevel,
        weatherConditions: {
          ceiling: snapshot.ceilingFt || snapshot.estimatedCeilingFt,
          visibility: snapshot.visibilitySm,
          windSpeed: snapshot.windSpeedKt,
          conditions: snapshot.conditions || null,
          hasThunderstorm: snapshot.hasThunderstorm,
          hasIcing: snapshot.hasIcing,
        },
        // Add detailed score breakdown
        scoreBreakdown: {
          baseScore: riskScoreResult.factors.includes('Conditions below minimums') ? 40 : 0,
          contributingFactors: riskScoreResult.factors,
          minimums: {
            visibility: minimums.minVisibility,
            ceiling: minimums.minCeiling,
            maxWindSpeed: minimums.maxWindSpeed,
          },
          actualConditions: {
            visibility: weatherEval.visibility,
            ceiling: weatherEval.ceiling,
            windSpeed: weatherEval.windSpeed,
          },
        },
      };
    });

    // Return current weather evaluation with detailed breakdown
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
        // Add detailed segment breakdown
        segments: segments,
        // Overall score explanation
        scoreExplanation: {
          calculation: 'Overall score is the maximum (worst) segment score',
          worstSegment: segments.length > 0 
            ? segments.reduce((worst, current) => 
                current.riskScore > (worst?.riskScore || 0) ? current : worst
              )
            : null,
        },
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
    if (req.user?.role === 'student') {
      // Get studentId from User record
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { studentId: true },
      });

      if (!user || !user.studentId || flight.studentId !== user.studentId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only refresh weather for your own flights',
        });
        return;
      }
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

    // Get detailed segment information from latest snapshots
    const latestSnapshots = await prisma.weatherSnapshot.findMany({
      where: { flightId: flight.id },
      orderBy: { createdAt: 'desc' },
    });

    if (latestSnapshots.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'No weather snapshots found for this flight',
      });
    }

    // Group snapshots by evaluation - find the most recent evaluation timestamp
    const mostRecentTimestamp = latestSnapshots[0].createdAt.getTime();
    
    // Get all snapshots from the most recent evaluation
    // Use a small time window (1 second) to account for any timing differences
    const latestEvaluationSnapshots = latestSnapshots.filter(
      (s) => Math.abs(s.createdAt.getTime() - mostRecentTimestamp) < 1000
    );

    // Sort by locationType to ensure consistent order: departure, corridor, arrival
    latestEvaluationSnapshots.sort((a, b) => {
      const order = { departure: 0, corridor: 1, arrival: 2 };
      return (order[a.locationType as keyof typeof order] ?? 99) - (order[b.locationType as keyof typeof order] ?? 99);
    });

    // Map training level
    const mapTrainingLevel = (prismaLevel: string): TrainingLevel => {
      switch (prismaLevel) {
        case 'STUDENT_PILOT':
          return TrainingLevel.STUDENT;
        case 'PRIVATE_PILOT':
          return TrainingLevel.PRIVATE;
        case 'INSTRUMENT_RATED':
          return TrainingLevel.INSTRUMENT_RATED;
        default:
          return TrainingLevel.STUDENT;
      }
    };

    const trainingLevel = mapTrainingLevel(flight.student.trainingLevel);
    const minimums = SafetyMinimums.getMinimums(trainingLevel);

    const detailedSegments = latestEvaluationSnapshots.map((snapshot) => {
      // Reconstruct WeatherEvaluation object from snapshot
      const weatherEval: WeatherEvaluation = {
        location: snapshot.icaoCode || `Corridor ${snapshot.locationType}`,
        lat: snapshot.latitude || undefined,
        lon: snapshot.longitude || undefined,
        ceiling: snapshot.ceilingFt || snapshot.estimatedCeilingFt || undefined,
        visibility: snapshot.visibilitySm || undefined,
        windSpeed: snapshot.windSpeedKt || undefined,
        windGusts: undefined,
        hasThunderstorms: snapshot.hasThunderstorm,
        hasIcing: snapshot.hasIcing,
        source: snapshot.icaoCode ? 'metar' : 'estimated',
        timestamp: snapshot.timestamp,
      };

      // Recalculate risk score with factors
      const riskScoreResult = RiskScorer.scoreSegment(weatherEval, trainingLevel);

      // Determine location name based on locationType and icaoCode
      let locationName: string;
      if (snapshot.locationType === 'departure' && snapshot.icaoCode) {
        locationName = snapshot.icaoCode;
      } else if (snapshot.locationType === 'arrival' && snapshot.icaoCode) {
        locationName = snapshot.icaoCode;
      } else if (snapshot.locationType === 'corridor') {
        locationName = snapshot.icaoCode || `Corridor (${snapshot.latitude?.toFixed(2)}, ${snapshot.longitude?.toFixed(2)})`;
      } else {
        locationName = snapshot.icaoCode || `Location (${snapshot.latitude?.toFixed(2)}, ${snapshot.longitude?.toFixed(2)})`;
      }

      return {
        location: locationName,
        locationType: snapshot.locationType,
        riskScore: snapshot.riskScore,
        riskLevel: snapshot.riskLevel,
        weatherConditions: {
          ceiling: snapshot.ceilingFt || snapshot.estimatedCeilingFt,
          visibility: snapshot.visibilitySm,
          windSpeed: snapshot.windSpeedKt,
          conditions: snapshot.conditions || null,
          hasThunderstorm: snapshot.hasThunderstorm,
          hasIcing: snapshot.hasIcing,
        },
        // Add detailed score breakdown
        scoreBreakdown: {
          baseScore: riskScoreResult.factors.includes('Conditions below minimums') ? 40 : 0,
          contributingFactors: riskScoreResult.factors,
          minimums: {
            visibility: minimums.minVisibility,
            ceiling: minimums.minCeiling,
            maxWindSpeed: minimums.maxWindSpeed,
          },
          actualConditions: {
            visibility: weatherEval.visibility,
            ceiling: weatherEval.ceiling,
            windSpeed: weatherEval.windSpeed,
          },
        },
      };
    });

    res.json({
      message: 'Weather evaluation completed',
      evaluation: {
        riskScore: evaluation.overallScore,
        riskLevel: riskLevel,
        riskTier: evaluation.overallTier,
        segmentScores: evaluation.segmentScores,
        segments: detailedSegments,
        evaluatedAt: evaluation.evaluatedAt,
        scoreExplanation: {
          calculation: 'Overall score is the maximum (worst) segment score',
          worstSegment: detailedSegments.length > 0 
            ? detailedSegments.reduce((worst, current) => 
                current.riskScore > (worst?.riskScore || 0) ? current : worst
              )
            : null,
        },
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

