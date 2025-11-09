import sgMail from '@sendgrid/mail';
import { config } from '../../config/env';
import prisma from '../../config/database';

/**
 * Email Service
 * 
 * Handles email notifications using SendGrid.
 */
export class EmailService {
  private initialized: boolean = false;

  constructor() {
    if (config.sendgridApiKey) {
      sgMail.setApiKey(config.sendgridApiKey);
      this.initialized = true;
    } else {
      console.warn('SendGrid API key not configured. Email service will not work.');
    }
  }

  /**
   * Send email notification
   * 
   * @param to - Recipient email address
   * @param subject - Email subject
   * @param html - HTML content
   * @param text - Plain text content (optional)
   * @param metadata - Additional metadata for logging
   * @returns Message ID if successful, null otherwise
   */
  async sendEmail(
    to: string,
    subject: string,
    html: string,
    text?: string,
    metadata?: {
      flightId?: string;
      recipientId?: string;
      recipientType?: 'student' | 'instructor';
      notificationType?: string;
    }
  ): Promise<string | null> {
    if (!this.initialized) {
      console.warn('Email service not initialized. Skipping email send.');
      return null;
    }

    if (!config.sendgridFromEmail) {
      console.warn('SENDGRID_FROM_EMAIL not configured. Skipping email send.');
      return null;
    }

    try {
      const msg = {
        to,
        from: config.sendgridFromEmail,
        subject,
        text: text || this.htmlToText(html),
        html,
      };

      const [response] = await sgMail.send(msg);

      // Log notification in database
      if (metadata) {
        await this.logNotification({
          flightId: metadata.flightId,
          recipientId: metadata.recipientId,
          recipientType: metadata.recipientType,
          type: 'email',
          subject,
          message: text || this.htmlToText(html),
          metadata: {
            messageId: response.headers['x-message-id'],
            status: 'sent',
          },
        });
      }

      console.log(`✅ Email sent to ${to}: ${subject}`);
      return response.headers['x-message-id'] || 'unknown';
    } catch (error) {
      console.error('Error sending email:', error);

      // Log failed notification
      if (metadata) {
        await this.logNotification({
          flightId: metadata.flightId,
          recipientId: metadata.recipientId,
          recipientType: metadata.recipientType,
          type: 'email',
          subject,
          message: text || this.htmlToText(html),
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
   * Send weather conflict notification to student
   */
  async sendWeatherConflictToStudent(
    studentEmail: string,
    studentName: string,
    flightId: string,
    flightDetails: {
      scheduledDate: Date;
      departureLocation: string;
      arrivalLocation: string;
      riskScore: number;
      riskLevel: string;
    },
    rescheduleOptionsAvailable: boolean = false
  ): Promise<string | null> {
    const subject = `Weather Alert: Flight ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation} - ${flightDetails.riskLevel} Risk`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background-color: #f44336; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background-color: #f9f9f9; }
          .risk-high { color: #f44336; font-weight: bold; }
          .risk-caution { color: #ff9800; font-weight: bold; }
          .button { display: inline-block; padding: 10px 20px; background-color: #2196F3; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          .footer { text-align: center; padding: 20px; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>⚠️ Weather Alert</h1>
          </div>
          <div class="content">
            <p>Dear ${studentName},</p>
            
            <p>We've detected a weather concern for your scheduled flight lesson:</p>
            
            <ul>
              <li><strong>Flight:</strong> ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation}</li>
              <li><strong>Scheduled:</strong> ${flightDetails.scheduledDate.toLocaleString()}</li>
              <li><strong>Risk Level:</strong> <span class="risk-${flightDetails.riskLevel.toLowerCase()}">${flightDetails.riskLevel}</span> (Score: ${flightDetails.riskScore}/100)</li>
            </ul>
            
            ${rescheduleOptionsAvailable 
              ? '<p><strong>Reschedule options are available!</strong> Please check your dashboard or contact your instructor to review alternative times.</p>'
              : '<p>Our team is evaluating reschedule options and will notify you shortly.</p>'
            }
            
            <p>Please review the weather conditions and coordinate with your instructor regarding next steps.</p>
            
            <p>Stay safe,<br>Flight Schedule Pro Team</p>
          </div>
          <div class="footer">
            <p>This is an automated notification. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return this.sendEmail(
      studentEmail,
      subject,
      html,
      undefined,
      {
        flightId,
        recipientType: 'student',
        notificationType: 'weather_conflict',
      }
    );
  }

  /**
   * Send reschedule options ready notification
   */
  async sendRescheduleOptionsReady(
    recipientEmail: string,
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
    const subject = `Reschedule Options Available: ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation}`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background-color: #2196F3; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background-color: #f9f9f9; }
          .button { display: inline-block; padding: 10px 20px; background-color: #4CAF50; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📅 Reschedule Options Ready</h1>
          </div>
          <div class="content">
            <p>Dear ${recipientName},</p>
            
            <p>AI-generated reschedule options are now available for your flight:</p>
            
            <ul>
              <li><strong>Original Date:</strong> ${flightDetails.originalDate.toLocaleString()}</li>
              <li><strong>Route:</strong> ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation}</li>
              <li><strong>Options Available:</strong> ${flightDetails.optionCount}</li>
            </ul>
            
            <p>Please review the options in your dashboard and select your preferred time.</p>
            
            <a href="#" class="button">View Reschedule Options</a>
            
            <p>Best regards,<br>Flight Schedule Pro Team</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return this.sendEmail(
      recipientEmail,
      subject,
      html,
      undefined,
      {
        flightId,
        recipientType,
        notificationType: 'reschedule_options_ready',
      }
    );
  }

  /**
   * Send reschedule confirmed notification
   */
  async sendRescheduleConfirmed(
    recipientEmail: string,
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
    const subject = `Flight Rescheduled: ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation}`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background-color: #4CAF50; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background-color: #f9f9f9; }
          .highlight { background-color: #fff; padding: 15px; border-left: 4px solid #4CAF50; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ Flight Rescheduled</h1>
          </div>
          <div class="content">
            <p>Dear ${recipientName},</p>
            
            <p>Your flight has been successfully rescheduled:</p>
            
            <div class="highlight">
              <p><strong>Route:</strong> ${flightDetails.departureLocation} → ${flightDetails.arrivalLocation}</p>
              <p><strong>Original Date:</strong> ${flightDetails.originalDate.toLocaleString()}</p>
              <p><strong>New Date:</strong> ${flightDetails.newDate.toLocaleString()}</p>
            </div>
            
            <p>Please update your calendar and prepare accordingly.</p>
            
            <p>Best regards,<br>Flight Schedule Pro Team</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return this.sendEmail(
      recipientEmail,
      subject,
      html,
      undefined,
      {
        flightId,
        recipientType,
        notificationType: 'reschedule_confirmed',
      }
    );
  }

  /**
   * Convert HTML to plain text (simple implementation)
   */
  private htmlToText(html: string): string {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();
  }

  /**
   * Log notification in database
   */
  private async logNotification(data: {
    flightId?: string;
    recipientId?: string;
    recipientType?: 'student' | 'instructor';
    type: string;
    subject?: string;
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
          subject: data.subject || null,
          message: data.message,
          status: data.metadata?.status === 'sent' ? 'sent' : 'failed',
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
export const emailService = new EmailService();

