# Flight Schedule Pro - Deployment Guide

This guide covers deploying the Flight Schedule Pro system to production.

## Architecture Overview

```
┌─────────────┐
│   Frontend  │  (React/Vite - Static Site)
│   (Vercel/  │
│   Netlify)  │
└──────┬──────┘
       │ HTTPS
       ▼
┌─────────────┐
│   Backend   │  (Node.js/Express API)
│   (Railway/ │
│   Render)   │
└──────┬──────┘
       │
       ├──► PostgreSQL (Database)
       ├──► Redis (Cache)
       ├──► AWS SNS/SQS (Messaging)
       ├──► OpenAI API (AI)
       ├──► SendGrid (Email)
       └──► Twilio (SMS)
```

## Deployment Options

### Option 1: Railway (Recommended for Full-Stack)
- **Pros**: Easy PostgreSQL + Redis, simple deployment, good for monorepos
- **Cost**: ~$5-20/month
- **Best for**: Quick deployment with managed services

### Option 2: Render
- **Pros**: Free tier available, PostgreSQL included, easy setup
- **Cost**: Free tier or ~$7-25/month
- **Best for**: Budget-conscious deployments

### Option 3: AWS (Production Scale)
- **Pros**: Highly scalable, enterprise-grade
- **Cost**: ~$50-200/month (depending on scale)
- **Best for**: Large-scale production deployments

### Option 4: Hybrid (Recommended for Production)
- **Frontend**: Vercel or Netlify (free tier available)
- **Backend**: Railway or Render
- **Database**: Managed PostgreSQL (Railway, Supabase, or AWS RDS)
- **Redis**: Upstash or AWS ElastiCache

## Prerequisites

1. **Accounts Required**:
   - GitHub (for code repository)
   - Railway/Render (backend hosting)
   - Vercel/Netlify (frontend hosting)
   - PostgreSQL provider (Railway, Supabase, or AWS RDS)
   - Redis provider (Upstash, Railway, or AWS ElastiCache)
   - AWS Account (for SNS/SQS)
   - OpenAI API key
   - SendGrid account
   - Twilio account

2. **API Keys & Credentials**:
   - OpenAI API Key
   - AWS Access Key & Secret
   - SendGrid API Key
   - Twilio Account SID & Auth Token
   - Weather API keys (optional)

## Step-by-Step Deployment

### Phase 1: Database Setup

