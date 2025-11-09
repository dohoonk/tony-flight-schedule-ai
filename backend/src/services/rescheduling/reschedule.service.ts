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

    // Get flight to get original date
    const flight = await prisma.flight.findUnique({
      where: { id: flightId },
    });

    if (!flight) {
      throw new Error(`Flight ${flightId} not found`);
    }

    // Store reschedule record in database
    const reschedule = await prisma.reschedule.create({
      data: {
        flightId,
        originalDate: flight.scheduledDate,
        suggestedDate1: options[0]?.date || flight.scheduledDate,
        suggestedDate2: options[1]?.date || flight.scheduledDate,
        suggestedDate3: options[2]?.date || flight.scheduledDate,
        aiReasoning: options.map((opt, idx) => 
          `Option ${idx + 1} (Priority ${opt.priority}): ${opt.reasoning}`
        ).join('\n\n'),
        status: 'pending',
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

    if (optionIndex < 0 || optionIndex >= 3) {
      throw new Error(`Invalid option index: ${optionIndex}. Must be 0, 1, or 2.`);
    }

    // Get the selected date based on index
    let newDate: Date;
    switch (optionIndex) {
      case 0:
        newDate = reschedule.suggestedDate1;
        break;
      case 1:
        newDate = reschedule.suggestedDate2;
        break;
      case 2:
        newDate = reschedule.suggestedDate3;
        break;
      default:
        throw new Error(`Invalid option index: ${optionIndex}`);
    }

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
          status: 'confirmed',
          selectedDate: newDate,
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
      reasoning: string;
    }>;
    selectedDate?: Date;
    confirmedBy?: string;
    confirmedAt?: Date;
  } | null> {
    const reschedule = await prisma.reschedule.findFirst({
      where: {
        flightId,
        status: {
          in: ['pending', 'confirmed'],
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!reschedule) {
      return null;
    }

    // Parse AI reasoning to extract individual option reasoning
    const reasoningLines = reschedule.aiReasoning?.split('\n\n') || [];
    const options = [
      { date: reschedule.suggestedDate1, reasoning: reasoningLines[0] || 'Option 1' },
      { date: reschedule.suggestedDate2, reasoning: reasoningLines[1] || 'Option 2' },
      { date: reschedule.suggestedDate3, reasoning: reasoningLines[2] || 'Option 3' },
    ];

    return {
      id: reschedule.id,
      status: reschedule.status,
      options,
      selectedDate: reschedule.selectedDate ?? undefined,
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
        status: 'rejected',
      },
    });
  }
}

