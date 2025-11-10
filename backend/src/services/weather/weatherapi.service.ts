import axios from 'axios';
import { config } from '../../config/env';
import { CacheService } from '../cache/cache.service';
import { OpenWeatherData } from './types';

/**
 * WeatherAPI.com service
 * Used for fetching weather data at specific lat/lon coordinates (flight corridors)
 * 
 * API Documentation: https://www.weatherapi.com/docs/
 */
class WeatherAPIService {
  private readonly baseUrl = 'https://api.weatherapi.com/v1';
  private readonly apiKey: string;

  constructor() {
    this.apiKey = config.weatherapiApiKey;
    if (!this.apiKey) {
      throw new Error('WEATHERAPI_API_KEY is required. Get your API key at https://www.weatherapi.com/');
    }
  }

  /**
   * Calculate dewpoint from temperature and relative humidity
   * Using Magnus formula approximation
   */
  private calculateDewpoint(temperature: number, humidity: number): number {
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
      // WeatherAPI.com uses lat,lon format for coordinates
      const query = `${lat},${lon}`;
      
      // If timestamp is provided and is in the future, use forecast endpoint
      if (timestamp && timestamp.getTime() > Date.now()) {
        return await this.fetchForecast(lat, lon, timestamp);
      }

      // Fetch current weather
      const url = `${this.baseUrl}/current.json`;
      const params = {
        key: this.apiKey,
        q: query,
        aqi: 'no', // Don't include air quality data
      };

      const response = await axios.get(url, {
        params,
        timeout: 10000,
      });

      const data = response.data;
      const current = data.current;

      // Calculate dewpoint from temperature and humidity
      const temperature = current.temp_c;
      const humidity = current.humidity || 0;
      const dewpoint = this.calculateDewpoint(temperature, humidity);

      // Extract cloud cover (0-100%)
      const cloudCover = current.cloud || 0;

      // Convert visibility from km to statute miles
      // WeatherAPI.com returns visibility in km (vis_km) and miles (vis_miles)
      // IMPORTANT: vis_miles can be rounded to 0.0 for very small values, so always prefer vis_km
      // vis_km has better precision (e.g., 0.4 km = 0.25 sm, but vis_miles might show 0.0)
      let visibilityKm: number;
      if (current.vis_km != null && typeof current.vis_km === 'number') {
        // Always use vis_km if available (even if 0, as it's the actual measurement)
        // Only default if vis_km is null/undefined
        visibilityKm = current.vis_km > 0 ? current.vis_km : 10; // Default to 10km if API reports 0
      } else if (current.vis_miles != null && current.vis_miles > 0) {
        // Fallback to vis_miles only if vis_km is not available
        visibilityKm = current.vis_miles / 0.621371;
      } else {
        // Default to 10km if visibility data is completely missing
        visibilityKm = 10;
      }
      const visibility = visibilityKm * 0.621371; // Convert km to statute miles

      // Convert wind from km/h to knots
      // WeatherAPI.com returns wind_speed in km/h
      const windSpeedKph = current.wind_kph || 0;
      const windSpeed = windSpeedKph * 0.539957; // Convert km/h to knots
      const windDirection = current.wind_degree || 0;

      // Map condition text to our conditions format
      const conditionText = current.condition?.text || 'Clear';
      const conditions = this.mapConditionText(conditionText);

      const weatherData: OpenWeatherData = {
        lat,
        lon,
        temperature,
        dewpoint,
        cloudCover,
        visibility,
        windSpeed,
        windDirection,
        conditions,
        timestamp: new Date(current.last_updated_epoch * 1000), // Convert Unix timestamp to Date
      };

      // Cache the result (90-minute TTL)
      await CacheService.set(lat, lon, hour, weatherData, { ttl: 5400 });

      return weatherData;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          throw new Error('Invalid WeatherAPI.com API key. Please check your WEATHERAPI_API_KEY.');
        }
        if (error.response?.status === 429) {
          throw new Error('WeatherAPI.com API rate limit exceeded. Please try again later.');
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
        // Return a default/error object with reasonable defaults instead of 0
        // Use typical clear weather defaults: 10 statute miles visibility (16,093 meters)
        const defaultVisibilityMeters = 16093; // 10 statute miles
        const defaultVisibility = defaultVisibilityMeters * 0.000621371; // Convert to statute miles
        return {
          lat: coord.lat,
          lon: coord.lon,
          temperature: 20, // Reasonable default
          dewpoint: 15, // Reasonable default
          cloudCover: 0, // Clear skies default
          visibility: defaultVisibility, // 10 statute miles default instead of 0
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
   * Uses forecast endpoint from WeatherAPI.com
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
      const query = `${lat},${lon}`;
      const url = `${this.baseUrl}/forecast.json`;
      
      // Calculate days ahead (max 3 days for free tier, 10 for paid)
      const now = new Date();
      const daysAhead = Math.ceil((targetTime.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const days = Math.min(Math.max(1, daysAhead), 3); // Limit to 3 days for compatibility

      const params = {
        key: this.apiKey,
        q: query,
        days: days.toString(),
        aqi: 'no',
        alerts: 'no',
      };

      const response = await axios.get(url, {
        params,
        timeout: 10000,
      });

      const data = response.data;

      // Find the closest hourly forecast to target time
      const forecastDay = data.forecast?.forecastday?.[0];
      if (!forecastDay || !forecastDay.hour) {
        // Fallback to current weather if no forecast available
        return await this.fetchWeather(lat, lon);
      }

      const hourly = forecastDay.hour;
      const targetTimestamp = Math.floor(targetTime.getTime() / 1000);

      let closestForecast = hourly[0];
      let minDiff = Math.abs(closestForecast.time_epoch - targetTimestamp);

      for (const forecast of hourly) {
        const diff = Math.abs(forecast.time_epoch - targetTimestamp);
        if (diff < minDiff) {
          minDiff = diff;
          closestForecast = forecast;
        }
      }

      // Extract forecast data
      const temperature = closestForecast.temp_c;
      const humidity = closestForecast.humidity || 0;
      const dewpoint = this.calculateDewpoint(temperature, humidity);
      const cloudCover = closestForecast.cloud || 0;
      
      // Handle 0 or undefined visibility in forecast
      // WeatherAPI.com forecast hourly data also has vis_km and vis_miles fields
      // IMPORTANT: Always prefer vis_km for precision (vis_miles can be rounded to 0.0)
      let visibilityKm: number;
      if (closestForecast.vis_km != null && typeof closestForecast.vis_km === 'number') {
        // Always use vis_km if available (even if 0, as it's the actual measurement)
        // Only default if vis_km is null/undefined
        visibilityKm = closestForecast.vis_km > 0 ? closestForecast.vis_km : 10; // Default to 10km if API reports 0
      } else if (closestForecast.vis_miles != null && closestForecast.vis_miles > 0) {
        // Fallback to vis_miles only if vis_km is not available
        visibilityKm = closestForecast.vis_miles / 0.621371;
      } else {
        // Default to 10km if visibility data is completely missing
        visibilityKm = 10;
      }
      const visibility = visibilityKm * 0.621371; // Convert km to statute miles
      
      const windSpeedKph = closestForecast.wind_kph || 0;
      const windSpeed = windSpeedKph * 0.539957; // Convert km/h to knots
      const windDirection = closestForecast.wind_degree || 0;
      
      const conditionText = closestForecast.condition?.text || 'Clear';
      const conditions = this.mapConditionText(conditionText);

      const weatherData: OpenWeatherData = {
        lat,
        lon,
        temperature,
        dewpoint,
        cloudCover,
        visibility,
        windSpeed,
        windDirection,
        conditions,
        timestamp: new Date(closestForecast.time_epoch * 1000),
      };

      // Cache the result
      await CacheService.set(lat, lon, hour, weatherData, { ttl: 5400 });

      return weatherData;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 401 || error.response?.status === 403) {
          throw new Error('Invalid WeatherAPI.com API key.');
        }
        if (error.response?.status === 429) {
          throw new Error('WeatherAPI.com API rate limit exceeded.');
        }
        throw new Error(`Failed to fetch forecast: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Map WeatherAPI.com condition text to our conditions format
   */
  private mapConditionText(conditionText: string): string {
    const text = conditionText.toLowerCase();
    
    if (text.includes('thunder') || text.includes('storm')) {
      return 'Thunderstorm';
    }
    if (text.includes('rain') || text.includes('drizzle')) {
      return 'Rain';
    }
    if (text.includes('snow')) {
      return 'Snow';
    }
    if (text.includes('fog') || text.includes('mist')) {
      return 'Fog';
    }
    if (text.includes('cloud')) {
      return 'Clouds';
    }
    if (text.includes('clear') || text.includes('sunny')) {
      return 'Clear';
    }
    
    return 'Clear'; // Default
  }
}

// Export singleton instance
export const weatherAPIService = new WeatherAPIService();