#### Option A: Railway PostgreSQL
1. Go to [Railway](https://railway.app)
2. Create new project → Add PostgreSQL
3. Copy the `DATABASE_URL` connection string

#### Option B: Supabase PostgreSQL
1. Go to [Supabase](https://supabase.com)
2. Create new project
3. Go to Settings → Database → Connection string
4. Copy the connection string (use connection pooling URL for production)

#### Option C: AWS RDS
1. Create RDS PostgreSQL instance
2. Configure security groups
3. Get connection string

### Phase 2: Redis Setup

#### Option A: Upstash (Recommended)
1. Go to [Upstash](https://upstash.com)
2. Create Redis database
3. Copy `REDIS_URL`

#### Option B: Railway Redis
1. Add Redis service in Railway
2. Copy connection URL

### Phase 3: Backend Deployment

#### Using Railway

1. **Connect Repository**:
   ```bash
   # Push code to GitHub first
   git push origin main
   ```

2. **Create Railway Project**:
   - Go to Railway dashboard
   - New Project → Deploy from GitHub
   - Select your repository
   - Add service → Select `backend` folder

3. **Configure Environment Variables**:
   ```env
   # Server
   PORT=3001
   NODE_ENV=production
   
   # Database
   DATABASE_URL=postgresql://user:pass@host:5432/dbname
   
   # JWT
   JWT_SECRET=your-super-secret-jwt-key-min-32-chars
   JWT_EXPIRES_IN=7d
   
   # OpenAI
   OPENAI_API_KEY=sk-...
   
   # AWS
   AWS_REGION=us-east-1
   AWS_ACCESS_KEY_ID=your-key
   AWS_SECRET_ACCESS_KEY=your-secret
   AWS_SNS_TOPIC_ARN=arn:aws:sns:...
   
   # Email
   SENDGRID_API_KEY=SG...
   SENDGRID_FROM_EMAIL=noreply@yourdomain.com
   
   # SMS
   TWILIO_ACCOUNT_SID=AC...
   TWILIO_AUTH_TOKEN=your-token
   TWILIO_PHONE_NUMBER=+1234567890
   
   # Redis
   REDIS_URL=redis://default:pass@host:6379
   
   # Weather APIs (optional)
   WEATHERAPI_API_KEY=your-key
   AVWX_API_KEY=your-key
   CHECKWX_API_KEY=your-key
   
   # Jobs
   ENABLE_JOB_SCHEDULER=true
   ```

4. **Configure Build Settings**:
   - Root Directory: `backend`
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`

5. **Run Database Migrations**:
   ```bash
   # Option 1: Add migration script to package.json
   "db:migrate:prod": "prisma migrate deploy"
   
   # Option 2: Run manually via Railway CLI
   railway run npm run db:migrate:prod
   ```

#### Using Render

1. **Create Web Service**:
   - New → Web Service
   - Connect GitHub repository
   - Select `backend` folder

2. **Configure**:
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
   - Environment: `Node`

3. **Add Environment Variables** (same as Railway)

4. **Add PostgreSQL Database**:
   - New → PostgreSQL
   - Copy `DATABASE_URL` to web service env vars

### Phase 4: Frontend Deployment

#### Using Vercel (Recommended)

1. **Connect Repository**:
   - Go to [Vercel](https://vercel.com)
   - Import Git Repository
   - Select your repository

2. **Configure Project**:
   - Root Directory: `frontend`
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`

3. **Environment Variables**:
   ```env
   VITE_API_BASE_URL=https://your-backend-url.railway.app
   ```

4. **Deploy**: Vercel will auto-deploy on every push

#### Using Netlify

1. **Connect Repository**:
   - Go to [Netlify](https://netlify.com)
   - Add new site → Import from Git
   - Select repository

2. **Build Settings**:
   - Base directory: `frontend`
   - Build command: `npm run build`
   - Publish directory: `frontend/dist`

3. **Environment Variables**:
   ```env
   VITE_API_BASE_URL=https://your-backend-url.railway.app
   ```

### Phase 5: Database Migrations

Run migrations after backend is deployed:

```bash
# Using Railway CLI
railway run --service backend npm run db:migrate:prod

# Or add to package.json and run via Railway dashboard
"db:migrate:prod": "prisma migrate deploy"
```

**Important**: Add this script to `backend/package.json`:
```json
{
  "scripts": {
    "db:migrate:prod": "prisma migrate deploy"
  }
}
```

### Phase 6: AWS SNS/SQS Setup

1. **Create SNS Topic**:
   ```bash
   aws sns create-topic --name flight-schedule-notifications
   ```
   - Copy the Topic ARN
   - Add to `AWS_SNS_TOPIC_ARN` env var

2. **Create SQS Queue** (optional, for async processing):
   ```bash
   aws sqs create-queue --queue-name flight-schedule-queue
   ```

3. **Configure IAM Permissions**:
   - Create IAM user with SNS/SQS permissions
   - Generate access keys
   - Add to backend environment variables

## Environment Variables Checklist

### Backend (Required)
- [ ] `DATABASE_URL`
- [ ] `JWT_SECRET` (generate: `openssl rand -base64 32`)
- [ ] `OPENAI_API_KEY`
- [ ] `REDIS_URL`
- [ ] `AWS_REGION`
- [ ] `AWS_ACCESS_KEY_ID`
- [ ] `AWS_SECRET_ACCESS_KEY`
- [ ] `AWS_SNS_TOPIC_ARN`
- [ ] `SENDGRID_API_KEY`
- [ ] `SENDGRID_FROM_EMAIL`
- [ ] `TWILIO_ACCOUNT_SID`
- [ ] `TWILIO_AUTH_TOKEN`
- [ ] `TWILIO_PHONE_NUMBER`
- [ ] `ENABLE_JOB_SCHEDULER=true`

### Backend (Optional)
- [ ] `WEATHERAPI_API_KEY`
- [ ] `AVWX_API_KEY`
- [ ] `CHECKWX_API_KEY`

### Frontend (Required)
- [ ] `VITE_API_BASE_URL` (your backend URL)

## Post-Deployment Checklist

### 1. Database Setup
- [ ] Run migrations: `npm run db:migrate:prod`
- [ ] Verify tables created
- [ ] (Optional) Seed initial data

### 2. Backend Verification
- [ ] Health check endpoint works
- [ ] Database connection successful
- [ ] Redis connection successful
- [ ] Job scheduler running
- [ ] API endpoints responding

### 3. Frontend Verification
- [ ] Frontend loads correctly
- [ ] API calls work (check browser console)
- [ ] Authentication works
- [ ] All pages load

### 4. External Services
- [ ] OpenAI API working
- [ ] SendGrid emails sending
- [ ] Twilio SMS working
- [ ] AWS SNS publishing

### 5. Monitoring
- [ ] Set up error tracking (Sentry, LogRocket)
- [ ] Configure uptime monitoring
- [ ] Set up log aggregation
- [ ] Configure alerts

## CI/CD Setup

### GitHub Actions Example

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Deploy to Railway
        run: |
          npm install -g @railway/cli
          railway up --service backend

  deploy-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.ORG_ID }}
          vercel-project-id: ${{ secrets.PROJECT_ID }}
          vercel-args: '--prod'
```

## Production Optimizations

### Backend

1. **Enable Compression**:
   ```typescript
   import compression from 'compression';
   app.use(compression());
   ```

2. **Add Rate Limiting**:
   ```typescript
   import rateLimit from 'express-rate-limit';
   app.use('/api/', rateLimit({ max: 100, windowMs: 15 * 60 * 1000 }));
   ```

3. **Enable CORS Properly**:
   ```typescript
   app.use(cors({
     origin: process.env.FRONTEND_URL || 'https://your-frontend.vercel.app',
     credentials: true
   }));
   ```

4. **Add Health Check**:
   ```typescript
   app.get('/health', async (req, res) => {
     const dbStatus = await prisma.$queryRaw`SELECT 1`;
     const redisStatus = await redis.ping();
     res.json({ 
       status: 'ok', 
       database: dbStatus ? 'connected' : 'disconnected',
       redis: redisStatus === 'PONG' ? 'connected' : 'disconnected'
     });
   });
   ```

### Frontend

1. **Optimize Build**:
   - Already configured in `vite.config.ts`
   - MUI is code-split
   - Assets are optimized

2. **Add Error Boundary**:
   ```typescript
   // Add React Error Boundary component
   ```

3. **Configure CDN**:
   - Vercel/Netlify automatically provides CDN

## Monitoring & Logging

### Recommended Tools

1. **Error Tracking**: Sentry
   ```bash
   npm install @sentry/node @sentry/react
   ```

2. **Logging**: Winston or Pino
   ```bash
   npm install winston
   ```

3. **Uptime Monitoring**: UptimeRobot, Pingdom

4. **Analytics**: Google Analytics, Plausible

## Scaling Considerations

### When to Scale

- **Database**: >1000 flights/day → Consider read replicas
- **Backend**: >100 concurrent users → Horizontal scaling
- **Redis**: >10k cache entries → Redis Cluster
- **Jobs**: >1000 flights → Separate job worker instances

### Scaling Strategies

1. **Horizontal Scaling**: Multiple backend instances
2. **Database Read Replicas**: For analytics queries
3. **CDN**: For static assets (already handled by Vercel/Netlify)
4. **Caching**: Redis for frequently accessed data
5. **Queue Workers**: Separate instances for background jobs

## Security Checklist

- [ ] Use HTTPS everywhere
- [ ] Set secure CORS origins
- [ ] Use strong JWT secrets (32+ chars)
- [ ] Enable rate limiting
- [ ] Sanitize all inputs
- [ ] Use parameterized queries (Prisma handles this)
- [ ] Keep dependencies updated
- [ ] Use environment variables (never commit secrets)
- [ ] Enable database SSL connections
- [ ] Configure firewall rules
- [ ] Set up DDoS protection
- [ ] Regular security audits

## Troubleshooting

### Common Issues

1. **Database Connection Failed**
   - Check `DATABASE_URL` format
   - Verify database is accessible
   - Check firewall rules

2. **CORS Errors**
   - Verify `FRONTEND_URL` in backend env vars
   - Check CORS configuration

3. **Build Failures**
   - Check Node.js version (18+)
   - Verify all dependencies install
   - Check build logs

4. **Job Scheduler Not Running**
   - Verify `ENABLE_JOB_SCHEDULER=true`
   - Check logs for errors
   - Verify cron syntax

## Cost Estimation

### Small Scale (<100 users)
- Railway Backend: $5/month
- Vercel Frontend: Free
- Supabase PostgreSQL: Free tier
- Upstash Redis: Free tier
- **Total: ~$5-10/month**

### Medium Scale (100-1000 users)
- Railway Backend: $20/month
- Vercel Frontend: $20/month
- Supabase PostgreSQL: $25/month
- Upstash Redis: $10/month
- AWS SNS/SQS: $5/month
- **Total: ~$80/month**

### Large Scale (1000+ users)
- AWS ECS/Fargate: $50-100/month
- AWS RDS: $50-100/month
- CloudFront: $20/month
- AWS ElastiCache: $30/month
- **Total: ~$150-250/month**

## Next Steps

1. **Set up staging environment** (same as production)
2. **Configure domain names** (custom domains)
3. **Set up SSL certificates** (automatic with Vercel/Railway)
4. **Configure backups** (database backups)
5. **Set up monitoring** (error tracking, uptime)
6. **Document runbooks** (operational procedures)

## Support

For deployment issues:
1. Check logs in Railway/Render dashboard
2. Verify environment variables
3. Test database connectivity
4. Check external service status
5. Review error tracking (Sentry)

