import express from 'express';
import cors from 'cors';
import { config } from './config/env';
import prisma from './config/database';
import { getRedisClient, closeRedisConnection } from './config/redis';
import { weatherMonitorJob } from './jobs/weather-monitor.job';
import { ConflictDetector } from './services/conflicts/detector';
import { jobScheduler } from './jobs/scheduler';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get('/health', async (req, res) => {
  try {
    // Test database connection
    await prisma.$queryRaw`SELECT 1`;
    
    // Test Redis connection
    let redisStatus = 'disconnected';
    try {
      const redis = await getRedisClient();
      await redis.ping();
      redisStatus = 'connected';
    } catch (redisError) {
      console.warn('Redis connection check failed:', redisError);
    }
    
    res.json({ 
      status: 'ok', 
      timestamp: new Date().toISOString(),
      database: 'connected',
      redis: redisStatus
    });
  } catch (error) {
    res.status(503).json({ 
      status: 'error', 
      timestamp: new Date().toISOString(),
      database: 'disconnected',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// API routes
app.get('/api', (req, res) => {
  res.json({ message: 'Flight Schedule Pro API v1.0' });
});

// Import and mount route handlers
import flightsRouter from './api/routes/flights';
import weatherRouter from './api/routes/weather';
import rescheduleRouter from './api/routes/reschedule';
import analyticsRouter from './api/routes/analytics';

app.use('/api/flights', flightsRouter);
app.use('/api/flights', weatherRouter);
app.use('/api/flights', rescheduleRouter);
app.use('/api/analytics', analyticsRouter);

// Job management endpoints
app.post('/api/jobs/weather-monitor/trigger', async (req, res) => {
  try {
    const force = req.query.force === 'true';
    const result = await weatherMonitorJob.execute(force);
    
    res.json({
      success: true,
      message: 'Weather monitoring job executed',
      result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

app.get('/api/jobs/weather-monitor/status', (req, res) => {
  const status = weatherMonitorJob.getStatus();
  res.json({
    ...status,
    lastRunTime: status.lastRunTime?.toISOString() || null,
  });
});

app.post('/api/jobs/conflicts/process', async (req, res) => {
  try {
    const threshold = req.query.threshold ? parseInt(req.query.threshold as string) : 61;
    const summary = await ConflictDetector.processConflicts(threshold);
    
    res.json({
      success: true,
      message: 'Conflicts processed',
      summary,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

app.get('/api/jobs/conflicts', async (req, res) => {
  try {
    const threshold = req.query.threshold ? parseInt(req.query.threshold as string) : 61;
    const conflicts = await ConflictDetector.detectConflicts(threshold);
    
    res.json({
      success: true,
      conflicts,
      count: conflicts.length,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

app.get('/api/jobs/scheduler/status', (req, res) => {
  const status = jobScheduler.getStatus();
  res.json(status);
});

app.post('/api/jobs/scheduler/start', (req, res) => {
  try {
    jobScheduler.start();
    res.json({
      success: true,
      message: 'Job scheduler started',
      status: jobScheduler.getStatus(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

app.post('/api/jobs/scheduler/stop', (req, res) => {
  try {
    jobScheduler.stop();
    res.json({
      success: true,
      message: 'Job scheduler stopped',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Start server
const PORT = config.port;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Environment: ${config.nodeEnv}`);
  
  // Start job scheduler (only in production or if explicitly enabled)
  if (config.nodeEnv === 'production' || process.env.ENABLE_JOB_SCHEDULER === 'true') {
    jobScheduler.start();
  } else {
    console.log('⏰ Job scheduler disabled (set ENABLE_JOB_SCHEDULER=true to enable)');
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  jobScheduler.stop();
  await prisma.$disconnect();
  await closeRedisConnection();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  jobScheduler.stop();
  prisma.$disconnect().then(() => {
    return closeRedisConnection();
  }).then(() => {
    process.exit(0);
  });
});

