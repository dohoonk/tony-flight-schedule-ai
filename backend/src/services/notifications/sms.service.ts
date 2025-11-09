import twilio from 'twilio';
import { config } from '../../config/env';
import prisma from '../../config/database';

/**
 * SMS Service
 * 
 * Handles SMS notifications using Twilio.
 */
export class SMSService {
  private client: twilio.Twilio | null = null;
  private initialized: boolean = false;

  constructor() {
    if (config.twilioAccountSid && config.twilioAuthToken && config.twilioPhoneNumber) {
      this.client = twilio(config.twilioAccountSid, config.twilioAuthToken);
      this.initialized = true;
    } else {
      console.warn('Twilio credentials not configured. SMS service will not work.');
    }
  }

  /**
   * Send SMS notification
   * 
   * @param to - Recipient phone number (E.164 format: +1234567890)
   * @param message - SMS message text
   * @param metadata - Additional metadata for logging
   * @returns Message SID if successful, null otherwise
   */
  async sendSMS(
    to: string,
    message: string,
    metadata?: {
      flightId?: string;
      recipientId?: string;
      recipientType?: 'student' | 'instructor';
      notificationType?: string;
    }
  ): Promise<string | null> {
    if (!this.initialized || !this.client) {
      console.warn('SMS service not initialized. Skipping SMS send.');
      return null;
    }

    if (!config.twilioPhoneNumber) {
      console.warn('TWILIO_PHONE_NUMBER not configured. Skipping SMS send.');
      return null;
    }

    try {
      const result = await this.client.messages.create({
        body: message,
        from: config.twilioPhoneNumber,
        to,
      });

      // Log notification in database
      if (metadata) {
        await this.logNotification({
          flightId: metadata.flightId,
          recipientId: metadata.recipientId,
          recipientType: metadata.recipientType,
          type: 'sms',
          message,
          metadata: {
            messageSid: result.sid,
            status: result.status,
            statusCode: result.status === 'sent' ? 'sent' : 'failed',
          },
        });
      }

      console.log(`✅ SMS sent to ${to}: ${result.sid}`);
      return result.sid;
    } catch (error) {
      console.error('Error sending SMS:', error);

      // Log failed notification
      if (metadata) {
        await this.logNotification({
          flightId: metadata.flightId,
          recipientId: metadata.recipientId,
          recipientType: metadata.recipientType,
          type: 'sms',
          message,
          metadata: {
            error: error instanceof Error ? error.message : 'Unknown error',
            status: 'failed',
          },
        });
      }

      return null;
    }
  }

  /**
   * Send weather conflict notification via SMS
   */
  async sendWeatherConflictSMS(
    phoneNumber: string,
    recipientName: string,
    flightId: string,
    flightDetails: {
      scheduledDate: Date;
      departureLocation: string;
      arrivalLocation: string;
      riskScore: number;
      riskLevel: string;
    },
    recipientType: 'student' | 'instructor' = 'student'
  ): Promise<string | null> {
    const message = `⚠️ Weather Alert: Flight ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation} on ${flightDetails.scheduledDate.toLocaleDateString()} has ${flightDetails.riskLevel} risk (Score: ${flightDetails.riskScore}/100). Check email or dashboard for details.`;

    return this.sendSMS(
      phoneNumber,
      message,
      {
        flightId,
        recipientType,
        notificationType: 'weather_conflict',
      }
    );
  }

  /**
   * Send reschedule options ready notification via SMS
   */
  async sendRescheduleOptionsReadySMS(
    phoneNumber: string,
    recipientName: string,
    recipientType: 'student' | 'instructor',
    flightId: string,
    flightDetails: {
      originalDate: Date;
      departureLocation: string;
      arrivalLocation: string;
      optionCount: number;
    }
  ): Promise<string | null> {
    const message = `📅 Reschedule options available for ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation}. ${flightDetails.optionCount} AI-generated options ready. Check dashboard to review.`;

    return this.sendSMS(
      phoneNumber,
      message,
      {
        flightId,
        recipientType,
        notificationType: 'reschedule_options_ready',
      }
    );
  }

  /**
   * Send reschedule confirmed notification via SMS
   */
  async sendRescheduleConfirmedSMS(
    phoneNumber: string,
    recipientName: string,
    recipientType: 'student' | 'instructor',
    flightId: string,
    flightDetails: {
      originalDate: Date;
      newDate: Date;
      departureLocation: string;
      arrivalLocation: string;
    }
  ): Promise<string | null> {
    const message = `✅ Flight rescheduled: ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation}. New date: ${flightDetails.newDate.toLocaleString()}. Original: ${flightDetails.originalDate.toLocaleString()}.`;

    return this.sendSMS(
      phoneNumber,
      message,
      {
        flightId,
        recipientType,
        notificationType: 'reschedule_confirmed',
      }
    );
  }

  /**
   * Send urgent notification (for < 12h escalation)
   */
  async sendUrgentNotification(
    phoneNumber: string,
    recipientName: string,
    recipientType: 'student' | 'instructor',
    flightId: string,
    flightDetails: {
      scheduledDate: Date;
      departureLocation: string;
      arrivalLocation: string;
      riskScore: number;
      hoursUntilFlight: number;
    }
  ): Promise<string | null> {
    const message = `🚨 URGENT: Flight ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation} in ${flightDetails.hoursUntilFlight.toFixed(1)}h has HIGH risk (${flightDetails.riskScore}/100). Immediate action required.`;

    return this.sendSMS(
      phoneNumber,
      message,
      {
        flightId,
        recipientType,
        notificationType: 'urgent_weather_alert',
      }
    );
  }

  /**
   * Log notification in database
   */
  private async logNotification(data: {
    flightId?: string;
    recipientId?: string;
    recipientType?: 'student' | 'instructor';
    type: string;
    message: string;
    metadata?: any;
  }): Promise<void> {
    try {
      await prisma.notification.create({
        data: {
          flightId: data.flightId || null,
          recipientId: data.recipientId || 'unknown',
          recipientType: data.recipientType || 'student',
          type: data.type,
          message: data.message,
          status: data.metadata?.statusCode === 'sent' ? 'sent' : 'failed',
          metadata: data.metadata || {},
        },
      });
    } catch (error) {
      console.error('Error logging notification:', error);
      // Don't throw - logging failure shouldn't break notification sending
    }
  }
}

// Export singleton instance
export const smsService = new SMSService();

