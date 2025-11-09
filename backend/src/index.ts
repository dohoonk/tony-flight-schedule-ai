import express from 'express';
import cors from 'cors';
import { config } from './config/env';
import prisma from './config/database';
import { getRedisClient, closeRedisConnection } from './config/redis';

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

// API routes will be added here
app.get('/api', (req, res) => {
  res.json({ message: 'Flight Schedule Pro API v1.0' });
});

// Start server
const PORT = config.port;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Environment: ${config.nodeEnv}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await prisma.$disconnect();
  await closeRedisConnection();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  prisma.$disconnect().then(() => {
    return closeRedisConnection();
  }).then(() => {
    process.exit(0);
  });
});

