import axios from 'axios';
import { config } from '../../config/env';
import { CacheService } from '../cache/cache.service';
import { OpenWeatherData } from './types';

/**
 * OpenWeatherMap OneCall API 3.0 service
 * Used for fetching weather data at specific lat/lon coordinates (flight corridors)
 * 
 * API Documentation: https://openweathermap.org/api/one-call-3
 */
class OpenWeatherService {
  private readonly baseUrl = 'https://api.openweathermap.org/data/3.0/onecall';
  private readonly apiKey: string;

  constructor() {
    this.apiKey = config.openweathermapApiKey;
    if (!this.apiKey) {
      throw new Error('OPENWEATHERMAP_API_KEY is required. Get your API key at https://openweathermap.org/api');
    }
  }

  /**
   * Calculate dewpoint from temperature and relative humidity
   * Using Magnus formula approximation
   */
  private calculateDewpoint(temperature: number, humidity: number): number {
    // Magnus formula: Td = T - ((100 - RH) / 5)
    // More accurate: Td = (T * (1 - RH/100)) / (1 + T/235)
    const a = 17.27;
    const b = 237.7;
    const alpha = ((a * temperature) / (b + temperature)) + Math.log(humidity / 100.0);
    return (b * alpha) / (a - alpha);
  }

  /**
   * Get current hour (0-23) for cache key
   */
  private getCurrentHour(): number {
    return new Date().getHours();
  }

  /**
   * Fetch weather data for a specific coordinate
   * Uses caching with coordinate-hour granularity (90-minute TTL)
   * 
   * @param lat - Latitude
   * @param lon - Longitude
   * @param timestamp - Optional timestamp for future forecasts (defaults to current time)
   */
  async fetchWeather(
    lat: number,
    lon: number,
    timestamp?: Date
  ): Promise<OpenWeatherData> {
    const hour = timestamp ? timestamp.getHours() : this.getCurrentHour();

    // Check cache first
    const cached = await CacheService.get(lat, lon, hour);
    if (cached) {
      return cached as OpenWeatherData;
    }

    try {
      // Fetch current weather and forecast
      const url = `${this.baseUrl}`;
      const params = {
        lat: lat.toString(),
        lon: lon.toString(),
        appid: this.apiKey,
        units: 'metric', // Use metric for temperature (Celsius)
        exclude: 'minutely,alerts', // Exclude unnecessary data
      };

      const response = await axios.get(url, {
        params,
        timeout: 10000,
      });

      const data = response.data;

      // Extract current weather
      const current = data.current;
      const weather = current.weather?.[0];

      // Calculate dewpoint from temperature and humidity
      const temperature = current.temp;
      const humidity = current.humidity || 0;
      const dewpoint = this.calculateDewpoint(temperature, humidity);

      // Extract cloud cover (0-100%)
      const cloudCover = current.clouds || 0;

      // Convert visibility from meters to statute miles
      const visibilityMeters = current.visibility || 10000; // Default 10km if not available
      const visibility = visibilityMeters * 0.000621371; // Convert to statute miles

      // Convert wind from m/s to knots
      const windSpeed = (current.wind_speed || 0) * 1.94384;
      const windDirection = current.wind_deg || 0;

      const weatherData: OpenWeatherData = {
        lat,
        lon,
        temperature,
        dewpoint,
        cloudCover,
        visibility,
        windSpeed,
        windDirection,
        conditions: weather?.main || 'Clear',
        timestamp: new Date(current.dt * 1000), // Convert Unix timestamp to Date
      };

      // Cache the result (90-minute TTL)
      await CacheService.set(lat, lon, hour, weatherData, { ttl: 5400 });

      return weatherData;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) {
          throw new Error('Invalid OpenWeatherMap API key. Please check your OPENWEATHERMAP_API_KEY.');
        }
        if (error.response?.status === 429) {
          throw new Error('OpenWeatherMap API rate limit exceeded. Please try again later.');
        }
        if (error.response?.status === 400) {
          throw new Error(`Invalid coordinates: lat=${lat}, lon=${lon}`);
        }
        throw new Error(`Failed to fetch weather data: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Fetch weather for multiple coordinates (batch)
   * Useful for flight corridor waypoints
   */
  async fetchWeatherBatch(
    coordinates: Array<{ lat: number; lon: number }>
  ): Promise<OpenWeatherData[]> {
    const promises = coordinates.map((coord) =>
      this.fetchWeather(coord.lat, coord.lon).catch((error) => {
        console.error(`Failed to fetch weather for ${coord.lat}, ${coord.lon}:`, error);
        // Return a default/error object instead of failing the entire batch
        return {
          lat: coord.lat,
          lon: coord.lon,
          temperature: 0,
          dewpoint: 0,
          cloudCover: 0,
          visibility: 0,
          windSpeed: 0,
          windDirection: 0,
          conditions: 'Unknown',
          timestamp: new Date(),
        } as OpenWeatherData;
      })
    );

    return Promise.all(promises);
  }

  /**
   * Get forecast data for a specific time
   * Uses hourly forecast from OneCall API
   */
  async fetchForecast(
    lat: number,
    lon: number,
    targetTime: Date
  ): Promise<OpenWeatherData> {
    const hour = targetTime.getHours();

    // Check cache first
    const cached = await CacheService.get(lat, lon, hour);
    if (cached) {
      return cached as OpenWeatherData;
    }

    try {
      const url = `${this.baseUrl}`;
      const params = {
        lat: lat.toString(),
        lon: lon.toString(),
        appid: this.apiKey,
        units: 'metric',
        exclude: 'minutely,alerts',
      };

      const response = await axios.get(url, {
        params,
        timeout: 10000,
      });

      const data = response.data;

      // Find the closest hourly forecast to target time
      const hourly = data.hourly || [];
      const targetTimestamp = Math.floor(targetTime.getTime() / 1000);

      let closestForecast = hourly[0];
      let minDiff = Math.abs(closestForecast.dt - targetTimestamp);

      for (const forecast of hourly) {
        const diff = Math.abs(forecast.dt - targetTimestamp);
        if (diff < minDiff) {
          minDiff = diff;
          closestForecast = forecast;
        }
      }

      // Extract forecast data
      const temperature = closestForecast.temp;
      const humidity = closestForecast.humidity || 0;
      const dewpoint = this.calculateDewpoint(temperature, humidity);
      const cloudCover = closestForecast.clouds || 0;
      const visibilityMeters = closestForecast.visibility || 10000;
      const visibility = visibilityMeters * 0.000621371;
      const windSpeed = (closestForecast.wind_speed || 0) * 1.94384;
      const windDirection = closestForecast.wind_deg || 0;
      const weather = closestForecast.weather?.[0];

      const weatherData: OpenWeatherData = {
        lat,
        lon,
        temperature,
        dewpoint,
        cloudCover,
        visibility,
        windSpeed,
        windDirection,
        conditions: weather?.main || 'Clear',
        timestamp: new Date(closestForecast.dt * 1000),
      };

      // Cache the result
      await CacheService.set(lat, lon, hour, weatherData, { ttl: 5400 });

      return weatherData;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) {
          throw new Error('Invalid OpenWeatherMap API key.');
        }
        if (error.response?.status === 429) {
          throw new Error('OpenWeatherMap API rate limit exceeded.');
        }
        throw new Error(`Failed to fetch forecast: ${error.message}`);
      }
      throw error;
    }
  }
}

// Export singleton instance
export const openWeatherService = new OpenWeatherService();

