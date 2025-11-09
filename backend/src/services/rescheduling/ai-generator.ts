import prisma from '../../config/database';
import { openAIService } from '../ai/openai.service';
import { WeatherEvaluationService } from '../weather/evaluation.service';
import { TrainingLevel } from '../weather/safety-minimums';

/**
 * Reschedule Option Generator
 * 
 * Generates AI-powered reschedule options for flights with weather conflicts.
 * Considers instructor availability, training level requirements, and weather conditions.
 */
export class RescheduleOptionGenerator {
  /**
   * Generate reschedule options for a flight
   * 
   * @param flightId - Flight ID to reschedule
   * @param daysAhead - Number of days to look ahead for availability (default: 7)
   * @returns Array of reschedule options with AI reasoning
   */
  static async generateOptions(
    flightId: string,
    daysAhead: number = 7
  ): Promise<Array<{
    date: Date;
    startTime: string;
    reasoning: string;
    priority: number;
    estimatedRiskScore?: number;
  }>> {
    // Step 1: Fetch flight details
    const flight = await prisma.flight.findUnique({
      where: { id: flightId },
      include: {
        student: true,
        instructor: {
          include: {
            availability: true,
          },
        },
      },
    });

    if (!flight) {
      throw new Error(`Flight ${flightId} not found`);
    }

    // Step 2: Query instructor availability
    const availableSlots = await this.getAvailableTimeSlots(
      flight.instructorId,
      new Date(),
      daysAhead
    );

    if (availableSlots.length === 0) {
      throw new Error('No available time slots found for instructor');
    }

    // Step 3: Check weather for each available slot
    const slotsWithWeather = await Promise.all(
      availableSlots.map(async (slot) => {
        // Create a temporary flight date for weather evaluation
        const tempDate = new Date(slot.date);
        const [hours, minutes] = slot.startTime.split(':').map(Number);
        tempDate.setHours(hours, minutes, 0, 0);

        // Evaluate weather for this time slot
        let estimatedRiskScore: number | undefined;
        try {
          // Create a temporary evaluation (we'll need to modify evaluation service to support future dates)
          // For now, we'll estimate based on time of day and typical weather patterns
          estimatedRiskScore = await this.estimateWeatherRisk(
            flight.departureLat,
            flight.departureLon,
            flight.arrivalLat,
            flight.arrivalLon,
            tempDate
          );
        } catch (error) {
          console.warn(`Could not evaluate weather for slot ${slot.date} ${slot.startTime}:`, error);
        }

        return {
          ...slot,
          estimatedRiskScore,
        };
      })
    );

    // Step 4: Use AI to generate optimal options
    const aiOptions = await openAIService.generateRescheduleOptions({
      flightId: flight.id,
      originalDate: flight.scheduledDate,
      studentName: flight.student.name,
      trainingLevel: flight.student.trainingLevel,
      instructorName: flight.instructor.name,
      departureLocation: flight.departureLocation,
      arrivalLocation: flight.arrivalLocation,
      currentRiskScore: flight.currentRiskScore || 0,
      riskLevel: flight.currentRiskLevel || 'UNKNOWN',
      availableTimeSlots: slotsWithWeather.map((slot) => ({
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        instructorAvailable: slot.instructorAvailable,
      })),
    });

    // Step 5: Enrich options with weather risk scores
    const enrichedOptions = aiOptions.options.map((option) => {
      const matchingSlot = slotsWithWeather.find(
        (slot) =>
          slot.date.toISOString().split('T')[0] === option.date.toISOString().split('T')[0] &&
          slot.startTime === option.startTime
      );

      return {
        ...option,
        estimatedRiskScore: matchingSlot?.estimatedRiskScore,
      };
    });

    return enrichedOptions;
  }

  /**
   * Get available time slots for an instructor
   */
  private static async getAvailableTimeSlots(
    instructorId: string,
    startDate: Date,
    daysAhead: number
  ): Promise<Array<{
    date: Date;
    startTime: string;
    endTime: string;
    instructorAvailable: boolean;
  }>> {
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + daysAhead);

