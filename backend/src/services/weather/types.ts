/**
 * Weather data types for METAR/TAF and WeatherAPI.com
 */

export interface MetarData {
  icao: string;
  raw: string;
  ceiling?: number; // Ceiling in feet AGL
  visibility?: number; // Visibility in statute miles
  windSpeed?: number; // Wind speed in knots
  windDirection?: number; // Wind direction in degrees
  windGusts?: number; // Wind gusts in knots
  temperature?: number; // Temperature in Celsius
  dewpoint?: number; // Dewpoint in Celsius
  hasThunderstorms: boolean;
  hasIcing: boolean;
  timestamp: Date;
}

export interface TafData {
  icao: string;
  raw: string;
  forecasts: TafForecast[];
  timestamp: Date;
}

export interface TafForecast {
  startTime: Date;
  endTime: Date;
  ceiling?: number;
  visibility?: number;
  windSpeed?: number;
  windDirection?: number;
  windGusts?: number;
  hasThunderstorms: boolean;
  hasIcing: boolean;
  probability?: number; // Probability of conditions (0-100)
}

export interface OpenWeatherData {
  lat: number;
  lon: number;
  temperature: number; // Celsius
  dewpoint: number; // Celsius (calculated from humidity)
  cloudCover: number; // 0-100 percentage
  visibility: number; // Meters
  windSpeed: number; // m/s
  windDirection: number; // Degrees
  conditions: string; // Weather condition code
  timestamp: Date;
}

export interface WeatherEvaluation {
  location: string;
  lat?: number;
  lon?: number;
  ceiling?: number; // Feet AGL
  visibility?: number; // Statute miles
  windSpeed?: number; // Knots
  windGusts?: number; // Knots
  cloudCover?: number; // 0-100 percentage (for clear skies check)
  conditions?: string; // Weather condition text (e.g., "Clear", "Cloudy", "Rain")
  hasThunderstorms: boolean;
  hasIcing: boolean;
  source: 'metar' | 'weatherapi' | 'estimated';
  timestamp: Date;
}

