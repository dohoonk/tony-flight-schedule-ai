# Flight Schedule Pro - Weather Watch Task Breakdown

Generated from PRD v1.3 - Incremental Development Plan

## Phase 1: Backend Foundation ✅ (COMPLETED)
- [x] **Step 1.1**: Project setup - Initialize Node.js/TypeScript backend
- [x] **Step 1.2**: Database schema design with Prisma (PostgreSQL)
- [x] **Step 1.3**: Basic Express server with health check
- [x] **Step 1.4**: Environment configuration and .env.example

## Phase 2: Weather API Integration
- [ ] **Step 2.1**: METAR/TAF Service Integration
  - Create `services/weather/metar.service.ts`
  - Integrate AVWX or CheckWX API
  - Parse METAR data (ceiling, visibility, wind, thunderstorms)
  - Handle TAF forecasts
  - Test with sample airport codes
  
- [ ] **Step 2.2**: OpenWeatherMap OneCall Integration
  - Create `services/weather/openweather.service.ts`
  - Fetch weather for lat/lon coordinates
  - Extract temperature, dewpoint, cloud cover, visibility
  - Implement coordinate-hour caching (TTL 90 min)
  - Test with sample coordinates

- [ ] **Step 2.3**: Corridor Ceiling Estimation
  - Create `services/weather/ceiling-estimator.ts`
  - Implement FAA formula: `(Temp_C - Dewpoint_C) * 400`
  - Handle edge cases (negative values, missing data)
  - Unit tests for calculation accuracy

- [ ] **Step 2.4**: Weather Service Integration Test
  - Create test script to fetch weather for sample flight
  - Test departure (METAR), corridor (OWM), arrival (METAR)
  - Verify ceiling estimation works correctly
  - Commit: "Step 2: Weather API integration complete"

## Phase 3: Weather Evaluation Engine
- [ ] **Step 3.1**: Safety Minimums Logic
  - Create `services/weather/safety-minimums.ts`
  - Implement training level rules:
    - Student Pilot: Vis > 5sm, Wind < 10kt, Ceiling >= 3000ft
    - Private Pilot: Vis > 3sm, Ceiling > 1000ft
    - Instrument Rated: IMC OK, no thunderstorms/icing
  - Hard block conditions (thunderstorms, icing)
  - Unit tests for each training level

- [ ] **Step 3.2**: Risk Scoring System
  - Create `services/weather/risk-scorer.ts`
  - Score each segment (departure, corridor points, arrival) 0-100
  - Overall score = max(segment scores)
  - Risk tiers: 0-25 (Safe), 26-60 (Caution), 61+ (High Risk)
  - Unit tests for scoring logic

- [ ] **Step 3.3**: Weather Evaluation Service
  - Create `services/weather/evaluation.service.ts`
  - Orchestrate: fetch weather → estimate ceiling → apply minimums → score risk
  - Handle 24-hour evaluation window
  - Idempotent evaluation (prevent duplicate processing)
  - Integration test with sample flight data

- [ ] **Step 3.4**: Weather Evaluation Test
  - Test with various weather scenarios
  - Verify risk scoring accuracy
  - Test edge cases (missing data, API failures)
  - Commit: "Step 3: Weather evaluation engine complete"

## Phase 4: Database & Data Models
- [ ] **Step 4.1**: Database Migration
  - Run Prisma migration: `npm run db:migrate`
  - Verify all tables created correctly
  - Test database connection

- [ ] **Step 4.2**: Seed Data Script
  - Create `prisma/seed.ts`
  - Seed sample students (all training levels)
  - Seed sample instructors with availability
  - Seed sample flights with routes
  - Run seed and verify data

- [ ] **Step 4.3**: Route Segment Generation
  - Create `services/routes/route-generator.ts`
  - Generate 5-15 waypoints along flight corridor
  - Store in `route_segments` table
  - Test with sample departure/arrival coordinates