    // Get instructor availability windows
    const availabilityWindows = await prisma.availabilityWindow.findMany({
      where: {
        instructorId,
        OR: [
          { isRecurring: true },
          {
            startTime: {
              gte: startDate,
              lte: endDate,
            },
          },
        ],
      },
    });

    // Get existing flights for the instructor in this period
    const existingFlights = await prisma.flight.findMany({
      where: {
        instructorId,
        scheduledDate: {
          gte: startDate,
          lte: endDate,
        },
        status: {
          in: ['SCHEDULED', 'CONFIRMED'] as any,
        },
      },
      select: {
        scheduledDate: true,
      },
    });

    const slots: Array<{
      date: Date;
      startTime: string;
      endTime: string;
      instructorAvailable: boolean;
    }> = [];

    // Generate time slots from availability windows
    for (let dayOffset = 0; dayOffset < daysAhead; dayOffset++) {
      const currentDate = new Date(startDate);
      currentDate.setDate(currentDate.getDate() + dayOffset);
      const dayOfWeek = currentDate.getDay();

      // Find matching availability windows
      const matchingWindows = availabilityWindows.filter((window) => {
        if (window.isRecurring && window.dayOfWeek !== null) {
          return window.dayOfWeek === dayOfWeek;
        } else if (!window.isRecurring) {
          const windowDate = new Date(window.startTime);
          return (
            windowDate.getDate() === currentDate.getDate() &&
            windowDate.getMonth() === currentDate.getMonth() &&
            windowDate.getFullYear() === currentDate.getFullYear()
          );
        }
        return false;
      });

      // Generate slots from matching windows
      for (const window of matchingWindows) {
        const startTime = new Date(window.startTime);
        const endTime = new Date(window.endTime);

        // Generate 2-hour slots
        let slotStart = new Date(currentDate);
        slotStart.setHours(startTime.getHours(), startTime.getMinutes(), 0, 0);

        const slotEnd = new Date(currentDate);
        slotEnd.setHours(endTime.getHours(), endTime.getMinutes(), 0, 0);

        while (slotStart < slotEnd) {
          const slotEndTime = new Date(slotStart);
          slotEndTime.setHours(slotEndTime.getHours() + 2); // 2-hour flight lesson

          if (slotEndTime <= slotEnd) {
            // Check if this slot conflicts with existing flights
            const hasConflict = existingFlights.some((flight) => {
              const flightTime = new Date(flight.scheduledDate);
              const timeDiff = Math.abs(flightTime.getTime() - slotStart.getTime());
              return timeDiff < 2 * 60 * 60 * 1000; // 2 hours
            });

            slots.push({
              date: new Date(slotStart),
              startTime: `${slotStart.getHours().toString().padStart(2, '0')}:${slotStart.getMinutes().toString().padStart(2, '0')}`,
              endTime: `${slotEndTime.getHours().toString().padStart(2, '0')}:${slotEndTime.getMinutes().toString().padStart(2, '0')}`,
              instructorAvailable: !hasConflict,
            });
          }

          slotStart.setHours(slotStart.getHours() + 2);
        }
      }
    }

    return slots;
  }

  /**
   * Estimate weather risk for a future time slot
   * 
   * Note: This is a simplified estimation. In production, you would
   * evaluate weather for the specific future date/time.
   */
  private static async estimateWeatherRisk(
    departureLat: number,
    departureLon: number,
    arrivalLat: number,
    arrivalLon: number,
    targetDate: Date
  ): Promise<number> {
    // For now, return a conservative estimate
    // In production, this would call WeatherEvaluationService
    // with the future date/time
    const now = new Date();
    const hoursUntilTarget = (targetDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    // If within 24 hours, we can evaluate
    if (hoursUntilTarget > 0 && hoursUntilTarget <= 24) {
      // Return a moderate risk score (would be replaced with actual evaluation)
      return 30; // Moderate risk
    }

    // For dates further out, return a safe estimate
    return 20; // Low risk
  }
}

