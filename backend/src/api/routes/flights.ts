import { Router, Request, Response } from 'express';
import prisma from '../../config/database';
import { authenticate, requireRole } from '../middleware/auth';
import { WeatherEvaluationService } from '../../services/weather/evaluation.service';

const router = Router();

/**
 * GET /api/flights
 * List flights with optional filters
 * 
 * Query params:
 * - studentId: Filter by student ID
 * - instructorId: Filter by instructor ID
 * - status: Filter by status (SCHEDULED, CONFIRMED, CANCELLED, etc.)
 * - startDate: Filter flights after this date
 * - endDate: Filter flights before this date
 * - limit: Limit results (default: 50)
 * - offset: Offset for pagination (default: 0)
 */
router.get('/', authenticate, async (req: Request, res: Response) => {
  const startTime = Date.now();
  const requestReceived = Date.now();
  console.log(`[Performance] Request received at ${requestReceived}, processing started`);
  try {
    const {
      studentId,
      instructorId,
      status,
      startDate,
      endDate,
      limit = '50',
      offset = '0',
    } = req.query;

    // Build where clause
    const where: any = {};

    if (studentId) {
      where.studentId = studentId as string;
    }

    if (instructorId) {
      where.instructorId = instructorId as string;
    }

    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      where.scheduledDate = {};
      if (startDate) {
        where.scheduledDate.gte = new Date(startDate as string);
      }
      if (endDate) {
        where.scheduledDate.lte = new Date(endDate as string);
      }
    }

    // Role-based filtering
    if (req.user?.role === 'student') {
      // Students can only see their own flights
      // Get studentId from User record (not userId)
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { studentId: true },
      });

      if (user && user.studentId) {
        where.studentId = user.studentId;
      } else {
        // If student account not linked, return empty results
        where.studentId = 'no-student-id';
      }
    } else if (req.user?.role === 'instructor') {
      // Instructors can see their assigned flights
      // Get instructorId from User record (not userId)
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { instructorId: true },
      });

      if (user && user.instructorId) {
        where.instructorId = user.instructorId;
      } else {
        // If instructor account not linked, return empty results
        where.instructorId = 'no-instructor-id';
      }
    }
    // Admins can see all flights

    // Optimize: Fetch flights and count in parallel, exclude unnecessary data
    const queryStart = Date.now();
    const [flights, total] = await Promise.all([
      prisma.flight.findMany({
        where,
        select: {
          id: true,
          studentId: true,
          instructorId: true,
          scheduledDate: true,
          departureLocation: true,
          departureLat: true,
          departureLon: true,
          arrivalLocation: true,
          arrivalLat: true,
          arrivalLon: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          student: {
            select: {
              id: true,
              name: true,
              email: true,
              trainingLevel: true,
            },
          },
          instructor: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          scheduledDate: 'asc',
        },
        take: parseInt(limit as string, 10),
        skip: parseInt(offset as string, 10),
      }),
      prisma.flight.count({ where }),
    ]);

    const queryTime = Date.now() - queryStart;
    console.log(`[Performance] Flight query took: ${queryTime}ms`);
    
    // Fetch latest weather snapshots for all flights in a single optimized query
    const snapshotStart = Date.now();
    const flightIds = flights.map(f => f.id);
    let snapshotMap = new Map<string, { riskLevel: string; riskScore: number }>();
    
    if (flightIds.length > 0) {
      // Fetch all snapshots for these flights, ordered by createdAt desc
      const allSnapshots = await prisma.weatherSnapshot.findMany({
        where: {
          flightId: { in: flightIds },
        },
        select: {
          flightId: true,
          riskLevel: true,
          riskScore: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      // Group by flightId and take the first (latest) snapshot for each flight
      for (const snapshot of allSnapshots) {
        if (!snapshotMap.has(snapshot.flightId)) {
          snapshotMap.set(snapshot.flightId, {
            riskLevel: snapshot.riskLevel,
            riskScore: snapshot.riskScore,
          });
        }
      }
    }
    const snapshotTime = Date.now() - snapshotStart;
    console.log(`[Performance] Snapshot query took: ${snapshotTime}ms`);

    // Map flights to include currentRiskLevel and currentRiskScore
    const mapStart = Date.now();
    const flightsWithRisk = flights.map((flight) => {
      const snapshot = snapshotMap.get(flight.id);
      return {
        ...flight,
        currentRiskLevel: snapshot?.riskLevel || null,
        currentRiskScore: snapshot?.riskScore ?? null,
      };
    });
    const mapTime = Date.now() - mapStart;
    const totalTime = Date.now() - startTime;
    console.log(`[Performance] Mapping took: ${mapTime}ms`);
    console.log(`[Performance] Total request time: ${totalTime}ms`);
    console.log(`[Performance] Sending response with ${flightsWithRisk.length} flights`);

    // Send response immediately without buffering
    const responseStart = Date.now();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Response-Time', `${totalTime}ms`);
    
    const responseData = {
      flights: flightsWithRisk,
      pagination: {
        total,
        limit: parseInt(limit as string, 10),
        offset: parseInt(offset as string, 10),
        hasMore: total > parseInt(offset as string, 10) + parseInt(limit as string, 10),
      },
    };
    
    console.log(`[Performance] About to send response at ${Date.now()}`);
    res.json(responseData);
    const responseSent = Date.now();
    console.log(`[Performance] Response sent, took ${responseSent - responseStart}ms to serialize`);
    
    // Log when response finishes
    res.on('finish', () => {
      console.log(`[Performance] Response finished at ${Date.now()}, total time: ${Date.now() - startTime}ms`);
    });
  } catch (error) {
    console.error('Error fetching flights:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch flights',
    });
  }
});

