import { WeatherEvaluation } from './types';

/**
 * Training levels for pilots
 */
export enum TrainingLevel {
  STUDENT = 'student',
  PRIVATE = 'private',
  INSTRUMENT_RATED = 'instrument-rated',
}

/**
 * Safety minimums configuration for each training level
 */
export interface SafetyMinimumsConfig {
  minVisibility: number; // Statute miles
  minCeiling: number; // Feet AGL
  maxWindSpeed: number; // Knots
  allowIMC: boolean; // Allow Instrument Meteorological Conditions
  allowThunderstorms: boolean;
  allowIcing: boolean;
}

/**
 * Safety Minimums Service
 * 
 * Implements weather safety minimums based on pilot training level.
 * Rules are based on FAA regulations and flight training standards.
 */
export class SafetyMinimums {
  /**
   * Get safety minimums for a training level
   */
  static getMinimums(trainingLevel: TrainingLevel): SafetyMinimumsConfig {
    switch (trainingLevel) {
      case TrainingLevel.STUDENT:
        return {
          minVisibility: 5, // Statute miles
          minCeiling: 3000, // Feet AGL
          maxWindSpeed: 10, // Knots
          allowIMC: false,
          allowThunderstorms: false,
          allowIcing: false,
        };

      case TrainingLevel.PRIVATE:
        return {
          minVisibility: 3, // Statute miles
          minCeiling: 1000, // Feet AGL
          maxWindSpeed: 20, // Knots (more lenient than student)
          allowIMC: false,
          allowThunderstorms: false,
          allowIcing: false,
        };

      case TrainingLevel.INSTRUMENT_RATED:
        return {
          minVisibility: 0, // No minimum (IMC acceptable)
          minCeiling: 0, // No minimum (IMC acceptable)
          maxWindSpeed: 30, // Knots (higher tolerance)
          allowIMC: true,
          allowThunderstorms: false, // Still no thunderstorms
          allowIcing: false, // Still no icing
        };

      default:
        throw new Error(`Unknown training level: ${trainingLevel}`);
    }
  }

  /**
   * Check if weather conditions meet safety minimums for a training level
   * 
   * @param weather - Weather evaluation data
   * @param trainingLevel - Pilot training level
   * @returns Object with pass/fail status and reasons
   */
  static checkMinimums(
    weather: WeatherEvaluation,
    trainingLevel: TrainingLevel
  ): {
    passes: boolean;
    reasons: string[];
    violations: string[];
  } {
    const minimums = this.getMinimums(trainingLevel);
    const reasons: string[] = [];
    const violations: string[] = [];

    // Hard block conditions (apply to all training levels)
    if (weather.hasThunderstorms && !minimums.allowThunderstorms) {
      violations.push('Thunderstorms detected - flight not permitted');
      return {
        passes: false,
        reasons: [],
        violations,
      };
    }

    if (weather.hasIcing && !minimums.allowIcing) {
      violations.push('Icing conditions detected - flight not permitted');
      return {
        passes: false,
        reasons: [],
        violations,
      };
    }

    // Check visibility
    if (weather.visibility !== undefined) {
      if (weather.visibility < minimums.minVisibility) {
        violations.push(
          `Visibility ${weather.visibility.toFixed(2)} sm below minimum ${minimums.minVisibility} sm`
        );
      } else {
        reasons.push(
          `Visibility ${weather.visibility.toFixed(2)} sm meets minimum ${minimums.minVisibility} sm`
        );
      }
    } else {
      // Missing visibility data
      if (minimums.minVisibility > 0) {
        violations.push('Visibility data not available');
      }
    }

    // Check ceiling
    if (weather.ceiling !== undefined) {
      if (weather.ceiling < minimums.minCeiling) {
        violations.push(
          `Ceiling ${weather.ceiling} ft below minimum ${minimums.minCeiling} ft AGL`
        );
      } else {
        reasons.push(
          `Ceiling ${weather.ceiling} ft meets minimum ${minimums.minCeiling} ft AGL`
        );
      }
    } else {
      // Unlimited ceiling (undefined) is acceptable if IMC is allowed
      if (!minimums.allowIMC && minimums.minCeiling > 0) {
        // For VFR-only pilots, unlimited ceiling might indicate clear skies (good)
        // But we need to be conservative - if ceiling is undefined and we require a minimum, it's a violation
        violations.push('Ceiling data not available');
      } else if (minimums.allowIMC) {
        reasons.push('Unlimited ceiling acceptable for instrument-rated pilot');
      }
    }

    // Check wind speed
    if (weather.windSpeed !== undefined) {
      if (weather.windSpeed > minimums.maxWindSpeed) {
        violations.push(
          `Wind speed ${weather.windSpeed} kt exceeds maximum ${minimums.maxWindSpeed} kt`
        );
      } else {
        reasons.push(
          `Wind speed ${weather.windSpeed} kt within maximum ${minimums.maxWindSpeed} kt`
        );
      }
    }

    // Check wind gusts (if present, should be reasonable)
    if (weather.windGusts !== undefined && weather.windSpeed !== undefined) {
      const gustDifference = weather.windGusts - weather.windSpeed;
      if (gustDifference > 10) {
        violations.push(
          `Wind gusts ${weather.windGusts} kt significantly exceed wind speed ${weather.windSpeed} kt`
        );
      }
    }

    const passes = violations.length === 0;

    return {
      passes,
      reasons,
      violations,
    };
  }

  /**
   * Check if weather conditions are safe for a training level
   * Simplified boolean check
   */
  static isSafe(weather: WeatherEvaluation, trainingLevel: TrainingLevel): boolean {
    return this.checkMinimums(weather, trainingLevel).passes;
  }

  /**
   * Get all hard block conditions (thunderstorms, icing)
   * These apply regardless of training level
   */
  static getHardBlocks(weather: WeatherEvaluation): string[] {
    const blocks: string[] = [];

    if (weather.hasThunderstorms) {
      blocks.push('Thunderstorms');
    }

    if (weather.hasIcing) {
      blocks.push('Icing conditions');
    }

    return blocks;
  }

  /**
   * Check if weather has any hard block conditions
   */
  static hasHardBlocks(weather: WeatherEvaluation): boolean {
    return this.getHardBlocks(weather).length > 0;
  }
}

