# Deploying to Vercel - Step by Step

## Quick Deploy via Vercel CLI

### Step 1: Login to Vercel
```bash
vercel login
```

### Step 2: Deploy from Project Root
```bash
# Make sure you're in the project root
cd "/Users/dohoonkim/GauntletAI/Flight Schedule"

# Deploy (will prompt for configuration)
vercel
```

### Step 3: Follow Prompts
- **Set up and deploy?** → Yes
- **Which scope?** → Select your account
- **Link to existing project?** → No (first time) or Yes (if updating)
- **Project name?** → `flight-schedule-pro` (or your choice)
- **Directory?** → `./frontend`
- **Override settings?** → No (we have vercel.json)

### Step 4: Set Environment Variable
After first deploy, set the backend API URL:

```bash
# If you have a backend URL already
vercel env add VITE_API_BASE_URL production
# Enter: https://your-backend-url.railway.app (or your backend URL)

# Or set it via Vercel dashboard:
# 1. Go to your project on vercel.com
# 2. Settings → Environment Variables
# 3. Add: VITE_API_BASE_URL = https://your-backend-url
```

### Step 5: Redeploy with Environment Variable
```bash
vercel --prod
```

## Deploy via Vercel Dashboard (Alternative)

### Step 1: Push to GitHub
```bash
git add .
git commit -m "Prepare for Vercel deployment"
git push origin main
```

### Step 2: Import to Vercel
1. Go to https://vercel.com
2. Click "Add New" → "Project"
3. Import your GitHub repository
4. Configure:
   - **Framework Preset**: Vite
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`

### Step 3: Add Environment Variable
1. Go to "Settings" → "Environment Variables"
2. Add:
   - **Name**: `VITE_API_BASE_URL`
   - **Value**: `https://your-backend-url.railway.app` (or your backend URL)
   - **Environment**: Production, Preview, Development

### Step 4: Deploy
Click "Deploy" - Vercel will build and deploy automatically!

## Important Notes

### Backend URL
You need to deploy the backend first (Railway, Render, etc.) to get the backend URL.

If backend is not ready yet:
- Use a placeholder: `https://api.example.com`
- Update later in Vercel dashboard
- Redeploy after updating

### Local Development
For local dev, create `frontend/.env.local`:
```env
VITE_API_BASE_URL=http://localhost:3001
```

## Troubleshooting

### Build Fails
- Check Node.js version (needs 18+)
- Verify all dependencies in package.json
- Check build logs in Vercel dashboard

### API Calls Fail
- Verify `VITE_API_BASE_URL` is set correctly
- Check backend CORS settings
- Verify backend is running and accessible

### Routing Issues
- Vercel.json already configured for SPA routing
- All routes should redirect to index.html

## Next Steps After Deployment

1. **Get your Vercel URL**: `https://your-project.vercel.app`
2. **Update backend CORS**: Add Vercel URL to allowed origins
3. **Set up custom domain** (optional)
4. **Configure monitoring** (optional)
