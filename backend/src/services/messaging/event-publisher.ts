import { snsService } from './sns.service';

/**
 * Flight Event Types
 */
export enum FlightEventType {
  RISK_UPDATED = 'flights.risk.updated',
  CONFLICT_CREATED = 'flights.conflict.created',
  RESCHEDULE_OPTIONS_READY = 'reschedule.options.ready',
  RESCHEDULE_CONFIRMED = 'reschedule.confirmed',
}

/**
 * Event Publisher
 * 
 * Publishes flight-related events to AWS SNS for real-time updates.
 * Events are consumed by dashboard clients and other services.
 */
export class EventPublisher {
  /**
   * Publish flight risk updated event
   * 
   * @param flightId - Flight ID
   * @param riskScore - Current risk score (0-100)
   * @param riskLevel - Risk level (SAFE, CAUTION, HIGH_RISK)
   * @param previousRiskScore - Previous risk score (optional)
   */
  async publishRiskUpdated(
    flightId: string,
    riskScore: number,
    riskLevel: string,
    previousRiskScore?: number
  ): Promise<string | null> {
    try {
      const event = {
        eventType: FlightEventType.RISK_UPDATED,
        flightId,
        riskScore,
        riskLevel,
        previousRiskScore,
        timestamp: new Date().toISOString(),
      };

      return await snsService.publish(
        'Flight Risk Updated',
        event,
        {
          eventType: {
            DataType: 'String',
            StringValue: FlightEventType.RISK_UPDATED,
          },
          flightId: {
            DataType: 'String',
            StringValue: flightId,
          },
        }
      );
    } catch (error) {
      console.error('Error publishing risk updated event:', error);
      return null;
    }
  }

  /**
   * Publish flight conflict created event
   * 
   * @param flightId - Flight ID
   * @param riskScore - Risk score
   * @param riskLevel - Risk level
   * @param escalationLevel - Escalation level (MONITOR, HIGH, URGENT, CRITICAL)
   * @param hoursUntilFlight - Hours until scheduled flight
   */
  async publishConflictCreated(
    flightId: string,
    riskScore: number,
    riskLevel: string,
    escalationLevel: string,
    hoursUntilFlight: number
  ): Promise<string | null> {
    try {
      const event = {
        eventType: FlightEventType.CONFLICT_CREATED,
        flightId,
        riskScore,
        riskLevel,
        escalationLevel,
        hoursUntilFlight,
        timestamp: new Date().toISOString(),
      };

      return await snsService.publish(
        'Flight Conflict Created',
        event,
        {
          eventType: {
            DataType: 'String',
            StringValue: FlightEventType.CONFLICT_CREATED,
          },
          flightId: {
            DataType: 'String',
            StringValue: flightId,
          },
          escalationLevel: {
            DataType: 'String',
            StringValue: escalationLevel,
          },
        }
      );
    } catch (error) {
      console.error('Error publishing conflict created event:', error);
      return null;
    }
  }

  /**
   * Publish reschedule options ready event
   * 
   * @param flightId - Flight ID
   * @param rescheduleId - Reschedule ID
   * @param optionCount - Number of reschedule options generated
   */
  async publishRescheduleOptionsReady(
    flightId: string,
    rescheduleId: string,
    optionCount: number
  ): Promise<string | null> {
    try {
      const event = {
        eventType: FlightEventType.RESCHEDULE_OPTIONS_READY,
        flightId,
        rescheduleId,
        optionCount,
        timestamp: new Date().toISOString(),
      };

      return await snsService.publish(
        'Reschedule Options Ready',
        event,
        {
          eventType: {
            DataType: 'String',
            StringValue: FlightEventType.RESCHEDULE_OPTIONS_READY,
          },
          flightId: {
            DataType: 'String',
            StringValue: flightId,
          },
          rescheduleId: {
            DataType: 'String',
            StringValue: rescheduleId,
          },
        }
      );
    } catch (error) {
      console.error('Error publishing reschedule options ready event:', error);
      return null;
    }
  }

  /**
   * Publish reschedule confirmed event
   * 
   * @param flightId - Flight ID
   * @param rescheduleId - Reschedule ID
   * @param newScheduledDate - New scheduled date/time
   * @param confirmedBy - User who confirmed (operator/instructor)
   */
  async publishRescheduleConfirmed(
    flightId: string,
    rescheduleId: string,
    newScheduledDate: Date,
    confirmedBy: string
  ): Promise<string | null> {
    try {
      const event = {
        eventType: FlightEventType.RESCHEDULE_CONFIRMED,
        flightId,
        rescheduleId,
        newScheduledDate: newScheduledDate.toISOString(),
        confirmedBy,
        timestamp: new Date().toISOString(),
      };

      return await snsService.publish(
        'Reschedule Confirmed',
        event,
        {
          eventType: {
            DataType: 'String',
            StringValue: FlightEventType.RESCHEDULE_CONFIRMED,
          },
          flightId: {
            DataType: 'String',
            StringValue: flightId,
          },
          rescheduleId: {
            DataType: 'String',
            StringValue: rescheduleId,
          },
        }
      );
    } catch (error) {
      console.error('Error publishing reschedule confirmed event:', error);
      return null;
    }
  }
}

// Export singleton instance
export const eventPublisher = new EventPublisher();

