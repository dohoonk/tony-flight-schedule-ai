import { SafetyMinimums, TrainingLevel } from '../safety-minimums';
import { WeatherEvaluation } from '../types';

describe('SafetyMinimums', () => {
  describe('getMinimums', () => {
    it('should return correct minimums for Student Pilot', () => {
      const minimums = SafetyMinimums.getMinimums(TrainingLevel.STUDENT);
      expect(minimums.minVisibility).toBe(5);
      expect(minimums.minCeiling).toBe(3000);
      expect(minimums.maxWindSpeed).toBe(10);
      expect(minimums.allowIMC).toBe(false);
      expect(minimums.allowThunderstorms).toBe(false);
      expect(minimums.allowIcing).toBe(false);
    });

    it('should return correct minimums for Private Pilot', () => {
      const minimums = SafetyMinimums.getMinimums(TrainingLevel.PRIVATE);
      expect(minimums.minVisibility).toBe(3);
      expect(minimums.minCeiling).toBe(1000);
      expect(minimums.maxWindSpeed).toBe(20);
      expect(minimums.allowIMC).toBe(false);
    });

    it('should return correct minimums for Instrument Rated', () => {
      const minimums = SafetyMinimums.getMinimums(TrainingLevel.INSTRUMENT_RATED);
      expect(minimums.minVisibility).toBe(0);
      expect(minimums.minCeiling).toBe(0);
      expect(minimums.maxWindSpeed).toBe(30);
      expect(minimums.allowIMC).toBe(true);
      expect(minimums.allowThunderstorms).toBe(false); // Still no thunderstorms
      expect(minimums.allowIcing).toBe(false); // Still no icing
    });
  });

  describe('checkMinimums', () => {
    const goodWeather: WeatherEvaluation = {
      location: 'Test',
      ceiling: 5000,
      visibility: 10,
      windSpeed: 8,
      hasThunderstorms: false,
      hasIcing: false,
      source: 'metar',
      timestamp: new Date(),
    };

    it('should pass for Student Pilot with good weather', () => {
      const result = SafetyMinimums.checkMinimums(goodWeather, TrainingLevel.STUDENT);
      expect(result.passes).toBe(true);
      expect(result.violations.length).toBe(0);
    });

    it('should fail for Student Pilot with low visibility', () => {
      const badWeather: WeatherEvaluation = {
        ...goodWeather,
        visibility: 3, // Below 5 sm minimum
      };
      const result = SafetyMinimums.checkMinimums(badWeather, TrainingLevel.STUDENT);
      expect(result.passes).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
    });

    it('should fail for Student Pilot with low ceiling', () => {
      const badWeather: WeatherEvaluation = {
        ...goodWeather,
        ceiling: 2000, // Below 3000 ft minimum
      };
      const result = SafetyMinimums.checkMinimums(badWeather, TrainingLevel.STUDENT);
      expect(result.passes).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
    });

    it('should fail for Student Pilot with high wind', () => {
      const badWeather: WeatherEvaluation = {
        ...goodWeather,
        windSpeed: 15, // Above 10 kt maximum
      };
      const result = SafetyMinimums.checkMinimums(badWeather, TrainingLevel.STUDENT);
      expect(result.passes).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
    });

    it('should fail for any training level with thunderstorms', () => {
      const thunderstormWeather: WeatherEvaluation = {
        ...goodWeather,
        hasThunderstorms: true,
      };
      
      const studentResult = SafetyMinimums.checkMinimums(thunderstormWeather, TrainingLevel.STUDENT);
      expect(studentResult.passes).toBe(false);
      expect(studentResult.violations).toContain('Thunderstorms detected - flight not permitted');

      const instrumentResult = SafetyMinimums.checkMinimums(thunderstormWeather, TrainingLevel.INSTRUMENT_RATED);
      expect(instrumentResult.passes).toBe(false);
    });

    it('should fail for any training level with icing', () => {
      const icingWeather: WeatherEvaluation = {
        ...goodWeather,
        hasIcing: true,
      };
      
      const result = SafetyMinimums.checkMinimums(icingWeather, TrainingLevel.PRIVATE);
      expect(result.passes).toBe(false);
      expect(result.violations).toContain('Icing conditions detected - flight not permitted');
    });

    it('should pass for Private Pilot with acceptable weather', () => {
      const privateWeather: WeatherEvaluation = {
        ...goodWeather,
        visibility: 4, // Above 3 sm minimum
        ceiling: 1500, // Above 1000 ft minimum
        windSpeed: 15, // Below 20 kt maximum
      };
      const result = SafetyMinimums.checkMinimums(privateWeather, TrainingLevel.PRIVATE);
      expect(result.passes).toBe(true);
    });

    it('should pass for Instrument Rated with IMC conditions', () => {
      const imcWeather: WeatherEvaluation = {
        location: 'Test',
        ceiling: 500, // Low ceiling
        visibility: 1, // Low visibility
        windSpeed: 25,
        hasThunderstorms: false,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      const result = SafetyMinimums.checkMinimums(imcWeather, TrainingLevel.INSTRUMENT_RATED);
      expect(result.passes).toBe(true); // IMC is acceptable for instrument-rated
    });

    it('should handle missing visibility data', () => {
      const noVisibility: WeatherEvaluation = {
        ...goodWeather,
        visibility: undefined,
      };
      const result = SafetyMinimums.checkMinimums(noVisibility, TrainingLevel.STUDENT);
      expect(result.passes).toBe(false);
      expect(result.violations).toContain('Visibility data not available');
    });

    it('should handle missing ceiling data', () => {
      const noCeiling: WeatherEvaluation = {
        ...goodWeather,
        ceiling: undefined,
      };
      const result = SafetyMinimums.checkMinimums(noCeiling, TrainingLevel.STUDENT);
      expect(result.passes).toBe(false);
      expect(result.violations).toContain('Ceiling data not available');
    });

    it('should handle unlimited ceiling for instrument-rated', () => {
      const unlimitedCeiling: WeatherEvaluation = {
        ...goodWeather,
        ceiling: undefined, // Unlimited
      };
      const result = SafetyMinimums.checkMinimums(unlimitedCeiling, TrainingLevel.INSTRUMENT_RATED);
      expect(result.passes).toBe(true);
      expect(result.reasons).toContain('Unlimited ceiling acceptable for instrument-rated pilot');
    });

    it('should flag excessive wind gusts', () => {
      const gustyWeather: WeatherEvaluation = {
        ...goodWeather,
        windSpeed: 8,
        windGusts: 25, // 17 kt difference
      };
      const result = SafetyMinimums.checkMinimums(gustyWeather, TrainingLevel.STUDENT);
      expect(result.passes).toBe(false);
      expect(result.violations.some(v => v.includes('Wind gusts'))).toBe(true);
    });
  });

  describe('isSafe', () => {
    it('should return true for safe weather', () => {
      const weather: WeatherEvaluation = {
        location: 'Test',
        ceiling: 5000,
        visibility: 10,
        windSpeed: 8,
        hasThunderstorms: false,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      expect(SafetyMinimums.isSafe(weather, TrainingLevel.STUDENT)).toBe(true);
    });

    it('should return false for unsafe weather', () => {
      const weather: WeatherEvaluation = {
        location: 'Test',
        ceiling: 2000,
        visibility: 3,
        windSpeed: 15,
        hasThunderstorms: false,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      expect(SafetyMinimums.isSafe(weather, TrainingLevel.STUDENT)).toBe(false);
    });
  });

  describe('getHardBlocks', () => {
    it('should return empty array for safe weather', () => {
      const weather: WeatherEvaluation = {
        location: 'Test',
        hasThunderstorms: false,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      expect(SafetyMinimums.getHardBlocks(weather)).toEqual([]);
    });

    it('should return thunderstorms for thunderstorm weather', () => {
      const weather: WeatherEvaluation = {
        location: 'Test',
        hasThunderstorms: true,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      expect(SafetyMinimums.getHardBlocks(weather)).toContain('Thunderstorms');
    });

    it('should return icing for icing weather', () => {
      const weather: WeatherEvaluation = {
        location: 'Test',
        hasThunderstorms: false,
        hasIcing: true,
        source: 'metar',
        timestamp: new Date(),
      };
      expect(SafetyMinimums.getHardBlocks(weather)).toContain('Icing conditions');
    });
  });

  describe('hasHardBlocks', () => {
    it('should return false when no hard blocks', () => {
      const weather: WeatherEvaluation = {
        location: 'Test',
        hasThunderstorms: false,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      expect(SafetyMinimums.hasHardBlocks(weather)).toBe(false);
    });

    it('should return true when hard blocks present', () => {
      const weather: WeatherEvaluation = {
        location: 'Test',
        hasThunderstorms: true,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      expect(SafetyMinimums.hasHardBlocks(weather)).toBe(true);
    });
  });
});

