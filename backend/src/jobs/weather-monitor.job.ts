import { WeatherEvaluationService } from '../services/weather/evaluation.service';

/**
 * Weather Monitoring Job
 * 
 * Monitors weather for all flights in the 7-day evaluation window (extended for testing).
 * Runs hourly to keep weather data and risk scores up to date.
 */
export class WeatherMonitorJob {
  private isRunning: boolean = false;
  private lastRunTime: Date | null = null;
  private lastRunResult: {
    total: number;
    evaluated: number;
    skipped: number;
    errors: number;
  } | null = null;

  /**
   * Execute the weather monitoring job
   * 
   * @param force - Force re-evaluation even if recently evaluated (default: false)
   * @returns Job execution result
   */
  async execute(force: boolean = false): Promise<{
    success: boolean;
    startTime: Date;
    endTime: Date;
    duration: number; // milliseconds
    result: {
      total: number;
      evaluated: number;
      skipped: number;
      errors: number;
    };
    errors: Array<{ flightId: string; error: string }>;
  }> {
    if (this.isRunning) {
      throw new Error('Weather monitoring job is already running');
    }

    this.isRunning = true;
    const startTime = new Date();

    try {
      console.log(`\n🌤️  Weather Monitoring Job started at ${startTime.toISOString()}`);
      console.log(`   Force re-evaluation: ${force}\n`);

      // Execute evaluation for all flights in 7-day window
      const evaluationResult = await WeatherEvaluationService.evaluateAllFlights(force);

      const endTime = new Date();
      const duration = endTime.getTime() - startTime.getTime();

      // Extract errors from results
      const errors = evaluationResult.results
        .filter((r) => !r.success)
        .map((r) => ({
          flightId: r.flightId,
          error: r.error || 'Unknown error',
        }));

      this.lastRunTime = endTime;
      this.lastRunResult = {
        total: evaluationResult.total,
        evaluated: evaluationResult.evaluated,
        skipped: evaluationResult.skipped,
        errors: evaluationResult.errors,
      };

      console.log(`\n✅ Weather Monitoring Job completed`);
      console.log(`   Duration: ${(duration / 1000).toFixed(2)}s`);
      console.log(`   Total flights: ${evaluationResult.total}`);
      console.log(`   Evaluated: ${evaluationResult.evaluated}`);
      console.log(`   Skipped: ${evaluationResult.skipped}`);
      console.log(`   Errors: ${evaluationResult.errors}\n`);

      return {
        success: evaluationResult.errors === 0,
        startTime,
        endTime,
        duration,
        result: {
          total: evaluationResult.total,
          evaluated: evaluationResult.evaluated,
          skipped: evaluationResult.skipped,
          errors: evaluationResult.errors,
        },
        errors,
      };
    } catch (error) {
      const endTime = new Date();
      const duration = endTime.getTime() - startTime.getTime();

      console.error(`\n❌ Weather Monitoring Job failed after ${(duration / 1000).toFixed(2)}s`);
      console.error(error instanceof Error ? error.message : error);

      return {
        success: false,
        startTime,
        endTime,
        duration,
        result: {
          total: 0,
          evaluated: 0,
          skipped: 0,
          errors: 1,
        },
        errors: [
          {
            flightId: 'all',
            error: error instanceof Error ? error.message : 'Unknown error',
          },
        ],
      };
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Get job status
   */
  getStatus(): {
    isRunning: boolean;
    lastRunTime: Date | null;
    lastRunResult: {
      total: number;
      evaluated: number;
      skipped: number;
      errors: number;
    } | null;
  } {
    return {
      isRunning: this.isRunning,
      lastRunTime: this.lastRunTime,
      lastRunResult: this.lastRunResult,
    };
  }

  /**
   * Check if job is currently running
   */
  isJobRunning(): boolean {
    return this.isRunning;
  }
}

// Export singleton instance
export const weatherMonitorJob = new WeatherMonitorJob();

