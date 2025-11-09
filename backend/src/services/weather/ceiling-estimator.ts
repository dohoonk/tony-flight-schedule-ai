import { OpenWeatherData } from './types';

/**
 * Corridor Ceiling Estimation Service
 * 
 * Implements FAA-standard cloud base estimation formula for en-route weather.
 * Since METAR data is only available at airports, we estimate ceiling for flight
 * corridor waypoints using temperature and dewpoint data from OpenWeatherMap.
 * 
 * Formula: Ceiling_ft ≈ (Temp_C - Dewpoint_C) * 400
 * 
 * This is the industry-standard lapse-rate cloud base approximation used in
 * flight planning and pilot weather training (FAA PHAK - Pilot's Handbook of Aeronautical Knowledge).
 */
export class CeilingEstimator {
  /**
   * Estimate cloud base ceiling in feet AGL (Above Ground Level)
   * 
   * Formula: Ceiling_ft ≈ (Temp_C - Dewpoint_C) * 400
   * 
   * @param temperature - Temperature in Celsius
   * @param dewpoint - Dewpoint in Celsius
   * @returns Estimated ceiling in feet AGL, or undefined if calculation is invalid
   */
  static estimateCeiling(temperature: number, dewpoint: number): number | undefined {
    // Validate inputs
    if (temperature === undefined || temperature === null || isNaN(temperature)) {
      return undefined;
    }
    
    if (dewpoint === undefined || dewpoint === null || isNaN(dewpoint)) {
      return undefined;
    }

    // Calculate temperature-dewpoint spread
    const spread = temperature - dewpoint;

    // Handle edge cases:
    // - Negative spread: Temperature below dewpoint (rare, indicates supersaturation)
    //   In this case, ceiling is effectively at ground level (0 ft)
    if (spread < 0) {
      return 0;
    }

    // - Very small spread (< 0.5°C): Very high humidity, ceiling likely very low
    //   Return minimum ceiling of 100 ft to avoid unrealistic values
    if (spread < 0.5) {
      return 100;
    }

    // Apply FAA formula: Ceiling = (Temp - Dewpoint) * 400 feet
    const ceiling = Math.round(spread * 400);

    // Cap maximum ceiling at 50,000 ft (unrealistic values indicate clear skies)
    // In practice, if ceiling is this high, we treat it as unlimited
    if (ceiling > 50000) {
      return undefined; // Unlimited ceiling
    }

    return ceiling;
  }

  /**
   * Estimate ceiling from OpenWeatherData
   * 
   * @param weatherData - OpenWeatherMap data containing temperature and dewpoint
   * @returns Estimated ceiling in feet AGL, or undefined if calculation is invalid
   */
  static estimateFromWeatherData(weatherData: OpenWeatherData): number | undefined {
    return this.estimateCeiling(weatherData.temperature, weatherData.dewpoint);
  }

  /**
   * Estimate ceiling for multiple weather data points
   * Useful for flight corridor waypoints
   * 
   * @param weatherDataArray - Array of OpenWeatherMap data
   * @returns Array of estimated ceilings (same length as input, undefined for invalid calculations)
   */
  static estimateBatch(weatherDataArray: OpenWeatherData[]): Array<number | undefined> {
    return weatherDataArray.map((data) => this.estimateFromWeatherData(data));
  }

  /**
   * Get ceiling category for display/analysis
   * 
   * @param ceiling - Ceiling in feet AGL, or undefined for unlimited
   * @returns Category string
   */
  static getCeilingCategory(ceiling: number | undefined): string {
    if (ceiling === undefined) {
      return 'Unlimited';
    }
    
    if (ceiling < 500) {
      return 'Very Low';
    }
    if (ceiling < 1000) {
      return 'Low';
    }
    if (ceiling < 3000) {
      return 'Moderate';
    }
    if (ceiling < 10000) {
      return 'High';
    }
    
    return 'Very High';
  }

  /**
   * Check if ceiling meets minimum requirements
   * 
   * @param ceiling - Ceiling in feet AGL, or undefined for unlimited
   * @param minimum - Minimum required ceiling in feet
   * @returns true if ceiling meets or exceeds minimum, false otherwise
   */
  static meetsMinimum(ceiling: number | undefined, minimum: number): boolean {
    if (ceiling === undefined) {
      return true; // Unlimited ceiling always meets minimum
    }
    
    return ceiling >= minimum;
  }
}

