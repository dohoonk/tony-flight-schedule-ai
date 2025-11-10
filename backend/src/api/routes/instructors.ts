import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import prisma from '../../config/database';

const router = Router();

// Default working hours: 7:00 AM to 5:00 PM
const DEFAULT_START_HOUR = 7;
const DEFAULT_END_HOUR = 17;
const DEFAULT_FLIGHT_DURATION_HOURS = 2; // Default flight duration in hours
const TIME_SLOT_INTERVAL_HOURS = 2; // 2-hour time slots

/**
 * GET /api/instructors
 * Get list of available instructors
 * 
 * Query params:
 * - available: Filter by availability (optional)
 */
router.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const instructors = await prisma.instructor.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        availability: {
          select: {
            id: true,
            startTime: true,
            endTime: true,
            dayOfWeek: true,
            isRecurring: true,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    });

    res.json({
      success: true,
      data: instructors,
    });
  } catch (error) {
    console.error('Error fetching instructors:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch instructors',
    });
  }
});

/**
 * GET /api/instructors/:id/availability
 * Get available time slots for an instructor
 * 
 * Query params:
 * - startDate: ISO date string (required)
 * - endDate: ISO date string (required)
 * - durationHours: Flight duration in hours (default: 2)
 */
router.get('/:id/availability', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { startDate, endDate, durationHours } = req.query;

    if (!startDate || !endDate) {
      res.status(400).json({
        error: 'Bad Request',
        message: 'startDate and endDate are required',
      });
      return;
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    const duration = durationHours ? parseFloat(durationHours as string) : DEFAULT_FLIGHT_DURATION_HOURS;

    // Verify instructor exists
    const instructor = await prisma.instructor.findUnique({
      where: { id },
      include: {
        availability: true,
      },
    });

    if (!instructor) {
      res.status(404).json({
        error: 'Not Found',
        message: `Instructor ${id} not found`,
      });
      return;
    }

    // Get existing flights for the instructor in this period
    const existingFlights = await prisma.flight.findMany({
      where: {
        instructorId: id,
        scheduledDate: {
          gte: start,
          lte: end,
        },
        status: {
          in: ['SCHEDULED', 'CONFIRMED'],
        },
      },
      select: {
        scheduledDate: true,
      },
    });

    // Generate available time slots
    const availableSlots: Array<{
      date: string; // ISO date string (YYYY-MM-DD)
      time: string; // Time string (HH:mm)
      datetime: string; // Full ISO datetime string
    }> = [];

    // Get availability windows (recurring or specific dates)
    const availabilityWindows = instructor.availability.filter((window) => {
      if (window.isRecurring) {
        return true; // Include all recurring windows
      }
      // For non-recurring, check if it falls within the date range
      const windowStart = new Date(window.startTime);
      return windowStart >= start && windowStart <= end;
    });

    // If no availability windows, use default working hours
    const useDefaultHours = availabilityWindows.length === 0;

    // Iterate through each day in the range
    const currentDate = new Date(start);
    while (currentDate <= end) {
      const dayOfWeek = currentDate.getDay(); // 0 = Sunday, 6 = Saturday
      const dateStr = currentDate.toISOString().split('T')[0];

      // Determine working hours for this day
      let dayStartHour = DEFAULT_START_HOUR;
      let dayEndHour = DEFAULT_END_HOUR;

      if (!useDefaultHours) {
        // Find matching availability window for this day
        const dayWindow = availabilityWindows.find((window) => {
          if (window.isRecurring && window.dayOfWeek !== null) {
            return window.dayOfWeek === dayOfWeek;
          }
          if (!window.isRecurring) {
            const windowDate = new Date(window.startTime);
            return windowDate.toISOString().split('T')[0] === dateStr;
          }
          return false;
        });

        if (dayWindow) {
          const windowStart = new Date(dayWindow.startTime);
          const windowEnd = new Date(dayWindow.endTime);
          dayStartHour = windowStart.getHours();
          dayEndHour = windowEnd.getHours();
        } else {
          // No availability window for this day, skip
          currentDate.setDate(currentDate.getDate() + 1);
          continue;
        }
      }

      // Generate time slots for this day
      const slotStart = new Date(currentDate);
      slotStart.setHours(dayStartHour, 0, 0, 0);

      const slotEnd = new Date(currentDate);
      slotEnd.setHours(dayEndHour, 0, 0, 0);

      let currentSlot = new Date(slotStart);
      while (currentSlot < slotEnd) {
        const slotEndTime = new Date(currentSlot);
        slotEndTime.setHours(slotEndTime.getHours() + duration);

        // Check if this slot conflicts with existing flights
        const hasConflict = existingFlights.some((flight) => {
          const flightStart = new Date(flight.scheduledDate);
          const flightEnd = new Date(flightStart);
          flightEnd.setHours(flightEnd.getHours() + duration); // Assume same duration

          // Check for overlap
          return (
            (currentSlot >= flightStart && currentSlot < flightEnd) ||
            (slotEndTime > flightStart && slotEndTime <= flightEnd) ||
            (currentSlot <= flightStart && slotEndTime >= flightEnd)
          );
        });

        if (!hasConflict) {
          const timeStr = currentSlot.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          });

          availableSlots.push({
            date: dateStr,
            time: timeStr,
            datetime: currentSlot.toISOString(),
          });
        }

        // Move to next slot (2-hour increments)
        currentSlot.setHours(currentSlot.getHours() + TIME_SLOT_INTERVAL_HOURS);
      }

      // Move to next day
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Group slots by date
    const slotsByDate: Record<string, string[]> = {};
    availableSlots.forEach((slot) => {
      if (!slotsByDate[slot.date]) {
        slotsByDate[slot.date] = [];
      }
      slotsByDate[slot.date].push(slot.time);
    });

    res.json({
      success: true,
      instructor: {
        id: instructor.id,
        name: instructor.name,
        email: instructor.email,
      },
      dateRange: {
        start: start.toISOString(),
        end: end.toISOString(),
      },
      slots: availableSlots,
      slotsByDate,
    });
  } catch (error) {
    console.error('Error fetching instructor availability:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to fetch instructor availability',
    });
  }
});

export default router;

