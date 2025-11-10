import prisma from '../../config/database';
import { metarService } from './metar.service';
import { weatherAPIService } from './weatherapi.service';
import { CeilingEstimator } from './ceiling-estimator';
import { SafetyMinimums, TrainingLevel } from './safety-minimums';
import { RiskScorer, RiskTier } from './risk-scorer';
import { WeatherEvaluation } from './types';
import { eventPublisher } from '../messaging/event-publisher';

/**
 * Map Prisma TrainingLevel to SafetyMinimums TrainingLevel
 */
function mapTrainingLevel(prismaLevel: string): TrainingLevel {
  switch (prismaLevel) {
    case 'STUDENT_PILOT':
      return TrainingLevel.STUDENT;
    case 'PRIVATE_PILOT':
      return TrainingLevel.PRIVATE;
    case 'INSTRUMENT_RATED':
      return TrainingLevel.INSTRUMENT_RATED;
    default:
      throw new Error(`Unknown training level: ${prismaLevel}`);
  }
}

/**
 * Map RiskTier to Prisma RiskLevel enum value
 */
function mapRiskLevel(tier: RiskTier): 'SAFE' | 'CAUTION' | 'HIGH_RISK' {
  switch (tier) {
    case RiskTier.SAFE:
      return 'SAFE';
    case RiskTier.CAUTION:
      return 'CAUTION';
    case RiskTier.HIGH_RISK:
      return 'HIGH_RISK';
    default:
      return 'SAFE';
  }
}

/**
 * Weather Evaluation Service
 * 
 * Orchestrates the complete weather evaluation workflow:
 * 1. Fetch weather data (METAR for airports, WeatherAPI.com for corridors)
 * 2. Estimate ceiling for corridor waypoints
 * 3. Apply safety minimums based on training level
 * 4. Score risk for each segment
 * 5. Calculate overall risk score
 * 6. Store results in database
 */
