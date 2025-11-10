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
    const allSlots = await this.getAvailableTimeSlots(
      flight.instructorId,
      new Date(),
      daysAhead
    );

    // Filter to only include slots where instructor is available (no conflicts)
    const availableSlots = allSlots.filter((slot) => slot.instructorAvailable);

    if (availableSlots.length === 0) {
      throw new Error('No available time slots found for instructor (all slots are booked or outside working hours)');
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
   * Uses the same logic as the booking calendar: default working hours (7 AM - 5 PM) if no availability windows,
   * and filters out conflicting flights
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
    // Default working hours: 7:00 AM to 5:00 PM
    const DEFAULT_START_HOUR = 7;
    const DEFAULT_END_HOUR = 17;
    const DEFAULT_FLIGHT_DURATION_HOURS = 2; // Default flight duration in hours
    const TIME_SLOT_INTERVAL_HOURS = 2; // 2-hour time slots

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + daysAhead);

    // Get instructor with availability windows
    const instructor = await prisma.instructor.findUnique({
      where: { id: instructorId },
      include: {
        availability: true,
      },
    });

    if (!instructor) {
      throw new Error(`Instructor ${instructorId} not found`);
    }

    // Get existing flights for the instructor in this period
    const existingFlights = await prisma.flight.findMany({
      where: {
        instructorId,
        scheduledDate: {
          gte: startDate,
          lte: endDate,
        },
        status: {
          in: ['SCHEDULED', 'CONFIRMED'],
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

    // Get availability windows (recurring or specific dates)
    const availabilityWindows = instructor.availability.filter((window) => {
      if (window.isRecurring) {
        return true; // Include all recurring windows
      }
      // For non-recurring, check if it falls within the date range
      const windowStart = new Date(window.startTime);
      return windowStart >= startDate && windowStart <= endDate;
    });

    // If no availability windows, use default working hours
    const useDefaultHours = availabilityWindows.length === 0;

    // Iterate through each day in the range
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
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
        slotEndTime.setHours(slotEndTime.getHours() + DEFAULT_FLIGHT_DURATION_HOURS);

        // Check if this slot conflicts with existing flights
        const hasConflict = existingFlights.some((flight) => {
          const flightStart = new Date(flight.scheduledDate);
          const flightEnd = new Date(flightStart);
          flightEnd.setHours(flightEnd.getHours() + DEFAULT_FLIGHT_DURATION_HOURS); // Assume same duration

          // Check for overlap
          return (
            (currentSlot >= flightStart && currentSlot < flightEnd) ||
            (slotEndTime > flightStart && slotEndTime <= flightEnd) ||
            (currentSlot <= flightStart && slotEndTime >= flightEnd)
          );
        });

        if (!hasConflict) {
          const startTimeStr = `${currentSlot.getHours().toString().padStart(2, '0')}:${currentSlot.getMinutes().toString().padStart(2, '0')}`;
          const endTimeStr = `${slotEndTime.getHours().toString().padStart(2, '0')}:${slotEndTime.getMinutes().toString().padStart(2, '0')}`;

          slots.push({
            date: new Date(currentSlot),
            startTime: startTimeStr,
            endTime: endTimeStr,
            instructorAvailable: true,
          });
        }

        // Move to next slot (2-hour increments)
        currentSlot.setHours(currentSlot.getHours() + TIME_SLOT_INTERVAL_HOURS);
      }

      // Move to next day
      currentDate.setDate(currentDate.getDate() + 1);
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