- [ ] **Step 4.4**: Database Test
  - Test CRUD operations for all models
  - Test relationships and cascades
  - Commit: "Step 4: Database setup and seed data complete"

## Phase 5: Background Job System
- [ ] **Step 5.1**: Weather Monitoring Job
  - Create `jobs/weather-monitor.job.ts`
  - Query flights in 24-hour window
  - Process each flight through evaluation service
  - Store weather snapshots in database
  - Update flight risk scores

- [ ] **Step 5.2**: Conflict Detection
  - Create `services/conflicts/detector.ts`
  - Detect high-risk flights (score >= 61)
  - Apply escalation logic based on time before flight
  - Mark flights for rescheduling workflow

- [ ] **Step 5.3**: Job Scheduler
  - Set up hourly job execution
  - Add manual trigger endpoint
  - Implement job logging and error handling
  - Test job execution

- [ ] **Step 5.4**: Background Job Test
  - Run job manually with test data
  - Verify weather snapshots created
  - Verify risk scores updated
  - Commit: "Step 5: Background weather monitoring complete"

## Phase 6: PubSub Messaging (AWS SNS/SQS)
- [ ] **Step 6.1**: AWS SNS Setup
  - Create `services/messaging/sns.service.ts`
  - Configure SNS client with AWS SDK
  - Create topic for flight events
  - Test topic creation and publishing

- [ ] **Step 6.2**: Event Publishing
  - Create `services/messaging/event-publisher.ts`
  - Implement events:
    - `flights.risk.updated`
    - `flights.conflict.created`
    - `reschedule.options.ready`
    - `reschedule.confirmed`
  - Publish events from weather job and API endpoints

- [ ] **Step 6.3**: PubSub Integration Test
  - Publish test events
  - Verify events appear in SNS
  - Test error handling
  - Commit: "Step 6: PubSub messaging setup complete"

## Phase 7: AI Rescheduling Service
- [ ] **Step 7.1**: OpenAI Integration
  - Create `services/ai/openai.service.ts`
  - Configure OpenAI client
  - Create prompt templates for rescheduling

- [ ] **Step 7.2**: Reschedule Option Generator
  - Create `services/rescheduling/ai-generator.ts`
  - Query instructor availability
  - Generate 3 candidate reschedule times
  - Consider training level requirements
  - Check weather minimums at new times
  - Use AI to provide reasoning for each option

- [ ] **Step 7.3**: Reschedule Service
  - Create `services/rescheduling/reschedule.service.ts`
  - Store reschedule options in database
  - Handle operator confirmation
  - Update flight schedule
  - Trigger notifications

- [ ] **Step 7.4**: AI Rescheduling Test
  - Test with sample high-risk flight
  - Verify 3 valid options generated
  - Test confirmation workflow
  - Commit: "Step 7: AI rescheduling service complete"

## Phase 8: Notification System
- [ ] **Step 8.1**: Email Service (SendGrid)
  - Create `services/notifications/email.service.ts`
  - Configure SendGrid client
  - Create email templates
  - Send test emails

- [ ] **Step 8.2**: SMS Service (Twilio)
  - Create `services/notifications/sms.service.ts`
  - Configure Twilio client
  - Send test SMS

- [ ] **Step 8.3**: Notification Orchestrator
  - Create `services/notifications/orchestrator.ts`
  - Implement escalation logic:
    - > 24h: Dashboard only
    - 12-24h: Notify student + instructor, generate options
    - < 12h: Urgent notification
    - < 2h: Auto-cancel (unless override)
  - Log all notifications in database

- [ ] **Step 8.4**: Notification Test
  - Test email sending
  - Test SMS sending
  - Test escalation logic
  - Commit: "Step 8: Notification system complete"

## Phase 9: REST API Endpoints
- [ ] **Step 9.1**: Authentication Middleware
  - Create `api/middleware/auth.ts`
  - JWT token validation
  - Role-based access control
  - Test authentication

