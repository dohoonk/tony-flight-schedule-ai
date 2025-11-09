import prisma from '../../config/database';

/**
 * Route Generator Service
 * 
 * Generates waypoints along flight corridors for weather evaluation.
 * Creates 5-15 waypoints between departure and arrival locations.
 */
export class RouteGenerator {
  /**
   * Calculate great circle distance between two points (in kilometers)
   * Using Haversine formula
   */
  private static calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) *
        Math.cos(this.toRadians(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Convert degrees to radians
   */
  private static toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  /**
   * Generate waypoints along a great circle route
   * 
   * @param departureLat - Departure latitude
   * @param departureLon - Departure longitude
   * @param arrivalLat - Arrival latitude
   * @param arrivalLon - Arrival longitude
   * @param numWaypoints - Number of waypoints to generate (default: calculated based on distance)
   * @returns Array of waypoint coordinates
   */
  static generateWaypoints(
    departureLat: number,
    departureLon: number,
    arrivalLat: number,
    arrivalLon: number,
    numWaypoints?: number
  ): Array<{ lat: number; lon: number }> {
    // Calculate distance
    const distance = this.calculateDistance(
      departureLat,
      departureLon,
      arrivalLat,
      arrivalLon
    );

    // Determine number of waypoints based on distance
    // Target: 1 waypoint per ~200-300 km, minimum 5, maximum 15
    if (!numWaypoints) {
      numWaypoints = Math.max(5, Math.min(15, Math.ceil(distance / 250)));
    }

    // Clamp to valid range
    numWaypoints = Math.max(5, Math.min(15, numWaypoints));

    const waypoints: Array<{ lat: number; lon: number }> = [];

    // Always include departure point
    waypoints.push({ lat: departureLat, lon: departureLon });

    // Generate intermediate waypoints using spherical linear interpolation
    for (let i = 1; i < numWaypoints - 1; i++) {
      const t = i / numWaypoints; // Interpolation parameter (0 to 1)

      // Spherical linear interpolation (slerp) for great circle route
      const waypoint = this.slerp(
        departureLat,
        departureLon,
        arrivalLat,
        arrivalLon,
        t
      );

      waypoints.push(waypoint);
    }

    // Always include arrival point
    waypoints.push({ lat: arrivalLat, lon: arrivalLon });

    return waypoints;
  }

  /**
   * Spherical linear interpolation (slerp) for great circle routes
   * 
   * @param lat1 - Start latitude
   * @param lon1 - Start longitude
   * @param lat2 - End latitude
   * @param lon2 - End longitude
   * @param t - Interpolation parameter (0 = start, 1 = end)
   * @returns Interpolated point
   */
  private static slerp(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
    t: number
  ): { lat: number; lon: number } {
    // Convert to radians
    const lat1Rad = this.toRadians(lat1);
    const lon1Rad = this.toRadians(lon1);
    const lat2Rad = this.toRadians(lat2);
    const lon2Rad = this.toRadians(lon2);

    // Calculate angular distance
    const dLon = lon2Rad - lon1Rad;
    const a =
      Math.sin((1 - t) * Math.acos(
        Math.sin(lat1Rad) * Math.sin(lat2Rad) +
        Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon)
      ));
    const b =
      Math.sin(t * Math.acos(
        Math.sin(lat1Rad) * Math.sin(lat2Rad) +
        Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon)
      ));
    const c =
      Math.sin(Math.acos(
        Math.sin(lat1Rad) * Math.sin(lat2Rad) +
        Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon)
      ));

    // Interpolate
    const lat = Math.asin(
      (Math.sin((1 - t) * Math.acos(
        Math.sin(lat1Rad) * Math.sin(lat2Rad) +
        Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon)
      )) * Math.sin(lat1Rad) +
        Math.sin(t * Math.acos(
          Math.sin(lat1Rad) * Math.sin(lat2Rad) +
          Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon)
        )) * Math.sin(lat2Rad)) / c
    );

    const lon = lon1Rad + Math.atan2(
      Math.sin(dLon) * Math.cos(lat2Rad) * Math.sin(t * Math.acos(
        Math.sin(lat1Rad) * Math.sin(lat2Rad) +
        Math.cos(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon)
      )),
      Math.cos(lat1Rad) * Math.cos(lat2Rad) -
        Math.sin(lat1Rad) * Math.sin(lat2Rad) * Math.cos(dLon)
    );

    // Convert back to degrees
    return {
      lat: lat * (180 / Math.PI),
      lon: lon * (180 / Math.PI),
    };
  }

  /**
   * Generate and store route segments for a flight
   * 
   * @param flightId - Flight ID
   * @param departureLat - Departure latitude
   * @param departureLon - Departure longitude
   * @param arrivalLat - Arrival latitude
   * @param arrivalLon - Arrival longitude
   * @param numWaypoints - Optional number of waypoints (default: auto-calculated)
   * @returns Array of created route segments
   */
  static async generateAndStoreRouteSegments(
    flightId: string,
    departureLat: number,
    departureLon: number,
    arrivalLat: number,
    arrivalLon: number,
    numWaypoints?: number
  ): Promise<Array<{ id: string; sequence: number; latitude: number; longitude: number }>> {
    // Generate waypoints
    const waypoints = this.generateWaypoints(
      departureLat,
      departureLon,
      arrivalLat,
      arrivalLon,
      numWaypoints
    );

    // Delete existing segments for this flight
    await prisma.routeSegment.deleteMany({
      where: { flightId },
    });

    // Create new segments
    const segments = await Promise.all(
      waypoints.map((waypoint, index) =>
        prisma.routeSegment.create({
          data: {
            flightId,
            sequence: index,
            latitude: waypoint.lat,
            longitude: waypoint.lon,
          },
        })
      )
    );

    return segments;
  }

  /**
   * Generate route segments for a flight using flight data
   * 
   * @param flightId - Flight ID
   * @returns Array of created route segments
   */
  static async generateRouteForFlight(flightId: string): Promise<Array<{
    id: string;
    sequence: number;
    latitude: number;
    longitude: number;
  }>> {
    const flight = await prisma.flight.findUnique({
      where: { id: flightId },
    });

    if (!flight) {
      throw new Error(`Flight ${flightId} not found`);
    }

    return this.generateAndStoreRouteSegments(
      flightId,
      flight.departureLat,
      flight.departureLon,
      flight.arrivalLat,
      flight.arrivalLon
    );
  }
}

