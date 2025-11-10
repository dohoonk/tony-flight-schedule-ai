import { Router, Request, Response } from 'express';
import prisma from '../../config/database';
import { authenticate, requireRole } from '../middleware/auth';
import { RescheduleService } from '../../services/rescheduling/reschedule.service';

const router = Router();

/**
 * GET /api/flights/:id/reschedule-options
 * Get AI-generated reschedule options for a flight
 */
router.get('/:id/reschedule-options', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Get flight
    const flight = await prisma.flight.findUnique({
      where: { id },
      include: {
        student: true,
        instructor: true,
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
          message: 'You can only view reschedule options for your own flights',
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
          message: 'You can only view reschedule options for flights assigned to you',
        });
        return;
      }
    }

    // Get existing reschedule options
    const rescheduleOptions = await RescheduleService.getRescheduleOptions(id);

    if (!rescheduleOptions) {
      res.status(404).json({
        error: 'Not Found',
        message: 'No reschedule options available for this flight',
      });
      return;
    }

    res.json({
      rescheduleId: rescheduleOptions.id, // Include the reschedule ID
      flightId: id,
      originalDate: flight.scheduledDate,
      status: rescheduleOptions.status,
      options: rescheduleOptions.options.map((opt, index) => ({
        index,
        date: opt.date,
        reasoning: opt.reasoning,
      })),
      selectedDate: rescheduleOptions.selectedDate,
      confirmedBy: rescheduleOptions.confirmedBy,
      confirmedAt: rescheduleOptions.confirmedAt,
    });
  } catch (error) {
    console.error('Error fetching reschedule options:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch reschedule options',
    });
  }
});

/**
 * POST /api/flights/:id/reschedule/generate
 * Generate new AI reschedule options for a flight
 */
router.post('/:id/reschedule/generate', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { daysAhead = 7 } = req.body;

    // Get flight
    const flight = await prisma.flight.findUnique({
      where: { id },
      include: {
        student: true,
        instructor: true,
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
          message: 'You can only generate reschedule options for your own flights',
        });
        return;
      }
    } else if (req.user?.role === 'instructor') {
      // Get instructorId from User record
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { instructorId: true },
      });

      if (!user || !user.instructorId || flight.instructorId !== user.instructorId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only generate reschedule options for flights assigned to you',
        });
        return;
      }
    }

    // Check if flight has high risk
    if (!flight.currentRiskScore || flight.currentRiskScore < 61) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Reschedule options are only generated for high-risk flights (risk score >= 61)',
      });
      return;
    }

    // Generate reschedule options
    const result = await RescheduleService.generateRescheduleOptions(id, daysAhead);

    res.json({
      message: 'Reschedule options generated successfully',
      rescheduleId: result.id,
      options: result.options.map((opt, index) => ({
        index,
        date: opt.date,
        startTime: opt.startTime,
        reasoning: opt.reasoning,
        priority: opt.priority,
        estimatedRiskScore: opt.estimatedRiskScore,
      })),
    });
  } catch (error) {
    console.error('Error generating reschedule options:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to generate reschedule options',
    });
  }
});

/**
 * POST /api/flights/:id/reschedule/confirm
 * Confirm a reschedule option
 */
router.post('/:id/reschedule/confirm', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { rescheduleId, optionIndex } = req.body;

    if (rescheduleId === undefined || optionIndex === undefined) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'Missing required fields: rescheduleId, optionIndex',
      });
      return;
    }

    if (optionIndex < 0 || optionIndex >= 3) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'optionIndex must be 0, 1, or 2',
      });
      return;
    }

    // Get flight
    const flight = await prisma.flight.findUnique({
      where: { id },
      include: {
        instructor: true,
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
          message: 'You can only confirm reschedules for your own flights',
        });
        return;
      }
    } else if (req.user?.role === 'instructor') {
      // Get instructorId from User record
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { instructorId: true },
      });

      if (!user || !user.instructorId || flight.instructorId !== user.instructorId) {
        res.status(403).json({
          error: 'Forbidden',
          message: 'You can only confirm reschedules for flights assigned to you',
        });
        return;
      }
    }

    // Confirm reschedule
    const updatedFlight = await RescheduleService.confirmReschedule(
      rescheduleId,
      optionIndex,
      req.user?.userId || 'unknown'
    );

    res.json({
      message: 'Reschedule confirmed successfully',
      flight: updatedFlight,
    });
  } catch (error) {
    console.error('Error confirming reschedule:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to confirm reschedule',
    });
  }
});

export default router;