export class WeatherEvaluationService {
  /**
   * Evaluate weather for a flight
   * 
   * @param flightId - Flight ID to evaluate
   * @param force - Force re-evaluation even if recently evaluated (default: false)
   * @returns Evaluation result with risk score and level
   */
  static async evaluateFlight(
    flightId: string,
    force: boolean = false
  ): Promise<{
    flightId: string;
    overallScore: number;
    overallTier: RiskTier;
    segmentScores: Array<{
      location: string;
      score: number;
      tier: RiskTier;
    }>;
    evaluatedAt: Date;
  }> {
    // Fetch flight with relations
    const flight = await prisma.flight.findUnique({
      where: { id: flightId },
      include: {
        student: true,
        routeSegments: {
          orderBy: { sequence: 'asc' },
        },
        weatherSnapshots: {
          orderBy: { createdAt: 'desc' },
          take: 1, // Get most recent snapshot
        },
      },
    });

    if (!flight) {
      throw new Error(`Flight ${flightId} not found`);
    }

    // Check 7-day evaluation window (extended for testing)
    const now = new Date();
    const flightTime = new Date(flight.scheduledDate);
    const hoursUntilFlight = (flightTime.getTime() - now.getTime()) / (1000 * 60 * 60);
    const daysUntilFlight = hoursUntilFlight / 24;

    if (daysUntilFlight > 7) {
      throw new Error(
        `Flight is more than 7 days away (${daysUntilFlight.toFixed(1)} days). Evaluation window is 7 days.`
      );
    }

    if (hoursUntilFlight < 0) {
      throw new Error('Flight has already passed');
    }

    // Check idempotency: if recently evaluated (within last hour) and not forced, skip
    if (!force && flight.weatherSnapshots.length > 0) {
      const lastSnapshot = flight.weatherSnapshots[0];
      const hoursSinceLastEvaluation =
        (now.getTime() - lastSnapshot.createdAt.getTime()) / (1000 * 60 * 60);

      if (hoursSinceLastEvaluation < 1) {
        // Return existing evaluation
        return {
          flightId,
          overallScore: flight.currentRiskScore || 0,
          overallTier: flight.currentRiskLevel
            ? (flight.currentRiskLevel === 'SAFE' ? RiskTier.SAFE :
               flight.currentRiskLevel === 'CAUTION' ? RiskTier.CAUTION :
               RiskTier.HIGH_RISK)
            : RiskTier.SAFE,
          segmentScores: [],
          evaluatedAt: lastSnapshot.createdAt,
        };
      }
    }

    // Get training level
    const trainingLevel = mapTrainingLevel(flight.student.trainingLevel);

    // Step 1: Fetch weather for departure airport
    const departureIcao = flight.departureLocation.toUpperCase();
    let departureMetar = await metarService.fetchMetar(departureIcao);
    
    // Always use WeatherAPI.com for visibility, wind speed, and conditions (more reliable than METAR)
    let departureWeather: any = null;
    try {
      departureWeather = await weatherAPIService.fetchWeather(
        flight.departureLat,
        flight.departureLon
      );
      // Always use WeatherAPI.com visibility and wind speed
      departureMetar.visibility = departureWeather.visibility;
      departureMetar.windSpeed = departureWeather.windSpeed;
      console.log(`[Weather Evaluation] Using WeatherAPI.com data for ${departureIcao}: visibility ${departureWeather.visibility.toFixed(2)} sm, wind ${departureWeather.windSpeed.toFixed(1)} kt`);
    } catch (error) {
      console.warn(`[Weather Evaluation] Failed to get WeatherAPI.com data for ${departureIcao}, falling back to METAR:`, error);
    }

    // Step 2: Fetch weather for arrival airport
    const arrivalIcao = flight.arrivalLocation.toUpperCase();
    let arrivalMetar = await metarService.fetchMetar(arrivalIcao);
    
    // Always use WeatherAPI.com for visibility, wind speed, and conditions (more reliable than METAR)
    let arrivalWeather: any = null;
    try {
      arrivalWeather = await weatherAPIService.fetchWeather(
        flight.arrivalLat,
        flight.arrivalLon
      );
      // Always use WeatherAPI.com visibility and wind speed
      arrivalMetar.visibility = arrivalWeather.visibility;
      arrivalMetar.windSpeed = arrivalWeather.windSpeed;
      console.log(`[Weather Evaluation] Using WeatherAPI.com data for ${arrivalIcao}: visibility ${arrivalWeather.visibility.toFixed(2)} sm, wind ${arrivalWeather.windSpeed.toFixed(1)} kt`);
    } catch (error) {
      console.warn(`[Weather Evaluation] Failed to get WeatherAPI.com data for ${arrivalIcao}, falling back to METAR:`, error);
    }

    // Step 3: Fetch weather for corridor waypoints
    const corridorWaypoints = flight.routeSegments.map((segment) => ({
      lat: segment.latitude,
      lon: segment.longitude,
    }));

    const corridorWeather = await weatherAPIService.fetchWeatherBatch(corridorWaypoints);

    // Step 4: Estimate ceiling for corridor waypoints
    const estimatedCeilings = CeilingEstimator.estimateBatch(corridorWeather);

    // Step 5: Create WeatherEvaluation objects for all segments
    const evaluations: WeatherEvaluation[] = [];

    // Departure evaluation
    // Use WeatherAPI.com data for visibility, wind speed, and conditions
    // Use METAR for ceiling (if available) and thunderstorm/icing detection
    evaluations.push({
      location: departureIcao,
      ceiling: departureMetar.ceiling, // METAR ceiling is more accurate
      visibility: departureMetar.visibility, // From WeatherAPI.com
      windSpeed: departureMetar.windSpeed, // From WeatherAPI.com
      windGusts: departureMetar.windGusts, // From METAR (if available)
      conditions: departureWeather?.conditions, // From WeatherAPI.com
      cloudCover: departureWeather?.cloudCover, // From WeatherAPI.com (for clear skies check)
      hasThunderstorms: departureMetar.hasThunderstorms, // METAR is better for this
      hasIcing: departureMetar.hasIcing, // METAR is better for this
      source: departureWeather ? 'weatherapi' : 'metar',
      timestamp: departureWeather?.timestamp || departureMetar.timestamp,
    });

    // Corridor evaluations
    corridorWeather.forEach((weather, index) => {
      const segment = flight.routeSegments[index];
      const ceiling = estimatedCeilings[index];

      evaluations.push({
        location: `Corridor ${segment.sequence}`,
        lat: weather.lat,
        lon: weather.lon,
        ceiling,
        visibility: weather.visibility,
        windSpeed: Math.round(weather.windSpeed),
        cloudCover: weather.cloudCover, // For clear skies check (Student Pilot)
        conditions: weather.conditions, // From WeatherAPI.com
        hasThunderstorms: false, // WeatherAPI.com doesn't provide this directly
        hasIcing: false, // Would need additional analysis
        source: 'estimated',
        timestamp: weather.timestamp,
      });
    });

    // Arrival evaluation
    // Use WeatherAPI.com data for visibility, wind speed, and conditions
    // Use METAR for ceiling (if available) and thunderstorm/icing detection
    evaluations.push({
      location: arrivalIcao,
      ceiling: arrivalMetar.ceiling, // METAR ceiling is more accurate
      visibility: arrivalMetar.visibility, // From WeatherAPI.com
      windSpeed: arrivalMetar.windSpeed, // From WeatherAPI.com
      windGusts: arrivalMetar.windGusts, // From METAR (if available)
      conditions: arrivalWeather?.conditions, // From WeatherAPI.com
      cloudCover: arrivalWeather?.cloudCover, // From WeatherAPI.com (for clear skies check)
      hasThunderstorms: arrivalMetar.hasThunderstorms, // METAR is better for this
      hasIcing: arrivalMetar.hasIcing, // METAR is better for this
      source: arrivalWeather ? 'weatherapi' : 'metar',
      timestamp: arrivalWeather?.timestamp || arrivalMetar.timestamp,
    });

    // Step 6: Score each segment
    const segmentScores = evaluations.map((evaluation) => {
      const score = RiskScorer.scoreSegment(evaluation, trainingLevel);
      return {
        location: evaluation.location,
        score: score.score,
        tier: score.tier,
        factors: score.factors,
      };
    });

    // Step 7: Calculate overall score
    const overallScore = RiskScorer.scoreOverall(
      segmentScores.map((s) => ({
        score: s.score,
        tier: s.tier,
        factors: s.factors,
      }))
    );

    // Step 8: Store results in database
    let previousRiskScore: number | undefined;
    await prisma.$transaction(async (tx) => {
      // Get previous risk score before updating
      const currentFlight = await tx.flight.findUnique({
        where: { id: flightId },
        select: { currentRiskScore: true },
      });
      previousRiskScore = currentFlight?.currentRiskScore || undefined;

      // Update flight with overall risk
      await tx.flight.update({
        where: { id: flightId },
        data: {
          currentRiskScore: overallScore.score,
          currentRiskLevel: mapRiskLevel(overallScore.tier),
          updatedAt: now,
        },
      });

      // Create weather snapshots for each segment
      for (let i = 0; i < evaluations.length; i++) {
        const evaluation = evaluations[i];
        const segmentScore = segmentScores[i];

        // Determine location type
        let locationType: string;
        let icaoCode: string | null = null;

        if (i === 0) {
          locationType = 'departure';
          icaoCode = departureIcao;
        } else if (i === evaluations.length - 1) {
          locationType = 'arrival';
          icaoCode = arrivalIcao;
        } else {
          locationType = 'corridor';
        }

        // Prepare snapshot data
        const snapshotData: any = {
          flightId,
          locationType,
          latitude: evaluation.lat || null,
          longitude: evaluation.lon || null,
          icaoCode,
          timestamp: evaluation.timestamp,
          riskScore: segmentScore.score,
          riskLevel: mapRiskLevel(segmentScore.tier),
        };

        // Add METAR data for airports (ceiling, thunderstorm/icing detection)
        // WeatherAPI.com data (visibility, wind speed, conditions) is added separately
        if (i === 0 || i === evaluations.length - 1) {
          // This is departure or arrival airport
          snapshotData.metarRaw = evaluation.location;
          snapshotData.ceilingFt = evaluation.ceiling || null; // From METAR
          snapshotData.visibilitySm = evaluation.visibility || null; // From WeatherAPI.com
          snapshotData.windSpeedKt = evaluation.windSpeed || null; // From WeatherAPI.com
          snapshotData.windDirection = null; // Could add if available
          snapshotData.hasThunderstorm = evaluation.hasThunderstorms; // From METAR
          snapshotData.hasIcing = evaluation.hasIcing; // From METAR
          snapshotData.conditions = evaluation.conditions || null; // From WeatherAPI.com
          
          // Store WeatherAPI.com data if available
          if (i === 0 && departureWeather) {
            snapshotData.temperatureC = departureWeather.temperature;
            snapshotData.dewpointC = departureWeather.dewpoint;
            snapshotData.cloudCoverPercent = departureWeather.cloudCover;
          } else if (i === evaluations.length - 1 && arrivalWeather) {
            snapshotData.temperatureC = arrivalWeather.temperature;
            snapshotData.dewpointC = arrivalWeather.dewpoint;
            snapshotData.cloudCoverPercent = arrivalWeather.cloudCover;
          }
        }

        // Add WeatherAPI.com data for corridor
        if (evaluation.source === 'estimated' && i > 0 && i < evaluations.length - 1) {
          const corridorIndex = i - 1;
          const weather = corridorWeather[corridorIndex];
          snapshotData.temperatureC = weather.temperature;
          snapshotData.dewpointC = weather.dewpoint;
          snapshotData.cloudCoverPercent = weather.cloudCover;
          snapshotData.estimatedCeilingFt = evaluation.ceiling || null;
          snapshotData.visibilityMeters = weather.visibility ? weather.visibility * 1609.34 : null; // Convert sm to meters
          snapshotData.conditions = evaluation.conditions || null;
        }

        await tx.weatherSnapshot.create({
          data: snapshotData,
        });
      }
    });

    // Step 9: Publish risk updated event (only if score changed)
    if (previousRiskScore === undefined || previousRiskScore !== overallScore.score) {
      await eventPublisher.publishRiskUpdated(
        flightId,
        overallScore.score,
        mapRiskLevel(overallScore.tier),
        previousRiskScore
      );
    }

    return {
      flightId,
      overallScore: overallScore.score,
      overallTier: overallScore.tier,
      segmentScores: segmentScores.map((s) => ({
        location: s.location,
        score: s.score,
        tier: s.tier,
      })),
      evaluatedAt: now,
    };
  }

