import axios from 'axios';
import { config } from '../../config/env';
import { MetarData, TafData, TafForecast } from './types';

/**
 * AVWX API service for METAR/TAF data
 * Free tier: https://avwx.rest/
 */
class MetarService {
  private readonly baseUrl = 'https://avwx.rest/api';
  private readonly apiKey: string;

  constructor() {
    this.apiKey = config.avwxApiKey;
    if (!this.apiKey) {
      console.warn('AVWX_API_KEY not configured. METAR service will use free tier (limited requests).');
    }
  }

  /**
   * Get headers for API requests
   */
  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    if (this.apiKey) {
      headers['Authorization'] = `BEARER ${this.apiKey}`;
    }
    
    return headers;
  }

  /**
   * Parse ceiling from METAR cloud layers
   * Returns lowest broken (BKN) or overcast (OVC) layer in feet AGL
   */
  private parseCeiling(clouds: any[]): number | undefined {
    if (!clouds || clouds.length === 0) {
      return undefined;
    }

    // Find lowest BKN or OVC layer
    for (const cloud of clouds) {
      if (cloud.type === 'BKN' || cloud.type === 'OVC') {
        // Convert altitude from meters to feet (1 meter = 3.28084 feet)
        return Math.round(cloud.altitude * 3.28084);
      }
    }

    return undefined;
  }

  /**
   * Parse visibility from METAR
   * Returns visibility in statute miles
   */
  private parseVisibility(visibility: any): number | undefined {
    if (!visibility) {
      return undefined;
    }

    // AVWX returns visibility in meters
    // Convert to statute miles (1 meter = 0.000621371 miles)
    if (typeof visibility.value === 'number') {
      return visibility.value * 0.000621371;
    }

    return undefined;
  }

  /**
   * Check for thunderstorms in weather conditions
   */
  private hasThunderstorms(weather: any[]): boolean {
    if (!weather || weather.length === 0) {
      return false;
    }

    const thunderstormCodes = ['TS', 'TSRA', 'TSSN', 'TSGR', 'TSGS'];
    return weather.some((w) => 
      thunderstormCodes.some((code) => w.code?.includes(code))
    );
  }

  /**
   * Check for icing conditions
   */
  private hasIcing(weather: any[]): boolean {
    if (!weather || weather.length === 0) {
      return false;
    }

    const icingCodes = ['FZRA', 'FZDZ', 'FZFG', 'PL', 'FZPL'];
    return weather.some((w) => 
      icingCodes.some((code) => w.code?.includes(code))
    );
  }

  /**
   * Fetch METAR data for an airport
   * @param icao - ICAO airport code (e.g., 'KJFK', 'CYYZ')
   */
  async fetchMetar(icao: string): Promise<MetarData> {
    try {
      const url = `${this.baseUrl}/metar/${icao.toUpperCase()}`;
      const response = await axios.get(url, {
        headers: this.getHeaders(),
        timeout: 10000, // 10 second timeout
      });

      const data = response.data;

      // Parse METAR data
      const metar: MetarData = {
        icao: icao.toUpperCase(),
        raw: data.raw || '',
        ceiling: this.parseCeiling(data.clouds),
        visibility: this.parseVisibility(data.visibility),
        windSpeed: data.wind_speed?.value ? Math.round(data.wind_speed.value * 1.94384) : undefined, // Convert m/s to knots
        windDirection: data.wind_direction?.value,
        windGusts: data.wind_gust?.value ? Math.round(data.wind_gust.value * 1.94384) : undefined,
        temperature: data.temperature?.value,
        dewpoint: data.dewpoint?.value,
        hasThunderstorms: this.hasThunderstorms(data.wx_codes || []),
        hasIcing: this.hasIcing(data.wx_codes || []),
        timestamp: data.time?.dt ? new Date(data.time.dt) : new Date(),
      };

      return metar;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 404) {
          throw new Error(`Airport ${icao} not found or no METAR data available`);
        }
        if (error.response?.status === 429) {
          throw new Error('AVWX API rate limit exceeded. Please try again later.');
        }
        throw new Error(`Failed to fetch METAR for ${icao}: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Fetch TAF (Terminal Aerodrome Forecast) data for an airport
   * @param icao - ICAO airport code
   */
  async fetchTaf(icao: string): Promise<TafData> {
    try {
      const url = `${this.baseUrl}/taf/${icao.toUpperCase()}`;
      const response = await axios.get(url, {
        headers: this.getHeaders(),
        timeout: 10000,
      });

      const data = response.data;

      // Parse TAF forecasts
      const forecasts: TafForecast[] = [];
      
      if (data.forecast && Array.isArray(data.forecast)) {
        for (const forecast of data.forecast) {
          forecasts.push({
            startTime: forecast.start_time?.dt ? new Date(forecast.start_time.dt) : new Date(),
            endTime: forecast.end_time?.dt ? new Date(forecast.end_time.dt) : new Date(),
            ceiling: this.parseCeiling(forecast.clouds),
            visibility: this.parseVisibility(forecast.visibility),
            windSpeed: forecast.wind_speed?.value ? Math.round(forecast.wind_speed.value * 1.94384) : undefined,
            windDirection: forecast.wind_direction?.value,
            windGusts: forecast.wind_gust?.value ? Math.round(forecast.wind_gust.value * 1.94384) : undefined,
            hasThunderstorms: this.hasThunderstorms(forecast.wx_codes || []),
            hasIcing: this.hasIcing(forecast.wx_codes || []),
            probability: forecast.probability?.value,
          });
        }
      }

      const taf: TafData = {
        icao: icao.toUpperCase(),
        raw: data.raw || '',
        forecasts,
        timestamp: data.time?.dt ? new Date(data.time.dt) : new Date(),
      };

      return taf;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.response?.status === 404) {
          throw new Error(`Airport ${icao} not found or no TAF data available`);
        }
        if (error.response?.status === 429) {
          throw new Error('AVWX API rate limit exceeded. Please try again later.');
        }
        throw new Error(`Failed to fetch TAF for ${icao}: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Fetch both METAR and TAF for an airport
   */
  async fetchAirportWeather(icao: string): Promise<{ metar: MetarData; taf: TafData }> {
    const [metar, taf] = await Promise.all([
      this.fetchMetar(icao),
      this.fetchTaf(icao),
    ]);

    return { metar, taf };
  }
}

// Export singleton instance
export const metarService = new MetarService();

