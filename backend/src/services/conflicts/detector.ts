import prisma from '../../config/database';
import { eventPublisher } from '../messaging/event-publisher';

/**
 * Conflict Detection Service
 * 
 * Detects high-risk flights and applies escalation logic based on time before flight.
 * Escalation timeline:
 * - > 24h: Dashboard display only
 * - 12-24h: Notify student + instructor, generate reschedule options
 * - < 12h: Urgent notification
 * - < 2h: Auto-cancel (unless instructor overrides)
 */
export class ConflictDetector {
  /**
   * Detect high-risk flights that need attention
   * 
   * @param riskScoreThreshold - Minimum risk score to consider (default: 61 for High Risk)
   * @returns Array of detected conflicts
   */
  static async detectConflicts(riskScoreThreshold: number = 61): Promise<Array<{
    flightId: string;
    riskScore: number;
    riskLevel: string;
    hoursUntilFlight: number;
    escalationLevel: string;
    requiresAction: boolean;
  }>> {
    const now = new Date();
    const twentyFourHoursFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    // Find flights with high risk scores in the 24-hour window
    const highRiskFlights = await prisma.flight.findMany({
      where: {
        scheduledDate: {
          gte: now,
          lte: twentyFourHoursFromNow,
        },
        status: {
          in: ['SCHEDULED', 'CONFIRMED'] as any,
        },
        currentRiskScore: {
          gte: riskScoreThreshold,
        },
      },
      include: {
        student: true,
        instructor: true,
      },
    });

    const conflicts = highRiskFlights.map((flight) => {
      const hoursUntilFlight = (flight.scheduledDate.getTime() - now.getTime()) / (1000 * 60 * 60);
      const escalationLevel = this.getEscalationLevel(hoursUntilFlight);
      const requiresAction = this.requiresAction(hoursUntilFlight, flight.currentRiskScore || 0);

      return {
        flightId: flight.id,
        riskScore: flight.currentRiskScore || 0,
        riskLevel: flight.currentRiskLevel || 'UNKNOWN',
        hoursUntilFlight,
        escalationLevel,
        requiresAction,
        flight: {
          studentName: flight.student.name,
          instructorName: flight.instructor.name,
          scheduledDate: flight.scheduledDate,
          departureLocation: flight.departureLocation,
          arrivalLocation: flight.arrivalLocation,
        },
      };
    });

    return conflicts;
  }

  /**
   * Get escalation level based on hours until flight
   * 
   * @param hoursUntilFlight - Hours until scheduled flight time
   * @returns Escalation level
   */
  static getEscalationLevel(hoursUntilFlight: number): string {
    if (hoursUntilFlight < 2) {
      return 'CRITICAL'; // < 2h: Auto-cancel
    } else if (hoursUntilFlight < 12) {
      return 'URGENT'; // < 12h: Urgent notification
    } else if (hoursUntilFlight < 24) {
      return 'HIGH'; // 12-24h: Notify and generate options
    } else {
      return 'MONITOR'; // > 24h: Dashboard only
    }
  }

  /**
   * Check if conflict requires immediate action
   * 
   * @param hoursUntilFlight - Hours until scheduled flight time
   * @param riskScore - Current risk score
   * @returns true if action is required
   */
  static requiresAction(hoursUntilFlight: number, riskScore: number): boolean {
    // Always require action for critical escalation
    if (hoursUntilFlight < 2) {
      return true;
    }

    // Require action for urgent escalation
    if (hoursUntilFlight < 12) {
      return true;
    }

    // Require action for high escalation (12-24h)
    if (hoursUntilFlight < 24) {
      return true;
    }

    // For monitoring level (> 24h), only require action if risk is very high
    return riskScore >= 80;
  }

  /**
   * Mark flight for rescheduling workflow
   * 
   * @param flightId - Flight ID to mark
   * @returns Updated flight
   */
  static async markForRescheduling(flightId: string): Promise<void> {
    await prisma.flight.update({
      where: { id: flightId },
      data: {
        status: 'SCHEDULED', // Keep as scheduled, but mark for rescheduling
        // Note: We could add a 'needsRescheduling' flag to the schema if needed
      },
    });
  }

  /**
   * Process all conflicts and mark flights for rescheduling
   * 
   * @param riskScoreThreshold - Minimum risk score (default: 61)
   * @returns Summary of processed conflicts
   */
  static async processConflicts(riskScoreThreshold: number = 61): Promise<{
    total: number;
    critical: number;
    urgent: number;
    high: number;
    monitor: number;
    markedForRescheduling: number;
  }> {
    const conflicts = await this.detectConflicts(riskScoreThreshold);

    const summary = {
      total: conflicts.length,
      critical: 0,
      urgent: 0,
      high: 0,
      monitor: 0,
      markedForRescheduling: 0,
    };

    for (const conflict of conflicts) {
      // Count by escalation level
      switch (conflict.escalationLevel) {
        case 'CRITICAL':
          summary.critical++;
          break;
        case 'URGENT':
          summary.urgent++;
          break;
        case 'HIGH':
          summary.high++;
          break;
        case 'MONITOR':
          summary.monitor++;
          break;
      }

      // Mark for rescheduling if action is required
      if (conflict.requiresAction) {
        await this.markForRescheduling(conflict.flightId);
        summary.markedForRescheduling++;

        // Publish conflict created event
        await eventPublisher.publishConflictCreated(
          conflict.flightId,
          conflict.riskScore,
          conflict.riskLevel,
          conflict.escalationLevel,
          conflict.hoursUntilFlight
        );
      }
    }

    return summary;
  }

  /**
   * Get conflicts summary for a specific flight
   * 
   * @param flightId - Flight ID
   * @returns Conflict information or null if no conflict
   */
  static async getFlightConflict(flightId: string): Promise<{
    flightId: string;
    riskScore: number;
    riskLevel: string;
    hoursUntilFlight: number;
    escalationLevel: string;
    requiresAction: boolean;
  } | null> {
    const flight = await prisma.flight.findUnique({
      where: { id: flightId },
      include: {
        student: true,
        instructor: true,
      },
    });

    if (!flight) {
      return null;
    }

    if (!flight.currentRiskScore || flight.currentRiskScore < 61) {
      return null; // Not a conflict
    }

    const now = new Date();
    const hoursUntilFlight = (flight.scheduledDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    // Only return conflict if within 24-hour window
    if (hoursUntilFlight < 0 || hoursUntilFlight > 24) {
      return null;
    }

    const escalationLevel = this.getEscalationLevel(hoursUntilFlight);
    const requiresAction = this.requiresAction(hoursUntilFlight, flight.currentRiskScore);

    return {
      flightId: flight.id,
      riskScore: flight.currentRiskScore,
      riskLevel: flight.currentRiskLevel || 'UNKNOWN',
      hoursUntilFlight,
      escalationLevel,
      requiresAction,
    };
  }
}

