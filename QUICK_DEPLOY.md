# Quick Deployment Guide - Railway + Vercel

This is a simplified guide for deploying to Railway (backend) + Vercel (frontend).

## Prerequisites

1. GitHub account with your code pushed
2. Railway account (https://railway.app)
3. Vercel account (https://vercel.com)
4. All API keys ready (see DEPLOYMENT_GUIDE.md)

## Step 1: Deploy Backend to Railway (15 minutes)

### 1.1 Create Railway Project
1. Go to https://railway.app
2. Click "New Project"
3. Select "Deploy from GitHub repo"
4. Choose your repository
5. Click "Add Service" → Select `backend` folder

### 1.2 Add PostgreSQL Database
1. In Railway project, click "+ New"
2. Select "Database" → "PostgreSQL"
3. Railway will create a PostgreSQL instance
4. Copy the `DATABASE_URL` (click on the database → Variables tab)

### 1.3 Add Redis (Optional but Recommended)
1. Click "+ New" → "Database" → "Redis"
2. Copy the `REDIS_URL`

### 1.4 Configure Environment Variables
1. Click on your backend service
2. Go to "Variables" tab
3. Add all required variables (see below)

**Required Variables:**
```env
DATABASE_URL=<from PostgreSQL service>
REDIS_URL=<from Redis service>
JWT_SECRET=<generate with: openssl rand -base64 32>
NODE_ENV=production
PORT=3001
OPENAI_API_KEY=sk-...
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_SNS_TOPIC_ARN=arn:aws:sns:...
SENDGRID_API_KEY=SG...
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1234567890
ENABLE_JOB_SCHEDULER=true
```

### 1.5 Configure Build Settings
1. Go to "Settings" → "Build"
2. Set:
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Root Directory**: `backend`

### 1.6 Run Database Migrations
1. Go to backend service → "Deployments"
2. Click on latest deployment → "View Logs"
3. Open Railway CLI or use the web terminal:
   ```bash
   railway run npm run db:migrate:prod
   ```

### 1.7 Get Backend URL
1. Go to backend service → "Settings" → "Networking"
2. Generate a domain (e.g., `your-app.up.railway.app`)
3. Copy this URL - you'll need it for frontend

## Step 2: Deploy Frontend to Vercel (10 minutes)

### 2.1 Import Project
1. Go to https://vercel.com
2. Click "Add New" → "Project"
3. Import your GitHub repository
4. Configure:
   - **Framework Preset**: Vite
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

### 2.2 Add Environment Variable
1. Go to "Settings" → "Environment Variables"
2. Add:
   ```
   VITE_API_BASE_URL=https://your-backend.up.railway.app
   ```
   (Use the Railway backend URL from Step 1.7)

### 2.3 Deploy
1. Click "Deploy"
2. Vercel will build and deploy automatically
3. Your frontend will be live at `your-project.vercel.app`

## Step 3: Verify Deployment

### Backend Health Check
```bash
curl https://your-backend.up.railway.app/health
```

Should return:
```json
{"status":"ok"}
```

### Frontend
1. Visit your Vercel URL
2. Try logging in
3. Check browser console for errors

## Step 4: Set Up Custom Domains (Optional)

### Backend (Railway)
1. Go to backend service → Settings → Networking
2. Click "Generate Domain" or add custom domain
3. Update `VITE_API_BASE_URL` in Vercel with new domain

### Frontend (Vercel)
1. Go to project → Settings → Domains
2. Add your custom domain
3. Follow DNS setup instructions

## Troubleshooting

### Backend won't start
- Check Railway logs: Service → Deployments → View Logs
- Verify all environment variables are set
- Check database connection string format

### Frontend can't connect to backend
- Verify `VITE_API_BASE_URL` is correct
- Check CORS settings in backend
- Verify backend is running (check Railway logs)

### Database migration fails
- Ensure `DATABASE_URL` is correct
- Check database is accessible
- Run migrations manually via Railway CLI

## Next Steps

1. Set up monitoring (Sentry, LogRocket)
2. Configure backups (database backups)
3. Set up staging environment
4. Configure CI/CD (GitHub Actions)
5. Review DEPLOYMENT_GUIDE.md for advanced options

## Cost Estimate

- Railway Backend: $5/month (starter plan)
- Railway PostgreSQL: Included in plan
- Railway Redis: Included in plan
- Vercel Frontend: Free (hobby plan)
- **Total: ~$5/month** for small scale

For production scale, see DEPLOYMENT_GUIDE.md for cost breakdown.

