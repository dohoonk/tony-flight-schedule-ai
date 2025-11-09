import { WeatherEvaluation } from './types';
import { SafetyMinimums, TrainingLevel } from './safety-minimums';

/**
 * Risk tiers for flight safety
 */
export enum RiskTier {
  SAFE = 'safe',
  CAUTION = 'caution',
  HIGH_RISK = 'high-risk',
}

/**
 * Risk score result
 */
export interface RiskScore {
  score: number; // 0-100
  tier: RiskTier;
  factors: string[]; // Contributing factors to the risk score
}

/**
 * Risk Scorer Service
 * 
 * Calculates risk scores (0-100) for weather conditions based on:
 * - Training level minimums
 * - Hard block conditions (thunderstorms, icing)
 * - Visibility, ceiling, and wind conditions
 * 
 * Scoring logic:
 * - 0-25: Safe (all conditions meet minimums)
 * - 26-60: Caution (some conditions marginal)
 * - 61-100: High Risk (conditions below minimums or hard blocks present)
 */
export class RiskScorer {
  /**
   * Calculate risk score for a single weather segment
   * 
   * @param weather - Weather evaluation for the segment
   * @param trainingLevel - Pilot training level
   * @returns Risk score (0-100) with tier and contributing factors
   */
  static scoreSegment(
    weather: WeatherEvaluation,
    trainingLevel: TrainingLevel
  ): RiskScore {
    const factors: string[] = [];
    let score = 0;

    // Hard block conditions = maximum risk (100)
    if (weather.hasThunderstorms) {
      factors.push('Thunderstorms detected');
      return {
        score: 100,
        tier: RiskTier.HIGH_RISK,
        factors,
      };
    }

    if (weather.hasIcing) {
      factors.push('Icing conditions detected');
      return {
        score: 100,
        tier: RiskTier.HIGH_RISK,
        factors,
      };
    }

    // Check against safety minimums
    const minimums = SafetyMinimums.getMinimums(trainingLevel);
    const checkResult = SafetyMinimums.checkMinimums(weather, trainingLevel);

    // If passes all minimums, score is low (0-25)
    if (checkResult.passes) {
      // Calculate minor risk factors (still safe but not perfect)
      let minorRisk = 0;

      // Visibility margin (closer to minimum = slightly higher risk)
      if (weather.visibility !== undefined && minimums.minVisibility > 0) {
        const margin = weather.visibility - minimums.minVisibility;
        if (margin < 2) {
          minorRisk += 5; // Close to minimum
          factors.push(`Visibility close to minimum (${weather.visibility.toFixed(2)} sm)`);
        }
      }

      // Ceiling margin
      if (weather.ceiling !== undefined && minimums.minCeiling > 0) {
        const margin = weather.ceiling - minimums.minCeiling;
        if (margin < 500) {
          minorRisk += 5; // Close to minimum
          factors.push(`Ceiling close to minimum (${weather.ceiling} ft)`);
        }
      }

      // Wind speed margin
      if (weather.windSpeed !== undefined) {
        const margin = minimums.maxWindSpeed - weather.windSpeed;
        if (margin < 5) {
          minorRisk += 5; // Close to maximum
          factors.push(`Wind speed close to maximum (${weather.windSpeed} kt)`);
        }
      }

      // Wind gusts
      if (weather.windGusts !== undefined && weather.windSpeed !== undefined) {
        const gustDifference = weather.windGusts - weather.windSpeed;
        if (gustDifference > 5) {
          minorRisk += 5;
          factors.push(`Significant wind gusts (${gustDifference} kt difference)`);
        }
      }

      return {
        score: Math.min(25, minorRisk),
        tier: RiskTier.SAFE,
        factors: factors.length > 0 ? factors : ['All conditions within safe margins'],
      };
    }

    // If fails minimums, calculate risk score based on severity
    // Base score starts at 40 (Caution tier)
    score = 40;
    factors.push('Conditions below minimums');

    // Visibility violations
    if (weather.visibility !== undefined && weather.visibility < minimums.minVisibility) {
      const deficit = minimums.minVisibility - weather.visibility;
      const severity = Math.min(30, deficit * 5); // Up to 30 points
      score += severity;
      factors.push(`Visibility ${weather.visibility.toFixed(2)} sm (${deficit.toFixed(2)} sm below minimum)`);
    } else if (weather.visibility === undefined && minimums.minVisibility > 0) {
      score += 20; // Missing data penalty
      factors.push('Visibility data unavailable');
    }

    // Ceiling violations
    if (weather.ceiling !== undefined && weather.ceiling < minimums.minCeiling) {
      const deficit = minimums.minCeiling - weather.ceiling;
      const severity = Math.min(30, (deficit / 100) * 2); // Up to 30 points
      score += severity;
      factors.push(`Ceiling ${weather.ceiling} ft (${deficit} ft below minimum)`);
    } else if (weather.ceiling === undefined && !minimums.allowIMC && minimums.minCeiling > 0) {
      score += 20; // Missing data penalty
      factors.push('Ceiling data unavailable');
    }

    // Wind speed violations
    if (weather.windSpeed !== undefined && weather.windSpeed > minimums.maxWindSpeed) {
      const excess = weather.windSpeed - minimums.maxWindSpeed;
      const severity = Math.min(20, excess * 2); // Up to 20 points
      score += severity;
      factors.push(`Wind speed ${weather.windSpeed} kt (${excess} kt above maximum)`);
    }

    // Wind gust violations
    if (weather.windGusts !== undefined && weather.windSpeed !== undefined) {
      const gustDifference = weather.windGusts - weather.windSpeed;
      if (gustDifference > 10) {
        const severity = Math.min(10, (gustDifference - 10) * 1);
        score += severity;
        factors.push(`Excessive wind gusts (${gustDifference} kt difference)`);
      }
    }

    // Cap score at 100
    score = Math.min(100, score);

    return {
      score: Math.round(score),
      tier: this.getRiskTier(score),
      factors,
    };
  }

  /**
   * Calculate overall risk score for multiple segments
   * Overall score = max(segment scores) - worst segment determines overall risk
   * 
   * @param segmentScores - Array of risk scores for each segment
   * @returns Overall risk score
   */
  static scoreOverall(segmentScores: RiskScore[]): RiskScore {
    if (segmentScores.length === 0) {
      return {
        score: 0,
        tier: RiskTier.SAFE,
        factors: ['No segments to evaluate'],
      };
    }

    // Overall score is the maximum (worst) segment score
    const maxScore = Math.max(...segmentScores.map(s => s.score));
    const worstSegment = segmentScores.find(s => s.score === maxScore);

    // Combine all factors from all segments
    const allFactors = segmentScores.flatMap(s => s.factors);
    const uniqueFactors = Array.from(new Set(allFactors));

    return {
      score: maxScore,
      tier: this.getRiskTier(maxScore),
      factors: uniqueFactors,
    };
  }

  /**
   * Get risk tier from score
   * 
   * @param score - Risk score (0-100)
   * @returns Risk tier
   */
  static getRiskTier(score: number): RiskTier {
    if (score <= 25) {
      return RiskTier.SAFE;
    } else if (score <= 60) {
      return RiskTier.CAUTION;
    } else {
      return RiskTier.HIGH_RISK;
    }
  }

  /**
   * Get risk tier label for display
   */
  static getRiskTierLabel(tier: RiskTier): string {
    switch (tier) {
      case RiskTier.SAFE:
        return 'Safe';
      case RiskTier.CAUTION:
        return 'Caution';
      case RiskTier.HIGH_RISK:
        return 'High Risk';
      default:
        return 'Unknown';
    }
  }
}

