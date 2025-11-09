import prisma from '../../config/database';
import { RescheduleOptionGenerator } from './ai-generator';
import { eventPublisher } from '../messaging/event-publisher';

/**
 * Reschedule Service
 * 
 * Handles reschedule option generation, storage, and confirmation workflow.
 */
export class RescheduleService {
  /**
   * Generate and store reschedule options for a flight
   * 
   * @param flightId - Flight ID to reschedule
   * @param daysAhead - Number of days to look ahead (default: 7)
   * @returns Reschedule record with options
   */
  static async generateRescheduleOptions(
    flightId: string,
    daysAhead: number = 7
  ): Promise<{
    id: string;
    flightId: string;
    options: Array<{
      date: Date;
      startTime: string;
      reasoning: string;
      priority: number;
      estimatedRiskScore?: number;
    }>;
  }> {
    // Generate options using AI generator
    const options = await RescheduleOptionGenerator.generateOptions(flightId, daysAhead);

    if (options.length === 0) {
      throw new Error('No reschedule options generated');
    }

    // Store reschedule record in database
    const reschedule = await prisma.reschedule.create({
      data: {
        flightId,
        status: 'PENDING',
        options: options.map((opt) => ({
          date: opt.date.toISOString(),
          startTime: opt.startTime,
          reasoning: opt.reasoning,
          priority: opt.priority,
          estimatedRiskScore: opt.estimatedRiskScore,
        })),
      },
    });

    // Publish event that options are ready
    await eventPublisher.publishRescheduleOptionsReady(
      flightId,
      reschedule.id,
      options.length
    );

    return {
      id: reschedule.id,
      flightId: reschedule.flightId,
      options: options.map((opt) => ({
        date: opt.date,
        startTime: opt.startTime,
        reasoning: opt.reasoning,
        priority: opt.priority,
        estimatedRiskScore: opt.estimatedRiskScore,
      })),
    };
  }

  /**
   * Confirm a reschedule option
   * 
   * @param rescheduleId - Reschedule ID
   * @param optionIndex - Index of the selected option (0-2)
   * @param confirmedBy - User ID or name who confirmed
   * @returns Updated flight
   */
  static async confirmReschedule(
    rescheduleId: string,
    optionIndex: number,
    confirmedBy: string
  ): Promise<{
    flightId: string;
    newScheduledDate: Date;
    status: string;
  }> {
    // Fetch reschedule record
    const reschedule = await prisma.reschedule.findUnique({
      where: { id: rescheduleId },
      include: {
        flight: true,
      },
    });

    if (!reschedule) {
      throw new Error(`Reschedule ${rescheduleId} not found`);
    }

    if (reschedule.status !== 'PENDING') {
      throw new Error(`Reschedule ${rescheduleId} is not pending`);
    }

    const options = reschedule.options as Array<{
      date: string;
      startTime: string;
      reasoning: string;
      priority: number;
      estimatedRiskScore?: number;
    }>;

    if (optionIndex < 0 || optionIndex >= options.length) {
      throw new Error(`Invalid option index: ${optionIndex}`);
    }

    const selectedOption = options[optionIndex];

    // Parse the new scheduled date
    const newDate = new Date(selectedOption.date);
    const [hours, minutes] = selectedOption.startTime.split(':').map(Number);
    newDate.setHours(hours, minutes, 0, 0);

    // Update flight schedule
    const updatedFlight = await prisma.$transaction(async (tx) => {
      // Update flight
      const flight = await tx.flight.update({
        where: { id: reschedule.flightId },
        data: {
          scheduledDate: newDate,
          status: 'RESCHEDULED',
        },
      });

      // Update reschedule status
      await tx.reschedule.update({
        where: { id: rescheduleId },
        data: {
          status: 'CONFIRMED',
          selectedOptionIndex: optionIndex,
          confirmedBy,
          confirmedAt: new Date(),
        },
      });

      return flight;
    });

    // Publish reschedule confirmed event
    await eventPublisher.publishRescheduleConfirmed(
      reschedule.flightId,
      rescheduleId,
      newDate,
      confirmedBy
    );

    return {
      flightId: updatedFlight.id,
      newScheduledDate: updatedFlight.scheduledDate,
      status: updatedFlight.status,
    };
  }

  /**
   * Get reschedule options for a flight
   * 
   * @param flightId - Flight ID
   * @returns Reschedule record or null
   */
  static async getRescheduleOptions(flightId: string): Promise<{
    id: string;
    status: string;
    options: Array<{
      date: Date;
      startTime: string;
      reasoning: string;
      priority: number;
      estimatedRiskScore?: number;
    }>;
    selectedOptionIndex?: number;
    confirmedBy?: string;
    confirmedAt?: Date;
  } | null> {
    const reschedule = await prisma.reschedule.findFirst({
      where: {
        flightId,
        status: {
          in: ['PENDING', 'CONFIRMED'],
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!reschedule) {
      return null;
    }

    const options = reschedule.options as Array<{
      date: string;
      startTime: string;
      reasoning: string;
      priority: number;
      estimatedRiskScore?: number;
    }>;

    return {
      id: reschedule.id,
      status: reschedule.status,
      options: options.map((opt) => ({
        date: new Date(opt.date),
        startTime: opt.startTime,
        reasoning: opt.reasoning,
        priority: opt.priority,
        estimatedRiskScore: opt.estimatedRiskScore,
      })),
      selectedOptionIndex: reschedule.selectedOptionIndex ?? undefined,
      confirmedBy: reschedule.confirmedBy ?? undefined,
      confirmedAt: reschedule.confirmedAt ?? undefined,
    };
  }

  /**
   * Cancel a pending reschedule
   * 
   * @param rescheduleId - Reschedule ID
   */
  static async cancelReschedule(rescheduleId: string): Promise<void> {
    await prisma.reschedule.update({
      where: { id: rescheduleId },
      data: {
        status: 'CANCELLED',
      },
    });
  }
}

