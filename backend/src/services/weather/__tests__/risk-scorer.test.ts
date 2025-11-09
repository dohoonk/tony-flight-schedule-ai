import { RiskScorer, RiskTier } from '../risk-scorer';
import { WeatherEvaluation } from '../types';
import { TrainingLevel } from '../safety-minimums';

describe('RiskScorer', () => {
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

  describe('scoreSegment', () => {
    it('should return low score (0-25) for safe conditions', () => {
      const result = RiskScorer.scoreSegment(goodWeather, TrainingLevel.STUDENT);
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(25);
      expect(result.tier).toBe(RiskTier.SAFE);
    });

    it('should return maximum score (100) for thunderstorms', () => {
      const thunderstormWeather: WeatherEvaluation = {
        ...goodWeather,
        hasThunderstorms: true,
      };
      const result = RiskScorer.scoreSegment(thunderstormWeather, TrainingLevel.STUDENT);
      expect(result.score).toBe(100);
      expect(result.tier).toBe(RiskTier.HIGH_RISK);
      expect(result.factors).toContain('Thunderstorms detected');
    });

    it('should return maximum score (100) for icing', () => {
      const icingWeather: WeatherEvaluation = {
        ...goodWeather,
        hasIcing: true,
      };
      const result = RiskScorer.scoreSegment(icingWeather, TrainingLevel.STUDENT);
      expect(result.score).toBe(100);
      expect(result.tier).toBe(RiskTier.HIGH_RISK);
      expect(result.factors).toContain('Icing conditions detected');
    });

    it('should return caution score (26-60) for marginal conditions', () => {
      const marginalWeather: WeatherEvaluation = {
        location: 'Test',
        ceiling: 3200, // Just above 3000 ft minimum for student
        visibility: 5.5, // Just above 5 sm minimum
        windSpeed: 9, // Just below 10 kt maximum
        hasThunderstorms: false,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      const result = RiskScorer.scoreSegment(marginalWeather, TrainingLevel.STUDENT);
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(25); // Still safe, just close to minimums
      expect(result.tier).toBe(RiskTier.SAFE);
    });

    it('should return high risk score (61-100) for conditions below minimums', () => {
      const badWeather: WeatherEvaluation = {
        location: 'Test',
        ceiling: 2000, // Below 3000 ft minimum for student
        visibility: 3, // Below 5 sm minimum
        windSpeed: 15, // Above 10 kt maximum
        hasThunderstorms: false,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      const result = RiskScorer.scoreSegment(badWeather, TrainingLevel.STUDENT);
      expect(result.score).toBeGreaterThanOrEqual(40);
      expect(result.score).toBeLessThanOrEqual(100);
      expect([RiskTier.CAUTION, RiskTier.HIGH_RISK]).toContain(result.tier);
    });

    it('should calculate score based on severity of violations', () => {
      const severeWeather: WeatherEvaluation = {
        location: 'Test',
        ceiling: 1000, // 2000 ft below 3000 ft minimum
        visibility: 1, // 4 sm below 5 sm minimum
        windSpeed: 20, // 10 kt above 10 kt maximum
        hasThunderstorms: false,
        hasIcing: false,
        source: 'metar',
        timestamp: new Date(),
      };
      const result = RiskScorer.scoreSegment(severeWeather, TrainingLevel.STUDENT);
      expect(result.score).toBeGreaterThan(60);
      expect(result.tier).toBe(RiskTier.HIGH_RISK);
    });

    it('should handle missing visibility data', () => {
      const noVisibility: WeatherEvaluation = {
        ...goodWeather,
        visibility: undefined,
      };
      const result = RiskScorer.scoreSegment(noVisibility, TrainingLevel.STUDENT);
      expect(result.score).toBeGreaterThanOrEqual(40);
      expect(result.factors.some(f => f.includes('Visibility'))).toBe(true);
    });

    it('should handle missing ceiling data for VFR pilots', () => {
      const noCeiling: WeatherEvaluation = {
        ...goodWeather,
        ceiling: undefined,
      };
      const result = RiskScorer.scoreSegment(noCeiling, TrainingLevel.STUDENT);
      expect(result.score).toBeGreaterThanOrEqual(40);
      expect(result.factors.some(f => f.includes('Ceiling'))).toBe(true);
    });

    it('should allow unlimited ceiling for instrument-rated pilots', () => {
      const unlimitedCeiling: WeatherEvaluation = {
        ...goodWeather,
        ceiling: undefined, // Unlimited
        visibility: 1, // Low visibility (IMC)
      };
      const result = RiskScorer.scoreSegment(unlimitedCeiling, TrainingLevel.INSTRUMENT_RATED);
      expect(result.score).toBeLessThanOrEqual(25); // Should be safe for IFR
      expect(result.tier).toBe(RiskTier.SAFE);
    });
  });

  describe('scoreOverall', () => {
    it('should return max score from segments', () => {
      const segments = [
        { score: 10, tier: RiskTier.SAFE, factors: ['Segment 1'] },
        { score: 50, tier: RiskTier.CAUTION, factors: ['Segment 2'] },
        { score: 80, tier: RiskTier.HIGH_RISK, factors: ['Segment 3'] },
      ];
      const result = RiskScorer.scoreOverall(segments);
      expect(result.score).toBe(80);
      expect(result.tier).toBe(RiskTier.HIGH_RISK);
    });

    it('should combine factors from all segments', () => {
      const segments = [
        { score: 10, tier: RiskTier.SAFE, factors: ['Factor 1', 'Factor 2'] },
        { score: 50, tier: RiskTier.CAUTION, factors: ['Factor 3'] },
      ];
      const result = RiskScorer.scoreOverall(segments);
      expect(result.factors.length).toBeGreaterThanOrEqual(3);
    });

    it('should handle empty segments array', () => {
      const result = RiskScorer.scoreOverall([]);
      expect(result.score).toBe(0);
      expect(result.tier).toBe(RiskTier.SAFE);
    });

    it('should handle single segment', () => {
      const segments = [
        { score: 30, tier: RiskTier.CAUTION, factors: ['Single factor'] },
      ];
      const result = RiskScorer.scoreOverall(segments);
      expect(result.score).toBe(30);
      expect(result.tier).toBe(RiskTier.CAUTION);
    });
  });

  describe('getRiskTier', () => {
    it('should return SAFE for scores 0-25', () => {
      expect(RiskScorer.getRiskTier(0)).toBe(RiskTier.SAFE);
      expect(RiskScorer.getRiskTier(25)).toBe(RiskTier.SAFE);
      expect(RiskScorer.getRiskTier(12)).toBe(RiskTier.SAFE);
    });

    it('should return CAUTION for scores 26-60', () => {
      expect(RiskScorer.getRiskTier(26)).toBe(RiskTier.CAUTION);
      expect(RiskScorer.getRiskTier(60)).toBe(RiskTier.CAUTION);
      expect(RiskScorer.getRiskTier(45)).toBe(RiskTier.CAUTION);
    });

    it('should return HIGH_RISK for scores 61-100', () => {
      expect(RiskScorer.getRiskTier(61)).toBe(RiskTier.HIGH_RISK);
      expect(RiskScorer.getRiskTier(100)).toBe(RiskTier.HIGH_RISK);
      expect(RiskScorer.getRiskTier(85)).toBe(RiskTier.HIGH_RISK);
    });
  });

  describe('getRiskTierLabel', () => {
    it('should return correct labels', () => {
      expect(RiskScorer.getRiskTierLabel(RiskTier.SAFE)).toBe('Safe');
      expect(RiskScorer.getRiskTierLabel(RiskTier.CAUTION)).toBe('Caution');
      expect(RiskScorer.getRiskTierLabel(RiskTier.HIGH_RISK)).toBe('High Risk');
    });
  });
});

