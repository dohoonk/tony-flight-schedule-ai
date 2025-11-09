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
      where.studentId = req.user.userId;
    } else if (req.user?.role === 'instructor') {
      // Instructors can see their assigned flights
      where.instructorId = req.user.userId;
    }
    // Admins can see all flights

    const flights = await prisma.flight.findMany({
      where,
      include: {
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
        routeSegments: {
          select: {
            id: true,
            sequence: true,
            latitude: true,
            longitude: true,
          },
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
      },
      orderBy: {
        scheduledDate: 'asc',
      },
      take: parseInt(limit as string, 10),
      skip: parseInt(offset as string, 10),
    });

    // Map flights to include currentRiskLevel and currentRiskScore from latest weather snapshot
    const flightsWithRisk = flights.map((flight) => {
      const latestSnapshot = flight.weatherSnapshots?.[0];
      return {
        ...flight,
        currentRiskLevel: latestSnapshot?.riskLevel || null,
        currentRiskScore: latestSnapshot?.riskScore ?? null,
        weatherSnapshots: undefined, // Remove from response to keep it clean
      };
    });

    const total = await prisma.flight.count({ where });

    res.json({
      flights: flightsWithRisk,
      pagination: {
        total,
        limit: parseInt(limit as string, 10),
        offset: parseInt(offset as string, 10),
        hasMore: total > parseInt(offset as string, 10) + parseInt(limit as string, 10),
      },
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
    if (req.user?.role === 'student' && flight.studentId !== req.user.userId) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only view your own flights',
      });
      return;
    }

    if (req.user?.role === 'instructor' && flight.instructorId !== req.user.userId) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only view flights assigned to you',
      });
      return;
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
router.post('/', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
  try {
    const {
      studentId,
      instructorId,
      scheduledDate,
      departureLocation,
      departureLat,
      departureLon,
      arrivalLocation,
      arrivalLat,
      arrivalLon,
    } = req.body;

    // Validate required fields
    if (!studentId || !instructorId || !scheduledDate || !departureLocation || !arrivalLocation) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Missing required fields: studentId, instructorId, scheduledDate, departureLocation, arrivalLocation',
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
      prisma.student.findUnique({ where: { id: studentId } }),
      prisma.instructor.findUnique({ where: { id: instructorId } }),
    ]);

    if (!student) {
      res.status(404).json({
        error: 'Not Found',
        message: `Student ${studentId} not found`,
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
        studentId,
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
    if (req.user?.role === 'instructor' && existingFlight.instructorId !== req.user.userId) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only update flights assigned to you',
      });
      return;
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
 */
router.delete('/:id', authenticate, requireRole('admin', 'instructor'), async (req: Request, res: Response) => {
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
    if (req.user?.role === 'instructor' && flight.instructorId !== req.user.userId) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'You can only cancel flights assigned to you',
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

