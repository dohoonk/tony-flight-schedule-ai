import prisma from '../../config/database';
import { emailService } from './email.service';
import { smsService } from './sms.service';
import { ConflictDetector } from '../conflicts/detector';
import { RescheduleService } from '../rescheduling/reschedule.service';

/**
 * Notification Orchestrator
 * 
 * Orchestrates notifications based on escalation logic:
 * - > 24h: Dashboard display only
 * - 12-24h: Notify student + instructor, generate reschedule options
 * - < 12h: Urgent notification
 * - < 2h: Auto-cancel (unless instructor overrides)
 */
export class NotificationOrchestrator {
  /**
   * Process notifications for a conflict
   * 
   * @param conflict - Conflict information from ConflictDetector
   * @returns Summary of notifications sent
   */
  static async processConflictNotifications(conflict: {
    flightId: string;
    riskScore: number;
    riskLevel: string;
    hoursUntilFlight: number;
    escalationLevel: string;
    requiresAction: boolean;
    flight: {
      studentName: string;
      instructorName: string;
      scheduledDate: Date;
      departureLocation: string;
      arrivalLocation: string;
    };
  }): Promise<{
    emailsSent: number;
    smsSent: number;
    rescheduleOptionsGenerated: boolean;
  }> {
    const { flightId, hoursUntilFlight, escalationLevel, flight } = conflict;
    let emailsSent = 0;
    let smsSent = 0;
    let rescheduleOptionsGenerated = false;

    // Fetch flight with student and instructor details
    const flightData = await prisma.flight.findUnique({
      where: { id: flightId },
      include: {
        student: true,
        instructor: true,
      },
    });

    if (!flightData) {
      throw new Error(`Flight ${flightId} not found`);
    }

    // Escalation logic based on hours until flight
    if (hoursUntilFlight > 24) {
      // > 24h: Dashboard display only (no notifications)
      console.log(`Flight ${flightId}: > 24h away - Dashboard display only`);
      return { emailsSent: 0, smsSent: 0, rescheduleOptionsGenerated: false };
    }

    if (hoursUntilFlight >= 12 && hoursUntilFlight <= 24) {
      // 12-24h: Notify student + instructor, generate reschedule options
      console.log(`Flight ${flightId}: 12-24h away - Notify and generate options`);

      // Send email notifications
      if (flightData.student.email) {
        const emailId = await emailService.sendWeatherConflictToStudent(
          flightData.student.email,
          flightData.student.name,
          flightId,
          {
            scheduledDate: flightData.scheduledDate,
            departureLocation: flightData.departureLocation,
            arrivalLocation: flightData.arrivalLocation,
            riskScore: conflict.riskScore,
            riskLevel: conflict.riskLevel,
          },
          false // Options not ready yet
        );
        if (emailId) emailsSent++;
      }

      if (flightData.instructor.email) {
        const emailId = await emailService.sendEmail(
          flightData.instructor.email,
          `Weather Alert: Flight ${flightData.departureLocation} → ${flightData.arrivalLocation}`,
          this.buildInstructorEmailHTML(flightData, conflict),
          undefined,
          {
            flightId,
            recipientId: flightData.instructor.id,
            recipientType: 'instructor',
            notificationType: 'weather_conflict',
          }
        );
        if (emailId) emailsSent++;
      }

      // Generate reschedule options
      try {
        await RescheduleService.generateRescheduleOptions(flightId, 7);
        rescheduleOptionsGenerated = true;

        // Notify that options are ready
        if (flightData.student.email) {
          await emailService.sendRescheduleOptionsReady(
            flightData.student.email,
            flightData.student.name,
            'student',
            flightId,
            {
              originalDate: flightData.scheduledDate,
              departureLocation: flightData.departureLocation,
              arrivalLocation: flightData.arrivalLocation,
              optionCount: 3,
            }
          );
        }

        if (flightData.instructor.email) {
          await emailService.sendRescheduleOptionsReady(
            flightData.instructor.email,
            flightData.instructor.name,
            'instructor',
            flightId,
            {
              originalDate: flightData.scheduledDate,
              departureLocation: flightData.departureLocation,
              arrivalLocation: flightData.arrivalLocation,
              optionCount: 3,
            }
          );
        }
      } catch (error) {
        console.error(`Error generating reschedule options for ${flightId}:`, error);
      }
    }

    if (hoursUntilFlight < 12 && hoursUntilFlight >= 2) {
      // < 12h: Urgent notification (email + SMS)
      console.log(`Flight ${flightId}: < 12h away - Urgent notification`);

      // Email notifications
      if (flightData.student.email) {
        const emailId = await emailService.sendWeatherConflictToStudent(
          flightData.student.email,
          flightData.student.name,
          flightId,
          {
            scheduledDate: flightData.scheduledDate,
            departureLocation: flightData.departureLocation,
            arrivalLocation: flightData.arrivalLocation,
            riskScore: conflict.riskScore,
            riskLevel: conflict.riskLevel,
          },
          true
        );
        if (emailId) emailsSent++;
      }

      if (flightData.instructor.email) {
        const emailId = await emailService.sendEmail(
          flightData.instructor.email,
          `URGENT: Weather Alert - Flight ${flightData.departureLocation} → ${flightData.arrivalLocation}`,
          this.buildInstructorEmailHTML(flightData, conflict, true),
          undefined,
          {
            flightId,
            recipientId: flightData.instructor.id,
            recipientType: 'instructor',
            notificationType: 'urgent_weather_alert',
          }
        );
        if (emailId) emailsSent++;
      }

      // SMS notifications
      if (flightData.student.phone) {
        const smsId = await smsService.sendUrgentNotification(
          flightData.student.phone,
          flightData.student.name,
          'student',
          flightId,
          {
            scheduledDate: flightData.scheduledDate,
            departureLocation: flightData.departureLocation,
            arrivalLocation: flightData.arrivalLocation,
            riskScore: conflict.riskScore,
            hoursUntilFlight,
          }
        );
        if (smsId) smsSent++;
      }

      if (flightData.instructor.phone) {
        const smsId = await smsService.sendUrgentNotification(
          flightData.instructor.phone,
          flightData.instructor.name,
          'instructor',
          flightId,
          {
            scheduledDate: flightData.scheduledDate,
            departureLocation: flightData.departureLocation,
            arrivalLocation: flightData.arrivalLocation,
            riskScore: conflict.riskScore,
            hoursUntilFlight,
          }
        );
        if (smsId) smsSent++;
      }
    }

    if (hoursUntilFlight < 2) {
      // < 2h: Auto-cancel (unless instructor overrides)
      console.log(`Flight ${flightId}: < 2h away - Auto-cancel recommended`);

      // Send critical notifications
      if (flightData.student.email) {
        const emailId = await emailService.sendEmail(
          flightData.student.email,
          `CRITICAL: Flight ${flightData.departureLocation} → ${flightData.arrivalLocation} - Auto-Cancel Recommended`,
          this.buildAutoCancelEmailHTML(flightData, conflict),
          undefined,
          {
            flightId,
            recipientId: flightData.student.id,
            recipientType: 'student',
            notificationType: 'auto_cancel_warning',
          }
        );
        if (emailId) emailsSent++;
      }

      if (flightData.instructor.email) {
        const emailId = await emailService.sendEmail(
          flightData.instructor.email,
          `CRITICAL: Flight ${flightData.departureLocation} → ${flightData.arrivalLocation} - Auto-Cancel Recommended`,
          this.buildAutoCancelEmailHTML(flightData, conflict),
          undefined,
          {
            flightId,
            recipientId: flightData.instructor.id,
            recipientType: 'instructor',
            notificationType: 'auto_cancel_warning',
          }
        );
        if (emailId) emailsSent++;
      }

      // SMS notifications
      if (flightData.student.phone) {
        const smsId = await smsService.sendSMS(
          flightData.student.phone,
          `🚨 CRITICAL: Flight ${flightData.departureLocation} → ${flightData.arrivalLocation} in ${hoursUntilFlight.toFixed(1)}h has CRITICAL risk. Auto-cancel recommended unless instructor overrides.`,
          {
            flightId,
            recipientId: flightData.student.id,
            recipientType: 'student',
            notificationType: 'auto_cancel_warning',
          }
        );
        if (smsId) smsSent++;
      }

      if (flightData.instructor.phone) {
        const smsId = await smsService.sendSMS(
          flightData.instructor.phone,
          `🚨 CRITICAL: Flight ${flightData.departureLocation} → ${flightData.arrivalLocation} in ${hoursUntilFlight.toFixed(1)}h. Auto-cancel recommended. Override in dashboard if needed.`,
          {
            flightId,
            recipientId: flightData.instructor.id,
            recipientType: 'instructor',
            notificationType: 'auto_cancel_warning',
          }
        );
        if (smsId) smsSent++;
      }

      // Note: Auto-cancel logic would be implemented separately
      // This just sends the warning notifications
    }

    return {
      emailsSent,
      smsSent,
      rescheduleOptionsGenerated,
    };
  }

