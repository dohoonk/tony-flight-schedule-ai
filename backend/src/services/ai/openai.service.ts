import OpenAI from 'openai';
import { config } from '../../config/env';

/**
 * OpenAI Service
 * 
 * Handles OpenAI API interactions for AI-powered rescheduling.
 */
export class OpenAIService {
  private client: OpenAI;

  constructor() {
    if (!config.openaiApiKey) {
      throw new Error('OPENAI_API_KEY is not configured');
    }

    this.client = new OpenAI({
      apiKey: config.openaiApiKey,
    });
  }

  /**
   * Generate reschedule options with AI reasoning
   * 
   * @param context - Context for rescheduling decision
   * @returns AI-generated reschedule options with reasoning
   */
  async generateRescheduleOptions(context: {
    flightId: string;
    originalDate: Date;
    studentName: string;
    trainingLevel: string;
    instructorName: string;
    departureLocation: string;
    arrivalLocation: string;
    currentRiskScore: number;
    riskLevel: string;
    availableTimeSlots: Array<{
      date: Date;
      startTime: string;
      endTime: string;
      instructorAvailable: boolean;
    }>;
  }): Promise<{
    options: Array<{
      date: Date;
      startTime: string;
      reasoning: string;
      priority: number;
    }>;
  }> {
    const prompt = this.buildReschedulePrompt(context);

    try {
      const response = await this.client.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: 'You are an expert flight scheduling assistant. Generate optimal reschedule options for flight lessons based on weather conditions, instructor availability, and student training level. Provide clear reasoning for each option.',
          },
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.7,
        max_tokens: 1000,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No response from OpenAI');
      }

      return this.parseRescheduleResponse(content, context.availableTimeSlots);
    } catch (error) {
      console.error('Error generating reschedule options:', error);
      throw error;
    }
  }

  /**
   * Build the prompt for rescheduling
   */
  private buildReschedulePrompt(context: {
    flightId: string;
    originalDate: Date;
    studentName: string;
    trainingLevel: string;
    instructorName: string;
    departureLocation: string;
    arrivalLocation: string;
    currentRiskScore: number;
    riskLevel: string;
    availableTimeSlots: Array<{
      date: Date;
      startTime: string;
      endTime: string;
      instructorAvailable: boolean;
    }>;
  }): string {
    const availableSlots = context.availableTimeSlots
      .filter((slot) => slot.instructorAvailable)
      .map((slot, index) => {
        const dateStr = slot.date.toISOString().split('T')[0];
        return `${index + 1}. ${dateStr} ${slot.startTime} - ${slot.endTime}`;
      })
      .join('\n');

    return `Generate 3 optimal reschedule options for a flight lesson.

Flight Details:
- Flight ID: ${context.flightId}
- Original Date/Time: ${context.originalDate.toISOString()}
- Student: ${context.studentName} (${context.trainingLevel})
- Instructor: ${context.instructorName}
- Route: ${context.departureLocation} → ${context.arrivalLocation}
- Current Risk: ${context.currentRiskScore} (${context.riskLevel})

Available Time Slots:
${availableSlots || 'No available slots'}

Requirements:
1. Select 3 different time slots from the available options
2. Prioritize slots that are:
   - Sooner rather than later (to minimize disruption)
   - During good weather windows (consider time of day)
   - Convenient for both student and instructor
3. Provide clear reasoning for each option
4. Rank options by priority (1 = best, 3 = alternative)

Format your response as JSON:
{
  "options": [
    {
      "date": "YYYY-MM-DD",
      "startTime": "HH:MM",
      "reasoning": "Clear explanation of why this option is good",
      "priority": 1
    },
    ...
  ]
}`;
  }

  /**
   * Parse the AI response into structured options
   */
  private parseRescheduleResponse(
    content: string,
    availableSlots: Array<{
      date: Date;
      startTime: string;
      endTime: string;
      instructorAvailable: boolean;
    }>
  ): {
    options: Array<{
      date: Date;
      startTime: string;
      reasoning: string;
      priority: number;
    }>;
  } {
    try {
      // Try to extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      // Validate and map the options
      const options = parsed.options.map((opt: any) => {
        // Find matching slot
        const slot = availableSlots.find((s) => {
          const slotDate = s.date.toISOString().split('T')[0];
          return slotDate === opt.date && s.startTime === opt.startTime;
        });

        if (!slot) {
          throw new Error(`Slot not found: ${opt.date} ${opt.startTime}`);
        }

        // Combine date and startTime to create proper datetime
        const dateStr = opt.date; // YYYY-MM-DD
        const timeStr = opt.startTime || slot.startTime; // HH:MM
        const [hours, minutes] = timeStr.split(':').map(Number);
        
        // Create date with time component
        const combinedDate = new Date(dateStr);
        combinedDate.setHours(hours, minutes || 0, 0, 0);

        return {
          date: combinedDate,
          startTime: opt.startTime || slot.startTime,
          reasoning: opt.reasoning || 'No reasoning provided',
          priority: opt.priority || 999,
        };
      });

      // Sort by priority
      options.sort((a: any, b: any) => a.priority - b.priority);

      // Limit to 3 options
      return {
        options: options.slice(0, 3),
      };
    } catch (error) {
      console.error('Error parsing reschedule response:', error);
      // Fallback: return empty options
      return {
        options: [],
      };
    }
  }

  /**
   * Test OpenAI connection
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await this.client.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: 'Say "OK" if you can read this.',
          },
        ],
        max_tokens: 10,
      });

      return response.choices[0]?.message?.content?.includes('OK') || false;
    } catch (error) {
      console.error('OpenAI connection test failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const openAIService = new OpenAIService();