  /**
   * Get flights within 7-day evaluation window (extended for testing)
   * 
   * @returns Array of flight IDs that need evaluation
   */
  static async getFlightsForEvaluation(): Promise<string[]> {
    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const flights = await prisma.flight.findMany({
      where: {
        scheduledDate: {
          gte: now,
          lte: sevenDaysFromNow,
        },
        status: {
          in: ['SCHEDULED', 'CONFIRMED'] as any,
        },
      },
      select: {
        id: true,
      },
    });

    return flights.map((f) => f.id);
  }

  /**
   * Evaluate all flights in the 7-day window
   * 
   * @param force - Force re-evaluation for all flights (default: false)
   * @returns Summary of evaluations
   */
  static async evaluateAllFlights(force: boolean = false): Promise<{
    total: number;
    evaluated: number;
    skipped: number;
    errors: number;
    results: Array<{
      flightId: string;
      success: boolean;
      error?: string;
      score?: number;
      tier?: RiskTier;
    }>;
  }> {
    const flightIds = await this.getFlightsForEvaluation();
    const results: Array<{
      flightId: string;
      success: boolean;
      error?: string;
      score?: number;
      tier?: RiskTier;
    }> = [];

    let evaluated = 0;
    let skipped = 0;
    let errors = 0;

    for (const flightId of flightIds) {
      try {
        const result = await this.evaluateFlight(flightId, force);
        results.push({
          flightId,
          success: true,
          score: result.overallScore,
          tier: result.overallTier,
        });
        evaluated++;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        // Check if it's an idempotency skip
        if (errorMessage.includes('recently evaluated') || errorMessage.includes('more than 7 days')) {
          skipped++;
          results.push({
            flightId,
            success: false,
            error: errorMessage,
          });
        } else {
          errors++;
          results.push({
            flightId,
            success: false,
            error: errorMessage,
          });
        }
      }
    }

    return {
      total: flightIds.length,
      evaluated,
      skipped,
      errors,
      results,
    };
  }
}

