# Environment Variables Setup Guide

This guide will help you set up all required environment variables for the Flight Schedule Pro application.

## Backend Environment Variables

Create a `.env` file in the `backend/` directory with the following variables:

### Required for Basic Functionality

```bash
# Server Configuration
PORT=3001
NODE_ENV=development

# Database (PostgreSQL)
DATABASE_URL=postgresql://username:password@localhost:5432/flight_schedule?schema=public

# JWT Authentication
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# OpenAI (for AI rescheduling)
OPENAI_API_KEY=sk-your-openai-api-key-here
```

### Weather APIs (Required for Weather Evaluation)

```bash
# OpenWeatherMap (for en-route weather)
OPENWEATHERMAP_API_KEY=your-openweathermap-api-key

# AVWX (for METAR/TAF at airports)
AVWX_API_KEY=your-avwx-api-key

# Alternative: CheckWX (if not using AVWX)
CHECKWX_API_KEY=your-checkwx-api-key
```

### Optional Services (Can be added later)

```bash
# Redis (for caching - defaults to localhost:6379)
REDIS_URL=redis://localhost:6379

# AWS SNS (for PubSub messaging)
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:flight-events

# SendGrid (for email notifications)
SENDGRID_API_KEY=SG.your-sendgrid-api-key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com

# Twilio (for SMS notifications)
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=+1234567890
```

## Frontend Environment Variables

Create a `.env` file in the `frontend/` directory:

```bash
# API Base URL (defaults to http://localhost:3001)
VITE_API_BASE_URL=http://localhost:3001
```

## Quick Setup for Testing

### Minimum Required for Manual Testing

For basic manual testing, you need:

1. **Database** - PostgreSQL connection
2. **JWT Secret** - Any random string (for token generation)
3. **OpenAI API Key** - For reschedule options (can test without it, but reschedule won't work)
4. **Weather APIs** - At least one (OpenWeatherMap or AVWX)

### Step-by-Step Setup

1. **Create backend/.env:**
```bash
cd backend
cat > .env << EOF
PORT=3001
NODE_ENV=development
DATABASE_URL=postgresql://postgres:password@localhost:5432/flight_schedule
JWT_SECRET=dev-secret-key-change-in-production
JWT_EXPIRES_IN=7d
OPENAI_API_KEY=sk-your-key-here
OPENWEATHERMAP_API_KEY=your-key-here
AVWX_API_KEY=your-key-here
REDIS_URL=redis://localhost:6379
EOF
```

2. **Create frontend/.env:**
```bash
cd frontend
cat > .env << EOF
VITE_API_BASE_URL=http://localhost:3001
EOF
```

## Getting API Keys

### OpenAI
- Sign up at https://platform.openai.com/
- Go to API Keys section
- Create a new secret key

### OpenWeatherMap
- Sign up at https://openweathermap.org/api
- Get your API key from the dashboard
- Free tier: 1,000 calls/day

### AVWX
- Sign up at https://avwx.rest/
- Get your API key from the dashboard
- Free tier: 1,000 calls/month

### CheckWX (Alternative to AVWX)
- Sign up at https://www.checkwxapi.com/
- Get your API key from the dashboard

## Testing Without All Services

You can test the application with minimal setup:

- **Without Redis**: App will work, but weather caching won't be available
- **Without AWS SNS**: App will work, but PubSub events won't be published
- **Without SendGrid/Twilio**: App will work, but notifications won't be sent
- **Without OpenAI**: App will work, but AI reschedule options won't be generated
- **Without Weather APIs**: App will work, but weather evaluation won't function

## Verification

After setting up your `.env` files, verify:

1. **Backend**: Run `cd backend && npm run build` - should compile without errors
2. **Frontend**: Run `cd frontend && npm run build` - should compile without errors
3. **Database**: Run `cd backend && npm run test:db` - should connect successfully

## Security Notes

- Never commit `.env` files to git (they're in .gitignore)
- Use strong, random values for `JWT_SECRET` in production
- Rotate API keys regularly
- Use environment-specific values for production vs development