/**
 * GET /api/flights/:id
 * Get flight details by ID
 */
router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const flight = await prisma.flight.findUnique({
      where: { id },
      include: {
        student: true,
        instructor: true,
        routeSegments: {
          orderBy: {
            sequence: 'asc',
          },
        },
        weatherSnapshots: {
          orderBy: {
            createdAt: 'desc',
          },
          take: 1, // Latest snapshot
        },
        reschedules: {
          where: {
            status: {
              in: ['pending', 'confirmed'],
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 1, // Latest reschedule
        },
      },
    });

    if (!flight) {
      res.status(404).json({
        error: 'Not Found',
        message: `Flight ${id} not found`,
      });
      return;
    }

    // Role-based access control
    if (req.user?.role === 'student') {
      // Get studentId from User record
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { studentId: true },
      });

      if (!user || !user.studentId || flight.studentId !== user.studentId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only view your own flights',
        });
        return;
      }
    }

    if (req.user?.role === 'instructor') {
      // Get instructorId from User record
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { instructorId: true },
      });

      if (!user || !user.instructorId || flight.instructorId !== user.instructorId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only view flights assigned to you',
        });
        return;
      }
    }

    res.json(flight);
  } catch (error) {
    console.error('Error fetching flight:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch flight',
    });
  }
});

/**
 * POST /api/flights
 * Create a new flight
 * 
 * Body:
 * - studentId: Student ID
 * - instructorId: Instructor ID
 * - scheduledDate: ISO date string
 * - departureLocation: Airport code
 * - departureLat: Latitude
 * - departureLon: Longitude
 * - arrivalLocation: Airport code
 * - arrivalLat: Latitude
 * - arrivalLon: Longitude
 */
router.post('/', authenticate, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    const {
      studentId: providedStudentId,
      instructorId,
      scheduledDate,
      departureLocation,
      departureLat,
      departureLon,
      arrivalLocation,
      arrivalLat,
      arrivalLon,
    } = req.body;

    // Determine studentId based on user role
    let finalStudentId: string;
    
    if (req.user.role === 'student') {
      // Students can only book for themselves
      // Get studentId from User record
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { studentId: true },
      });

      if (!user || !user.studentId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'Student account not properly linked. Please contact support.',
        });
        return;
      }

      finalStudentId = user.studentId;
      
      // Students cannot specify a different studentId
      if (providedStudentId && providedStudentId !== finalStudentId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'Students can only book flights for themselves',
        });
        return;
      }
    } else if (req.user.role === 'admin' || req.user.role === 'instructor') {
      // Admins and instructors can specify studentId
      if (!providedStudentId) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'studentId is required',
        });
        return;
      }
      finalStudentId = providedStudentId;
    } else {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Insufficient permissions to create flights',
      });
      return;
    }

    // Validate required fields
    if (!instructorId || !scheduledDate || !departureLocation || !arrivalLocation) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Missing required fields: instructorId, scheduledDate, departureLocation, arrivalLocation',
      });
      return;
    }

    // Validate coordinates
    if (!departureLat || !departureLon || !arrivalLat || !arrivalLon) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Missing required coordinates: departureLat, departureLon, arrivalLat, arrivalLon',
      });
      return;
    }

    // Verify student and instructor exist
    const [student, instructor] = await Promise.all([
      prisma.student.findUnique({ where: { id: finalStudentId } }),
      prisma.instructor.findUnique({ where: { id: instructorId } }),
    ]);

    if (!student) {
      res.status(404).json({
        error: 'Not Found',
        message: `Student ${finalStudentId} not found`,
      });
      return;
    }

    if (!instructor) {
      res.status(404).json({
        error: 'Not Found',
        message: `Instructor ${instructorId} not found`,
      });
      return;
    }

    // Create flight
    const flight = await prisma.flight.create({
      data: {
        studentId: finalStudentId,
        instructorId,
        scheduledDate: new Date(scheduledDate),
        departureLocation,
        departureLat: parseFloat(departureLat),
        departureLon: parseFloat(departureLon),
        arrivalLocation,
        arrivalLat: parseFloat(arrivalLat),
        arrivalLon: parseFloat(arrivalLon),
        status: 'SCHEDULED',
      },
      include: {
        student: true,
        instructor: true,
      },
    });

    // Automatically evaluate weather for the new flight (non-blocking)
    // Only evaluate if flight is within 7-day window
    const hoursUntilFlight = (flight.scheduledDate.getTime() - Date.now()) / (1000 * 60 * 60);
    const daysUntilFlight = hoursUntilFlight / 24;

    if (daysUntilFlight <= 7 && hoursUntilFlight > 0) {
      // Create basic route segments for weather evaluation
      // If no route segments exist, create a simple direct route
      const existingSegments = await prisma.routeSegment.findMany({
        where: { flightId: flight.id },
      });

      if (existingSegments.length === 0) {
        // Create a simple direct route with departure and arrival points
        await prisma.routeSegment.createMany({
          data: [
            {
              flightId: flight.id,
              sequence: 0,
              latitude: flight.departureLat,
              longitude: flight.departureLon,
            },
            {
              flightId: flight.id,
              sequence: 1,
              latitude: flight.arrivalLat,
              longitude: flight.arrivalLon,
            },
          ],
        });
      }

      // Evaluate weather asynchronously (don't block flight creation)
      WeatherEvaluationService.evaluateFlight(flight.id, true)
        .then((evaluation) => {
          console.log(`✅ Weather evaluated for flight ${flight.id}: Risk ${evaluation.overallTier} (${evaluation.overallScore}/100)`);
        })
        .catch((error) => {
          // Log error but don't fail flight creation
          console.error(`⚠️ Weather evaluation failed for flight ${flight.id}:`, error.message);
        });
    } else {
      console.log(`ℹ️ Skipping weather evaluation for flight ${flight.id}: ${daysUntilFlight > 7 ? `Flight is ${Math.round(daysUntilFlight)} days away (outside 7-day window)` : 'Flight is in the past'}`);
    }

    res.status(201).json(flight);
  } catch (error) {
    console.error('Error creating flight:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to create flight',
    });
  }
});

