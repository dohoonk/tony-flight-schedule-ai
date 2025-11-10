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
  minVisibility: number; // Statute miles (0 = no requirement)
  minCeiling: number; // Feet AGL (0 = no requirement)
  maxWindSpeed: number; // Knots (Infinity = no requirement)
  allowIMC: boolean; // Allow Instrument Meteorological Conditions
  requireClearSkies: boolean; // Student pilots require clear skies (cloud cover < 20% or ceiling > 3000 ft)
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
        // Student Pilot: Clear skies, visibility > 5 mi, winds < 10 kt
        return {
          minVisibility: 5, // Statute miles (strict: must be > 5)
          minCeiling: 0, // No ceiling requirement (clear skies check handles this)
          maxWindSpeed: 10, // Knots (strict: must be < 10)
          allowIMC: false, // Must be VFR (clear skies)
          requireClearSkies: true, // Student requires clear skies
          allowThunderstorms: false,
          allowIcing: false,
        };

      case TrainingLevel.PRIVATE:
        // Private Pilot: Visibility > 3 mi, ceiling > 1000 ft
        return {
          minVisibility: 3, // Statute miles (strict: must be > 3)
          minCeiling: 1000, // Feet AGL (strict: must be > 1000)
          maxWindSpeed: Infinity, // No wind speed requirement
          allowIMC: false, // VFR only
          requireClearSkies: false, // No clear skies requirement
          allowThunderstorms: false,
          allowIcing: false,
        };

      case TrainingLevel.INSTRUMENT_RATED:
        // Instrument Rated: IMC acceptable, no thunderstorms or icing
        return {
          minVisibility: 0, // No minimum (IMC acceptable)
          minCeiling: 0, // No minimum (IMC acceptable)
          maxWindSpeed: Infinity, // No wind speed requirement
          allowIMC: true, // IMC is acceptable
          requireClearSkies: false, // No clear skies requirement
          allowThunderstorms: false, // No thunderstorms
          allowIcing: false, // No icing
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

    // Check visibility (strict: must be GREATER than minimum, not equal)
    if (minimums.minVisibility > 0) {
      if (weather.visibility !== undefined) {
        if (weather.visibility <= minimums.minVisibility) {
          violations.push(
            `Visibility ${weather.visibility.toFixed(2)} sm must be greater than ${minimums.minVisibility} sm`
          );
        } else {
          reasons.push(
            `Visibility ${weather.visibility.toFixed(2)} sm exceeds minimum ${minimums.minVisibility} sm`
          );
        }
      } else {
        violations.push('Visibility data not available');
      }
    }

    // Check ceiling (only if minCeiling > 0, strict: must be GREATER than minimum)
    if (minimums.minCeiling > 0) {
      if (weather.ceiling !== undefined) {
        if (weather.ceiling <= minimums.minCeiling) {
          violations.push(
            `Ceiling ${weather.ceiling} ft must be greater than ${minimums.minCeiling} ft AGL`
          );
        } else {
          reasons.push(
            `Ceiling ${weather.ceiling} ft exceeds minimum ${minimums.minCeiling} ft AGL`
          );
        }
      } else {
        violations.push('Ceiling data not available');
      }
    } else if (minimums.allowIMC && weather.ceiling === undefined) {
      // Unlimited ceiling is acceptable for instrument-rated pilots
      reasons.push('Unlimited ceiling acceptable for instrument-rated pilot');
    }

    // Check clear skies requirement (Student Pilot only)
    if (minimums.requireClearSkies) {
      // Clear skies means: 
      // - cloud cover < 20% (if available), OR
      // - ceiling > 3000 ft (if available), OR
      // - ceiling undefined (unlimited = clear skies)
      const hasClearSkies = 
        (weather.cloudCover !== undefined && weather.cloudCover < 20) ||
        (weather.ceiling !== undefined && weather.ceiling > 3000) ||
        (weather.ceiling === undefined && weather.cloudCover === undefined); // Unlimited ceiling = clear
      
      if (!hasClearSkies) {
        if (weather.cloudCover !== undefined) {
          violations.push(`Clear skies required for student pilots: cloud cover ${weather.cloudCover}% must be < 20%`);
        } else if (weather.ceiling !== undefined) {
          violations.push(`Clear skies required for student pilots: ceiling ${weather.ceiling} ft must be > 3000 ft`);
        } else {
          violations.push('Clear skies required for student pilots: insufficient cloud/ceiling data');
        }
      } else {
        reasons.push('Clear skies condition met');
      }
    }

    // Check wind speed (only if maxWindSpeed < Infinity, strict: must be LESS than maximum)
    if (minimums.maxWindSpeed < Infinity) {
      if (weather.windSpeed !== undefined) {
        if (weather.windSpeed >= minimums.maxWindSpeed) {
          violations.push(
            `Wind speed ${weather.windSpeed} kt must be less than ${minimums.maxWindSpeed} kt`
          );
        } else {
          reasons.push(
            `Wind speed ${weather.windSpeed} kt is less than maximum ${minimums.maxWindSpeed} kt`
          );
        }
      } else {
        violations.push('Wind speed data not available');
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

