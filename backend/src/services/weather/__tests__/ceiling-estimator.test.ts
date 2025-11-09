import { CeilingEstimator } from '../ceiling-estimator';
import { OpenWeatherData } from '../types';

describe('CeilingEstimator', () => {
  describe('estimateCeiling', () => {
    it('should calculate ceiling correctly using FAA formula', () => {
      // Example: 12°C temp, 10°C dewpoint = 2°C spread
      // Expected: 2 * 400 = 800 ft
      const ceiling = CeilingEstimator.estimateCeiling(12, 10);
      expect(ceiling).toBe(800);
    });

    it('should return 0 for negative spread (temp below dewpoint)', () => {
      const ceiling = CeilingEstimator.estimateCeiling(10, 12);
      expect(ceiling).toBe(0);
    });

    it('should return 100 for very small spread (< 0.5°C)', () => {
      const ceiling = CeilingEstimator.estimateCeiling(12, 11.6);
      expect(ceiling).toBe(100);
    });

    it('should return undefined for missing temperature', () => {
      const ceiling = CeilingEstimator.estimateCeiling(undefined as any, 10);
      expect(ceiling).toBeUndefined();
    });

    it('should return undefined for missing dewpoint', () => {
      const ceiling = CeilingEstimator.estimateCeiling(12, undefined as any);
      expect(ceiling).toBeUndefined();
    });

    it('should return undefined for unrealistic high ceiling (> 50,000 ft)', () => {
      // 150°C spread would give 60,000 ft - should return undefined
      const ceiling = CeilingEstimator.estimateCeiling(100, -50);
      expect(ceiling).toBeUndefined();
    });

    it('should handle various temperature spreads', () => {
      expect(CeilingEstimator.estimateCeiling(20, 15)).toBe(2000); // 5°C spread
      expect(CeilingEstimator.estimateCeiling(25, 20)).toBe(2000); // 5°C spread
      expect(CeilingEstimator.estimateCeiling(15, 10)).toBe(2000); // 5°C spread
    });
  });

  describe('estimateFromWeatherData', () => {
    it('should estimate ceiling from OpenWeatherData', () => {
      const weatherData: OpenWeatherData = {
        lat: 40.7128,
        lon: -74.0060,
        temperature: 12,
        dewpoint: 10,
        cloudCover: 50,
        visibility: 10,
        windSpeed: 10,
        windDirection: 180,
        conditions: 'Clouds',
        timestamp: new Date(),
      };

      const ceiling = CeilingEstimator.estimateFromWeatherData(weatherData);
      expect(ceiling).toBe(800);
    });
  });

  describe('estimateBatch', () => {
    it('should estimate ceiling for multiple weather data points', () => {
      const weatherDataArray: OpenWeatherData[] = [
        { lat: 0, lon: 0, temperature: 12, dewpoint: 10, cloudCover: 50, visibility: 10, windSpeed: 10, windDirection: 180, conditions: 'Clouds', timestamp: new Date() },
        { lat: 0, lon: 0, temperature: 20, dewpoint: 15, cloudCover: 50, visibility: 10, windSpeed: 10, windDirection: 180, conditions: 'Clouds', timestamp: new Date() },
        { lat: 0, lon: 0, temperature: 15, dewpoint: 10, cloudCover: 50, visibility: 10, windSpeed: 10, windDirection: 180, conditions: 'Clouds', timestamp: new Date() },
      ];

      const ceilings = CeilingEstimator.estimateBatch(weatherDataArray);
      expect(ceilings).toEqual([800, 2000, 2000]);
    });
  });

  describe('getCeilingCategory', () => {
    it('should return correct category for ceiling values', () => {
      expect(CeilingEstimator.getCeilingCategory(300)).toBe('Very Low');
      expect(CeilingEstimator.getCeilingCategory(800)).toBe('Low');
      expect(CeilingEstimator.getCeilingCategory(2000)).toBe('Moderate');
      expect(CeilingEstimator.getCeilingCategory(5000)).toBe('High');
      expect(CeilingEstimator.getCeilingCategory(15000)).toBe('Very High');
      expect(CeilingEstimator.getCeilingCategory(undefined)).toBe('Unlimited');
    });
  });

  describe('meetsMinimum', () => {
    it('should return true if ceiling meets minimum', () => {
      expect(CeilingEstimator.meetsMinimum(2000, 1000)).toBe(true);
      expect(CeilingEstimator.meetsMinimum(1000, 1000)).toBe(true);
      expect(CeilingEstimator.meetsMinimum(500, 1000)).toBe(false);
    });

    it('should return true for unlimited ceiling', () => {
      expect(CeilingEstimator.meetsMinimum(undefined, 1000)).toBe(true);
    });
  });
});

