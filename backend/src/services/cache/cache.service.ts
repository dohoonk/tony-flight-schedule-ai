import { getRedisClient } from '../../config/redis';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds (default: 5400 = 90 minutes)
}

const DEFAULT_TTL = 5400; // 90 minutes in seconds

/**
 * Cache service for weather data
 * Uses coordinate + hour granularity for cache keys
 */
export class CacheService {
  /**
   * Generate cache key for weather data
   * Format: weather:lat:lon:YYYYMMDDHH
   */
  private static generateKey(lat: number, lon: number, hour: number): string {
    const date = new Date();
    date.setHours(hour, 0, 0, 0);
    const dateStr = date.toISOString().slice(0, 13).replace(/[-T:]/g, '');
    return `weather:${lat.toFixed(4)}:${lon.toFixed(4)}:${dateStr}`;
  }

  /**
   * Get cached weather data
   */
  static async get(lat: number, lon: number, hour: number): Promise<any | null> {
    try {
      const client = await getRedisClient();
      const key = this.generateKey(lat, lon, hour);
      const data = await client.get(key);
      
      if (data) {
        return JSON.parse(data);
      }
      
      return null;
    } catch (error) {
      console.error('Cache get error:', error);
      return null; // Fail gracefully - return null if cache fails
    }
  }

  /**
   * Set cached weather data
   */
  static async set(
    lat: number,
    lon: number,
    hour: number,
    data: any,
    options: CacheOptions = {}
  ): Promise<void> {
    try {
      const client = await getRedisClient();
      const key = this.generateKey(lat, lon, hour);
      const ttl = options.ttl || DEFAULT_TTL;
      
      await client.setEx(key, ttl, JSON.stringify(data));
    } catch (error) {
      console.error('Cache set error:', error);
      // Fail gracefully - don't throw if cache fails
    }
  }

  /**
   * Delete cached weather data
   */
  static async delete(lat: number, lon: number, hour: number): Promise<void> {
    try {
      const client = await getRedisClient();
      const key = this.generateKey(lat, lon, hour);
      await client.del(key);
    } catch (error) {
      console.error('Cache delete error:', error);
    }
  }

  /**
   * Clear all weather cache (use with caution)
   */
  static async clearAll(): Promise<void> {
    try {
      const client = await getRedisClient();
      const keys = await client.keys('weather:*');
      if (keys.length > 0) {
        await client.del(keys);
      }
    } catch (error) {
      console.error('Cache clear error:', error);
    }
  }
}