- [ ] **Step 9.2**: Flight Endpoints
  - `GET /api/flights` - List flights (with filters)
  - `GET /api/flights/:id` - Get flight details
  - `POST /api/flights` - Create flight
  - `PUT /api/flights/:id` - Update flight
  - `DELETE /api/flights/:id` - Cancel flight
  - Test all endpoints

- [ ] **Step 9.3**: Weather Endpoints
  - `GET /api/flights/:id/weather` - Get current weather evaluation
  - `POST /api/flights/:id/weather/refresh` - Manual weather refresh
  - Test endpoints

- [ ] **Step 9.4**: Reschedule Endpoints
  - `GET /api/flights/:id/reschedule-options` - Get AI suggestions
  - `POST /api/flights/:id/reschedule/confirm` - Confirm reschedule
  - Test endpoints

- [ ] **Step 9.5**: API Integration Test
  - Test all endpoints with Postman/curl
  - Verify stateless behavior
  - Test error handling
  - Commit: "Step 9: REST API endpoints complete"

## Phase 10: Frontend Dashboard
- [ ] **Step 10.1**: React Project Setup
  - Initialize React + TypeScript project
  - Configure build tools (Vite/Webpack)
  - Set up routing
  - Install UI library (Material-UI or Tailwind)

- [ ] **Step 10.2**: API Client
  - Create `services/api/client.ts`
  - Configure axios with JWT auth
  - Create API service functions
  - Test API connection

- [ ] **Step 10.3**: Dashboard Layout
  - Create main dashboard page
  - Flight list component
  - Risk indicator components
  - Navigation structure
  - Test layout

- [ ] **Step 10.4**: Flight List & Details
  - Display flights with status and risk levels
  - Filter and sort functionality
  - Flight detail modal/page
  - Test UI

- [ ] **Step 10.5**: Real-time Updates (PubSub Client)
  - Set up WebSocket or SNS subscription client
  - Listen for `flights.risk.updated` events
  - Update UI in real-time
  - Test real-time updates

- [ ] **Step 10.6**: Reschedule UI
  - Display reschedule options
  - Show AI reasoning
  - Confirmation workflow
  - Test reschedule flow

- [ ] **Step 10.7**: Frontend Test
  - Manual testing of all UI flows
  - Test real-time updates
  - Test responsive design
  - Commit: "Step 10: Frontend dashboard complete"

## Phase 11: Testing & Documentation
- [ ] **Step 11.1**: Unit Tests
  - Test weather services
  - Test evaluation logic
  - Test risk scoring
  - Achieve >80% coverage

- [ ] **Step 11.2**: Integration Tests
  - Test API endpoints
  - Test background jobs
  - Test notification flows

- [ ] **Step 11.3**: End-to-End Test
  - Full workflow: Create flight → Weather conflict → AI reschedule → Confirm
  - Verify all components work together

- [ ] **Step 11.4**: Documentation
  - Update README with setup instructions
  - API documentation
  - Environment variables guide
  - Deployment guide

- [ ] **Step 11.5**: Final Commit
  - Commit: "Step 11: Testing and documentation complete"

## Testing Checklist (from PRD)
- [ ] Weather API Integration: Returns valid JSON for each location
- [ ] Safety Logic: Correctly flags unsafe conditions by training level
- [ ] AI Output: Generates at least 3 valid reschedule options
- [ ] Notification: Emails and in-app alerts sent successfully
- [ ] Dashboard: Displays live alerts and accurate flight statuses
- [ ] Database: Reschedules logged and tracked correctly
- [ ] Scheduler: Background weather monitoring runs hourly

## Success Criteria (from PRD)
- [ ] Dashboard updates within < 2 seconds of weather change
- [ ] At least 3 valid reschedule options generated when required
- [ ] No duplicate or spam notifications
- [ ] Accurate and transparent safety evaluation logic
- [ ] API is stateless and client-agnostic

