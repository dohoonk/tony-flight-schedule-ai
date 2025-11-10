import express from 'express';
import { config } from './config/env';
import prisma from './config/database';
import { getRedisClient, closeRedisConnection } from './config/redis';
import { weatherMonitorJob } from './jobs/weather-monitor.job';
import { ConflictDetector } from './services/conflicts/detector';
import { jobScheduler } from './jobs/scheduler';

const app = express();

// Middleware - CORS with fast preflight handling
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = process.env.NODE_ENV === 'production' 
    ? [process.env.FRONTEND_URL || 'http://localhost:3000']
    : ['http://localhost:3000', 'http://127.0.0.1:3000'];
  
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  
  // Handle preflight immediately
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
    res.setHeader('Connection', 'keep-alive');
    console.log(`[CORS] Preflight request handled immediately at ${Date.now()}`);
    return res.status(204).end(); // No content, immediate response
  }
  
  // Add keep-alive header for all responses
  res.setHeader('Connection', 'keep-alive');
  
  next();
});
// Configure JSON parser with size limits
app.use(express.json({ limit: '10mb' }));

// Add response timing middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (duration > 100) {
      console.log(`[Middleware] ${req.method} ${req.path} took ${duration}ms`);
    }
  });
  next();
});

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
import authRouter from './api/routes/auth';
import flightsRouter from './api/routes/flights';
import weatherRouter from './api/routes/weather';
import rescheduleRouter from './api/routes/reschedule';
import analyticsRouter from './api/routes/analytics';
import studentsRouter from './api/routes/students';
import instructorsRouter from './api/routes/instructors';

app.use('/api/auth', authRouter);
app.use('/api/flights', flightsRouter);
app.use('/api/flights', weatherRouter);
app.use('/api/flights', rescheduleRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/students', studentsRouter);
app.use('/api/instructors', instructorsRouter);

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

// Start server with keep-alive and connection optimizations
const PORT = config.port;
// Listen on 0.0.0.0 in production to accept external connections
const host = config.nodeEnv === 'production' ? '0.0.0.0' : '127.0.0.1';
const server = app.listen(PORT, host, () => {
  console.log(`🚀 Server running on http://${host}:${PORT}`);
  console.log(`📊 Environment: ${config.nodeEnv}`);
  
  // Start job scheduler (only in production or if explicitly enabled)
  if (config.nodeEnv === 'production' || process.env.ENABLE_JOB_SCHEDULER === 'true') {
    jobScheduler.start();
  } else {
    console.log('⏰ Job scheduler disabled (set ENABLE_JOB_SCHEDULER=true to enable)');
  }
  
  // Optimize server for low latency
  server.keepAliveTimeout = 65000; // 65 seconds
  server.headersTimeout = 66000; // 66 seconds (must be > keepAliveTimeout)
  server.maxConnections = 100;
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

