#!/bin/bash

# Vercel Deployment Script for Flight Schedule Pro Frontend

echo "🚀 Deploying Flight Schedule Pro Frontend to Vercel..."
echo ""

# Check if logged in
if ! vercel whoami &> /dev/null; then
    echo "❌ Not logged in to Vercel"
    echo "Please run: vercel login"
    exit 1
fi

echo "✅ Logged in to Vercel"
echo ""

# Check if backend URL is provided
if [ -z "$BACKEND_URL" ]; then
    echo "⚠️  BACKEND_URL not set"
    echo ""
    echo "You need to set your backend URL before deploying."
    echo "Example: export BACKEND_URL=https://your-backend.railway.app"
    echo ""
    read -p "Enter your backend URL (or press Enter to skip): " BACKEND_URL
fi

# Deploy from root directory (Vercel will use vercel.json)
echo "📦 Deploying to Vercel..."
echo ""

if [ -n "$BACKEND_URL" ]; then
    echo "Setting environment variable: VITE_API_BASE_URL=$BACKEND_URL"
    vercel env add VITE_API_BASE_URL production <<< "$BACKEND_URL" 2>/dev/null || \
    vercel env rm VITE_API_BASE_URL production --yes 2>/dev/null && \
    vercel env add VITE_API_BASE_URL production <<< "$BACKEND_URL"
    echo ""
fi

# Deploy to production
echo "🚀 Deploying to production..."
vercel --prod --yes

echo ""
echo "✅ Deployment complete!"
echo ""
echo "Next steps:"
echo "1. Visit your Vercel dashboard to get your deployment URL"
echo "2. Update your backend CORS settings to allow your Vercel URL"
echo "3. Test your deployment"

