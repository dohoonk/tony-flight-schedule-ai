import cron from 'node-cron';
import { weatherMonitorJob } from './weather-monitor.job';
import { ConflictDetector } from '../services/conflicts/detector';

/**
 * Job Scheduler
 * 
 * Manages scheduled background jobs:
 * - Hourly weather monitoring
 * - Conflict detection and processing
 */
export class JobScheduler {
  private weatherMonitorTask: cron.ScheduledTask | null = null;
  private isEnabled: boolean = false;

  /**
   * Start the scheduler
   */
  start(): void {
    if (this.isEnabled) {
      console.log('⚠️  Job scheduler is already running');
      return;
    }

    console.log('⏰ Starting job scheduler...');

    // Schedule weather monitoring job to run every hour
    // Cron format: minute hour day month day-of-week
    // '0 * * * *' = at minute 0 of every hour
    this.weatherMonitorTask = cron.schedule('0 * * * *', async () => {
      console.log('\n⏰ Scheduled weather monitoring job triggered');
      try {
        await weatherMonitorJob.execute(false);
        
        // After weather monitoring, process conflicts
        console.log('\n🔍 Processing conflicts...');
        const conflictSummary = await ConflictDetector.processConflicts();
        console.log(`   Conflicts detected: ${conflictSummary.total}`);
        console.log(`   Critical: ${conflictSummary.critical}, Urgent: ${conflictSummary.urgent}`);
        console.log(`   High: ${conflictSummary.high}, Monitor: ${conflictSummary.monitor}`);
        console.log(`   Marked for rescheduling: ${conflictSummary.markedForRescheduling}\n`);
      } catch (error) {
        console.error('❌ Scheduled job failed:', error);
      }
    }, {
      scheduled: true,
      timezone: 'UTC',
    });

    this.isEnabled = true;
    console.log('✅ Job scheduler started');
    console.log('   Weather monitoring: Every hour at :00');
  }

  /**
   * Stop the scheduler
   */
  stop(): void {
    if (!this.isEnabled) {
      console.log('⚠️  Job scheduler is not running');
      return;
    }

    if (this.weatherMonitorTask) {
      this.weatherMonitorTask.stop();
      this.weatherMonitorTask = null;
    }

    this.isEnabled = false;
    console.log('⏰ Job scheduler stopped');
  }

  /**
   * Check if scheduler is running
   */
  isRunning(): boolean {
    return this.isEnabled;
  }

  /**
   * Get scheduler status
   */
  getStatus(): {
    isRunning: boolean;
    nextRunTime?: string;
  } {
    return {
      isRunning: this.isEnabled,
      // Note: node-cron doesn't provide next run time directly
      // Could calculate it based on schedule if needed
    };
  }
}

// Export singleton instance
export const jobScheduler = new JobScheduler();

