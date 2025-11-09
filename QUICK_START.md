# Quick Start Guide

## Environment Setup Complete ✅

Minimal working `.env` files have been created for local testing.

### What's Configured

**Backend (`backend/.env`):**
- ✅ Server port: 3001
- ✅ JWT secret: Auto-generated secure key
- ✅ Database URL: `postgresql://postgres:postgres@localhost:5432/flight_schedule`
- ⚠️ OpenAI API key: Placeholder (add your key for reschedule features)
- ⚠️ Weather API keys: Placeholders (add your keys for weather evaluation)

**Frontend (`frontend/.env`):**
- ✅ API base URL: `http://localhost:3001`

### Next Steps

1. **Update Database URL** (if different):
   ```bash
   # Edit backend/.env and update DATABASE_URL with your PostgreSQL credentials
   # Format: postgresql://username:password@host:port/database?schema=public
   ```

2. **Add API Keys** (when ready):
   ```bash
   # Edit backend/.env and replace placeholders:
   OPENAI_API_KEY=sk-your-actual-key-here
   OPENWEATHERMAP_API_KEY=your-actual-key-here
   AVWX_API_KEY=your-actual-key-here
   ```

3. **Set up PostgreSQL Database**:
   ```bash
   # Create database
   createdb flight_schedule
   
   # Or using psql:
   psql -U postgres -c "CREATE DATABASE flight_schedule;"
   
   # Run migrations
   cd backend
   npx prisma migrate dev
   npx prisma generate
   ```

4. **Start Redis** (optional, for caching):
   ```bash
   # Using Docker:
   docker run -d -p 6379:6379 redis
   
   # Or using Homebrew (macOS):
   brew services start redis
   ```

### Testing Without All Services

You can test the application with minimal setup:

- ✅ **Basic API**: Works (needs database)
- ✅ **Authentication**: Works (JWT secret configured)
- ⚠️ **Weather Evaluation**: Needs weather API keys
- ⚠️ **AI Rescheduling**: Needs OpenAI API key
- ⚠️ **Notifications**: Optional (SendGrid/Twilio)
- ⚠️ **PubSub**: Optional (AWS SNS)

### Start the Application

1. **Start Backend**:
   ```bash
   cd backend
   npm run dev
   ```

2. **Start Frontend** (in another terminal):
   ```bash
   cd frontend
   npm run dev
   ```

3. **Get JWT Token**:
   ```bash
   cd backend
   npm run test:auth
   # Copy one of the generated tokens
   ```

4. **Open Frontend**:
   - Go to http://localhost:3000
   - Click "Set Token" and paste your JWT token
   - Start testing!

### Troubleshooting

**Database Connection Error:**
- Make sure PostgreSQL is running
- Update `DATABASE_URL` in `backend/.env` with correct credentials
- Create the database: `createdb flight_schedule`

**Weather API Errors:**
- Add your OpenWeatherMap and AVWX API keys to `backend/.env`
- Weather evaluation won't work without these keys

**OpenAI Errors:**
- Add your OpenAI API key to `backend/.env`
- Reschedule options won't generate without this key

**Redis Connection Error:**
- Install and start Redis, or
- The app will work without Redis (caching disabled)