  /**
   * Process all conflicts and send notifications
   * 
   * @param riskScoreThreshold - Minimum risk score (default: 61)
   * @returns Summary of all notifications
   */
  static async processAllConflicts(riskScoreThreshold: number = 61): Promise<{
    totalConflicts: number;
    totalEmailsSent: number;
    totalSmsSent: number;
    rescheduleOptionsGenerated: number;
  }> {
    const conflicts = await ConflictDetector.detectConflicts(riskScoreThreshold);

    let totalEmailsSent = 0;
    let totalSmsSent = 0;
    let rescheduleOptionsGenerated = 0;

    for (const conflict of conflicts) {
      if (conflict.requiresAction) {
        try {
          // Fetch full flight data for notification
          const flightData = await prisma.flight.findUnique({
            where: { id: conflict.flightId },
            include: {
              student: true,
              instructor: true,
            },
          });

          if (!flightData) {
            console.warn(`Flight ${conflict.flightId} not found, skipping notifications`);
            continue;
          }

          const conflictWithFlight = {
            ...conflict,
            flight: {
              studentName: flightData.student.name,
              instructorName: flightData.instructor.name,
              scheduledDate: flightData.scheduledDate,
              departureLocation: flightData.departureLocation,
              arrivalLocation: flightData.arrivalLocation,
            },
          };

          const result = await this.processConflictNotifications(conflictWithFlight);
          totalEmailsSent += result.emailsSent;
          totalSmsSent += result.smsSent;
          if (result.rescheduleOptionsGenerated) {
            rescheduleOptionsGenerated++;
          }
        } catch (error) {
          console.error(`Error processing notifications for conflict ${conflict.flightId}:`, error);
        }
      }
    }

    return {
      totalConflicts: conflicts.length,
      totalEmailsSent,
      totalSmsSent,
      rescheduleOptionsGenerated,
    };
  }