/**
 * PUT /api/flights/:id
 * Update a flight
 */
router.put('/:id', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const {
      scheduledDate,
      departureLocation,
      departureLat,
      departureLon,
      arrivalLocation,
      arrivalLat,
      arrivalLon,
      status,
    } = req.body;

    // Check if flight exists
    const existingFlight = await prisma.flight.findUnique({
      where: { id },
    });

    if (!existingFlight) {
      res.status(404).json({
        error: 'Not Found',
        message: `Flight ${id} not found`,
      });
      return;
    }

    // Role-based access control
    if (req.user?.role === 'instructor') {
      // Get instructorId from User record
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { instructorId: true },
      });

      if (!user || !user.instructorId || existingFlight.instructorId !== user.instructorId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only update flights assigned to you',
        });
        return;
      }
    }

    // Build update data
    const updateData: any = {};

    if (scheduledDate !== undefined) {
      updateData.scheduledDate = new Date(scheduledDate);
    }

    if (departureLocation !== undefined) {
      updateData.departureLocation = departureLocation;
    }

    if (departureLat !== undefined) {
      updateData.departureLat = parseFloat(departureLat);
    }

    if (departureLon !== undefined) {
      updateData.departureLon = parseFloat(departureLon);
    }

    if (arrivalLocation !== undefined) {
      updateData.arrivalLocation = arrivalLocation;
    }

    if (arrivalLat !== undefined) {
      updateData.arrivalLat = parseFloat(arrivalLat);
    }

    if (arrivalLon !== undefined) {
      updateData.arrivalLon = parseFloat(arrivalLon);
    }

    if (status !== undefined) {
      updateData.status = status;
    }

    const updatedFlight = await prisma.flight.update({
      where: { id },
      data: updateData,
      include: {
        student: true,
        instructor: true,
      },
    });

    res.json(updatedFlight);
  } catch (error) {
    console.error('Error updating flight:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to update flight',
    });
  }
});

/**
 * DELETE /api/flights/:id
 * Cancel a flight
 * Students can cancel their own flights, instructors can cancel flights assigned to them, admins can cancel any flight
 */
router.delete('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const flight = await prisma.flight.findUnique({
      where: { id },
    });

    if (!flight) {
      res.status(404).json({
        error: 'Not Found',
        message: `Flight ${id} not found`,
      });
      return;
    }

    // Role-based access control
    if (req.user?.role === 'student') {
      // Students can cancel their own flights
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { studentId: true },
      });

      if (!user || !user.studentId || flight.studentId !== user.studentId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only cancel your own flights',
        });
        return;
      }
    } else if (req.user?.role === 'instructor') {
      // Instructors can cancel flights assigned to them
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { instructorId: true },
      });

      if (!user || !user.instructorId || flight.instructorId !== user.instructorId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only cancel flights assigned to you',
        });
        return;
      }
    } else if (req.user?.role !== 'admin') {
      // Only students, instructors, and admins can cancel flights
      res.status(403).json({
        error: 'Forbidden',
        message: 'Insufficient permissions to cancel flights',
      });
      return;
    }

    // Update status to CANCELLED instead of deleting
    const cancelledFlight = await prisma.flight.update({
      where: { id },
      data: {
        status: 'CANCELLED',
      },
      include: {
        student: true,
        instructor: true,
      },
    });

    res.json({
      message: 'Flight cancelled successfully',
      flight: cancelledFlight,
    });
  } catch (error) {
    console.error('Error cancelling flight:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to cancel flight',
    });
  }
});

export default router;