  /**
   * Build instructor email HTML
   */
  private static buildInstructorEmailHTML(
    flight: any,
    conflict: any,
    urgent: boolean = false
  ): string {
    const urgencyClass = urgent ? 'urgent' : '';
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background-color: ${urgent ? '#f44336' : '#ff9800'}; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background-color: #f9f9f9; }
          .urgent { border: 3px solid #f44336; }
        </style>
      </head>
      <body>
        <div class="container ${urgencyClass}">
          <div class="header">
            <h1>${urgent ? '🚨 URGENT' : '⚠️'} Weather Alert</h1>
          </div>
          <div class="content">
            <p>Dear ${flight.instructor.name},</p>
            
            <p>Weather concern detected for scheduled flight:</p>
            
            <ul>
              <li><strong>Student:</strong> ${flight.student.name}</li>
              <li><strong>Route:</strong> ${flight.departureLocation} → ${flight.arrivalLocation}</li>
              <li><strong>Scheduled:</strong> ${flight.scheduledDate.toLocaleString()}</li>
              <li><strong>Risk Level:</strong> ${conflict.riskLevel} (Score: ${conflict.riskScore}/100)</li>
              <li><strong>Hours Until Flight:</strong> ${conflict.hoursUntilFlight.toFixed(1)}</li>
            </ul>
            
            <p>Please review and coordinate with the student regarding rescheduling if needed.</p>
            
            <p>Best regards,<br>Flight Schedule Pro Team</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Build auto-cancel email HTML
   */
  private static buildAutoCancelEmailHTML(flight: any, conflict: any): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background-color: #d32f2f; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background-color: #ffebee; border: 3px solid #d32f2f; }
          .warning { background-color: #fff; padding: 15px; border-left: 4px solid #d32f2f; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🚨 CRITICAL: Auto-Cancel Recommended</h1>
          </div>
          <div class="content">
            <p>Dear ${flight.instructor?.name || flight.student?.name},</p>
            
            <div class="warning">
              <p><strong>CRITICAL WEATHER ALERT</strong></p>
              <p>Flight ${flight.departureLocation} → ${flight.arrivalLocation} scheduled for ${flight.scheduledDate.toLocaleString()} has CRITICAL risk conditions.</p>
              <p><strong>Auto-cancel is recommended unless instructor overrides.</strong></p>
            </div>
            
            <ul>
              <li><strong>Risk Score:</strong> ${conflict.riskScore}/100</li>
              <li><strong>Risk Level:</strong> ${conflict.riskLevel}</li>
              <li><strong>Hours Until Flight:</strong> ${conflict.hoursUntilFlight.toFixed(1)}</li>
            </ul>
            
            <p>Instructors can override this recommendation in the dashboard if conditions improve or if there are extenuating circumstances.</p>
            
            <p>Stay safe,<br>Flight Schedule Pro Team</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}

