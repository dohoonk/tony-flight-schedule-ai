# Flight Schedule Pro - Weather Watch & AI Rescheduling

A production-ready, event-driven system for automated weather monitoring and AI-powered rescheduling of flight lessons. The system continuously evaluates weather conditions against pilot training-level safety minimums and provides intelligent rescheduling recommendations.

## Table of Contents

- [Overview](#overview)
- [System Architecture](#system-architecture)
- [Data Model](#data-model)
- [Design Decisions](#design-decisions)
- [Tradeoffs & Considerations](#tradeoffs--considerations)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Key Features](#key-features)
- [API Documentation](#api-documentation)
- [Development Workflow](#development-workflow)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)

---

## Overview

Flight Schedule Pro automates the complex process of monitoring weather conditions for flight lessons, evaluating safety risks based on pilot certification levels, and generating intelligent rescheduling options. The system integrates multiple weather data sources, applies aviation safety rules, and uses AI to suggest optimal alternative flight times.

### Core Capabilities

- **Real-time Weather Monitoring**: Continuous evaluation of weather conditions at departure, arrival, and along flight corridors
- **Risk Assessment**: Training-level-specific safety minimums with automated risk scoring (0-100)
- **AI-Powered Rescheduling**: Context-aware suggestions considering instructor availability, weather patterns, and student requirements
- **Event-Driven Notifications**: Automatic email/SMS alerts when high-risk conditions are detected
- **Comprehensive Analytics**: Detailed metrics on bookings, weather conflicts, and rescheduling patterns

---

## System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend Layer                        │
│  React + TypeScript + Material UI                           │
│  - Real-time dashboard with live updates                    │
│  - Role-based access (Student/Instructor/Admin)            │
│  - Weather visualization and analytics                      │
└───────────────────────┬─────────────────────────────────────┘
                        │ HTTPS/REST API
┌───────────────────────▼─────────────────────────────────────┐
│                      Backend API Layer                       │
│  Express.js + TypeScript                                    │
│  - JWT authentication                                        │
│  - RESTful API endpoints                                    │
│  - Request validation & error handling                      │
└───────────────────────┬─────────────────────────────────────┘
                        │
        ┌───────────────┼───────────────┐
        │               │               │
┌───────▼──────┐ ┌──────▼──────┐ ┌─────▼──────┐
│   Service    │ │   Service    │ │  Service   │
│    Layer     │ │    Layer     │ │   Layer    │
│              │ │              │ │            │
│ - Weather    │ │ - Reschedule │ │ - Auth     │
│ - Analytics  │ │ - AI         │ │ - Notify   │
│ - Conflicts  │ │ - Routes     │ │ - Cache    │
└───────┬──────┘ └──────┬───────┘ └─────┬──────┘
        │               │               │
        └───────────────┼───────────────┘
                        │
┌───────────────────────▼─────────────────────────────────────┐
│                    Data & External Services                  │
│  PostgreSQL │ Redis │ AWS SNS/SQS │ OpenAI │ Weather APIs  │
└─────────────────────────────────────────────────────────────┘
```

### Event-Driven Flow

The system follows an **event-driven architecture** with asynchronous processing:

1. **Flight Creation** → Triggers immediate weather evaluation
2. **Weather Evaluation** → Publishes risk update events
3. **High-Risk Detection** → Triggers notification workflow
4. **Reschedule Generation** → AI analyzes and suggests options
5. **Reschedule Confirmation** → Updates flight and triggers re-evaluation

### Background Jobs

- **Hourly Weather Monitor**: Re-evaluates all flights within 7-day window
- **Conflict Detector**: Identifies and escalates high-risk flights
- **Analytics Aggregator**: Processes metrics for dashboard display

---

## Data Model

### Core Entities

#### User & Authentication
- **User**: Unified authentication model with role-based access (STUDENT, INSTRUCTOR, ADMIN)
- **Student**: Pilot profile with training level (STUDENT_PILOT, PRIVATE_PILOT, INSTRUMENT_RATED)
- **Instructor**: Flight instructor with availability windows

**Design Choice**: Single `User` table with optional relations to `Student`/`Instructor` enables flexible authentication while maintaining separate business logic entities.

#### Flight Management
- **Flight**: Core scheduling entity with departure/arrival locations, scheduled date, and current risk assessment
- **RouteSegment**: Waypoints along flight path for corridor weather sampling (5-15 segments per flight)
- **AvailabilityWindow**: Instructor working hours (recurring or specific dates)

**Design Choice**: Separate `RouteSegment` table allows flexible route modeling and efficient corridor weather sampling without storing complex geometries.

#### Weather & Risk Assessment
- **WeatherSnapshot**: Historical weather data per location (departure, arrival, corridor waypoints)
  - Stores both METAR data (airports) and WeatherAPI.com data (corridors)
  - Includes calculated risk scores and safety minimum violations
  - Timestamped for trend analysis

**Design Choice**: Immutable snapshots preserve historical weather data for analytics and audit trails, enabling time-series analysis of weather patterns.

#### Rescheduling
- **Reschedule**: AI-generated rescheduling options with reasoning
  - Stores 3 suggested alternative dates
  - Tracks confirmation workflow (pending → confirmed/rejected)
  - Links to original flight for audit trail

**Design Choice**: Separate reschedule entity allows multiple reschedule attempts per flight and maintains complete history of suggestions.

#### Notifications & Analytics
- **Notification**: Audit trail of all notifications (email, SMS, in-app)
  - Tracks delivery status and metadata
  - Enables notification analytics and debugging

### Database Indexing Strategy

**Performance Optimizations**:
- Composite indexes on `(flightId, createdAt)` for efficient latest snapshot queries
- Indexes on `scheduledDate` and `status` for flight filtering
- Indexes on `recipientId` and `sentAt` for notification queries

**Tradeoff**: Additional indexes increase write overhead but significantly improve read performance for dashboard queries.

---

## Design Decisions

### 1. Unified User Model for Authentication

**Decision**: Single `User` table with optional `studentId`/`instructorId` relations.

**Rationale**:
- Simplifies authentication flow (one login endpoint)
- Enables role-based access control at the database level
- Supports future multi-role users (e.g., instructor who is also a student)
- Reduces authentication complexity

**Alternative Considered**: Separate authentication tables per role (rejected due to complexity and code duplication)

### 2. Immutable Weather Snapshots

**Decision**: Store complete weather snapshots for each evaluation rather than updating a single record.

**Rationale**:
- Enables historical analysis and trend tracking
- Supports audit trails for safety compliance
- Allows comparison of weather changes over time
- Simplifies analytics queries (no complex time-window calculations)

**Tradeoff**: Increased storage requirements, but enables powerful analytics capabilities.

### 3. Corridor Weather Sampling

**Decision**: Sample weather at 5-15 waypoints along flight path rather than single midpoint.

**Rationale**:
- Provides comprehensive risk assessment for entire route
- Catches localized weather hazards (e.g., mountain passes, coastal fog)
- More accurate risk scoring (uses maximum segment risk as overall score)
- Aligns with aviation best practices

**Tradeoff**: More API calls and processing time, but significantly improves safety assessment accuracy.

### 4. Training-Level-Specific Safety Minimums

**Decision**: Hard-coded safety rules per training level rather than configurable database values.

**Rationale**:
- Safety-critical rules should be version-controlled
- Prevents accidental misconfiguration
- Enables code review of safety logic
- Type-safe implementation with TypeScript enums

**Tradeoff**: Requires code changes for rule updates, but ensures safety rules are auditable and consistent.

### 5. AI-Powered Rescheduling with Human Approval

**Decision**: AI generates suggestions, but human (instructor/operator) must confirm.

**Rationale**:
- Safety-critical decisions require human oversight
- AI may not consider all contextual factors
- Provides accountability and audit trail
- Allows instructor judgment for edge cases

**Tradeoff**: Adds workflow step, but ensures safety and compliance.

### 6. 7-Day Weather Evaluation Window

**Decision**: Only evaluate weather for flights within 7 days.

**Rationale**:
- Weather forecasts beyond 7 days are unreliable
- Reduces unnecessary API calls and processing
- Focuses resources on imminent flights
- Aligns with aviation weather forecast accuracy

**Tradeoff**: Flights beyond 7 days won't have risk scores, but this is acceptable as weather data isn't reliable that far out.

### 7. Event-Driven Notifications

**Decision**: Send notifications only when risk transitions to HIGH_RISK, not on every evaluation.

**Rationale**:
- Reduces notification fatigue
- Only alerts when action is required
- More efficient resource usage
- Better user experience

**Tradeoff**: Users won't see intermediate risk changes, but this prevents spam and focuses attention on critical issues.

### 8. Maximum Segment Risk as Overall Score

**Decision**: Overall flight risk score = maximum of all segment scores (departure, corridor, arrival).

**Rationale**:
- Conservative safety approach (worst-case scenario)
- Aligns with aviation safety principles
- Simple, understandable logic
- Prevents averaging from masking dangerous conditions

**Tradeoff**: May overstate risk if only one segment is problematic, but errs on the side of caution.

### 9. Material UI for Frontend

**Decision**: Use Material UI component library instead of custom CSS or other frameworks.

**Rationale**:
- Rapid development with pre-built components
- Consistent design system
- Accessibility built-in
- Large community and documentation
- Professional appearance out-of-the-box

**Tradeoff**: Less customization flexibility, but significantly faster development and better UX.

### 10. TypeScript Throughout

**Decision**: Use TypeScript for both frontend and backend.

**Rationale**:
- Type safety catches errors at compile time
- Better IDE support and autocomplete
- Self-documenting code with types
- Easier refactoring and maintenance
- Reduces runtime errors

**Tradeoff**: Slightly more verbose code, but significantly improves code quality and developer experience.

---

## Tradeoffs & Considerations

### Performance vs. Accuracy

**Weather API Calls**: 
- **Challenge**: Multiple API calls per flight (departure METAR, corridor waypoints, arrival METAR)
- **Solution**: 
  - Coordinate-hour caching (90-minute TTL) for corridor weather
  - Batch processing for hourly evaluations
  - Async processing to avoid blocking requests
- **Tradeoff**: Slight delay in initial evaluation vs. reduced API costs

### Storage vs. Analytics

**Weather Snapshots**:
- **Challenge**: Storing complete snapshots for every evaluation increases database size
- **Solution**: 
  - Immutable snapshots enable powerful analytics
  - Can archive old snapshots if needed
  - PostgreSQL handles large datasets efficiently
- **Tradeoff**: Higher storage costs vs. rich historical analysis capabilities

### Real-time vs. Reliability

**Event Publishing**:
- **Challenge**: Real-time updates require reliable messaging infrastructure
- **Solution**: 
  - AWS SNS/SQS provides guaranteed delivery
  - Graceful degradation if messaging fails (notifications still work)
  - Frontend polling fallback for critical updates
- **Tradeoff**: Additional infrastructure complexity vs. better user experience

### AI Cost vs. Quality

**Reschedule Generation**:
- **Challenge**: OpenAI API calls are expensive for complex reasoning
- **Solution**:
- Only generate reschedules for high-risk flights (score ≥ 61)
- Cache common scenarios
- Use efficient prompt engineering
- Consider local LLM for simple cases (future enhancement)
- **Tradeoff**: Higher costs for better suggestions vs. simpler rule-based alternatives

### Security vs. Usability

**Authentication**:
- **Challenge**: JWT tokens provide stateless auth but require careful token management
- **Solution**:
- Secure token storage (httpOnly cookies in production)
- Token refresh mechanism
- Role-based access control at API level
- **Tradeoff**: More complex auth flow vs. scalable, stateless architecture

### Flexibility vs. Safety

**Safety Rules**:
- **Challenge**: Hard-coded safety minimums are less flexible but more secure
- **Solution**:
- Code review required for rule changes
- Version control tracks all safety logic changes
- Type-safe enums prevent invalid configurations
- **Tradeoff**: Requires code deployment for rule updates vs. preventing dangerous misconfigurations

---

## Tech Stack

### Backend

| Technology | Purpose | Version |
|------------|---------|---------|
| **Node.js** | Runtime | 18+ |
| **TypeScript** | Language | 5.3+ |
| **Express.js** | Web Framework | 4.18+ |
| **PostgreSQL** | Database | 14+ |
| **Prisma** | ORM | 5.7+ |
| **OpenAI API** | AI Reasoning | 4.20+ |
| **SendGrid** | Email Notifications | 8.1+ |
| **Twilio** | SMS Notifications | 4.19+ |
| **AWS SDK** | SNS/SQS Messaging | 3.490+ |
| **node-cron** | Background Jobs | 3.0+ |
| **Redis** | Caching | 4.6+ |

### Frontend

| Technology | Purpose | Version |
|------------|---------|---------|
| **React** | UI Framework | 18+ |
| **TypeScript** | Language | 5.3+ |
| **Vite** | Build Tool | Latest |
| **Material UI** | Component Library | 6.4+ |
| **React Router** | Routing | 6+ |
| **Axios** | HTTP Client | 1.6+ |
| **date-fns** | Date Utilities | 4+ |

### Weather APIs

- **AVWX API**: METAR/TAF data for airports
- **WeatherAPI.com**: Corridor weather conditions and visibility/wind data
- **Fallback Strategy**: WeatherAPI.com used when METAR unavailable (e.g., small airports)

### Infrastructure

- **Database**: PostgreSQL (managed or self-hosted)
- **Cache**: Redis (optional, for performance)
- **Messaging**: AWS SNS/SQS (or cloud-agnostic PubSub)
- **Hosting**: Railway, Render, AWS, or similar
- **Frontend Hosting**: Vercel, Netlify, or similar

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and npm
- **PostgreSQL** 14+ (local or managed)
- **Git** for version control
- **API Keys**:
  - OpenAI API key
  - AVWX API key (or CheckWX)
  - WeatherAPI.com API key
  - SendGrid API key (optional, for email)
  - Twilio credentials (optional, for SMS)
  - AWS credentials (optional, for SNS/SQS)

### Installation

#### 1. Clone Repository

```bash
git clone <repository-url>
cd "Flight Schedule"
```

#### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your actual values

# Generate Prisma client
npm run db:generate

# Run database migrations
npm run db:migrate

# (Optional) Seed database with sample data
npm run db:seed
```

#### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with API base URL (default: http://localhost:3001)
```

#### 4. Start Development Servers

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
# Server runs on http://localhost:3001
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
# App runs on http://localhost:3000
```

### Environment Variables

#### Backend (.env)

```bash
# Server
PORT=3001
NODE_ENV=development

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/flight_schedule

# JWT Authentication
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d

# OpenAI (for AI rescheduling)
OPENAI_API_KEY=sk-your-openai-api-key

# Weather APIs
AVWX_API_KEY=your-avwx-api-key
WEATHERAPI_API_KEY=your-weatherapi-key

# Email (SendGrid)
SENDGRID_API_KEY=SG.your-sendgrid-api-key
SENDGRID_FROM_EMAIL=noreply@yourdomain.com

# SMS (Twilio) - Optional
TWILIO_ACCOUNT_SID=your-twilio-sid
TWILIO_AUTH_TOKEN=your-twilio-token
TWILIO_PHONE_NUMBER=+1234567890

# AWS (SNS/SQS) - Optional
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-aws-key
AWS_SECRET_ACCESS_KEY=your-aws-secret
AWS_SNS_TOPIC_ARN=arn:aws:sns:...

# Redis (Optional, for caching)
REDIS_URL=redis://localhost:6379
```

#### Frontend (.env)

```bash
VITE_API_BASE_URL=http://localhost:3001
```

### Verify Installation

1. **Backend Health Check**: `curl http://localhost:3001/health`
2. **Database Connection**: Check backend logs for "Database connected"
3. **Frontend**: Open http://localhost:3000 and verify login page loads

---

## Project Structure

```
Flight Schedule/
├── backend/
│   ├── src/
│   │   ├── api/
│   │   │   └── routes/          # Express route handlers
│   │   ├── config/              # Configuration (DB, Redis, env)
│   │   ├── jobs/                # Background job schedulers
│   │   ├── middleware/          # Auth, validation, error handling
│   │   └── services/
│   │       ├── ai/              # OpenAI integration
│   │       ├── analytics/       # Analytics aggregation
│   │       ├── auth/            # Authentication & password reset
│   │       ├── cache/           # Redis caching
│   │       ├── conflicts/       # Conflict detection
│   │       ├── messaging/       # Event publishing (SNS/SQS)
│   │       ├── notifications/   # Email/SMS services
│   │       ├── rescheduling/    # AI reschedule generation
│   │       ├── routes/          # Route segment generation
│   │       └── weather/         # Weather evaluation engine
│   ├── prisma/
│   │   ├── schema.prisma        # Database schema
│   │   └── migrations/          # Database migrations
│   ├── scripts/                 # Utility scripts
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/          # Reusable React components
│   │   ├── pages/               # Page components
│   │   ├── services/            # API clients
│   │   ├── theme/               # Material UI theme
│   │   └── App.tsx              # Main app component
│   └── package.json
│
└── README.md
```

---

## Key Features

### 1. Automated Weather Evaluation

- **Multi-source Weather Data**: Combines METAR (airports) and WeatherAPI.com (corridors)
- **Training-Level Safety Rules**: 
  - Student Pilot: Clear skies, visibility > 5mi, winds < 10kt
  - Private Pilot: Visibility > 3mi, ceiling > 1000ft
  - Instrument Rated: IMC acceptable, no thunderstorms/icing
- **Risk Scoring**: 0-100 scale with tier classification (SAFE, CAUTION, HIGH_RISK)
- **7-Day Window**: Only evaluates flights within 7 days (weather forecast accuracy)

### 2. AI-Powered Rescheduling

- **Context-Aware Suggestions**: Considers instructor availability, weather patterns, and student training level
- **Multiple Options**: Generates 3 ranked reschedule options with AI reasoning
- **Availability Checking**: Automatically excludes conflicting instructor schedules
- **Weather Evaluation**: Evaluates weather for suggested dates before presenting options

### 3. Real-time Notifications

- **Email Alerts**: SendGrid integration for high-risk weather notifications
- **SMS Alerts**: Twilio integration (optional) for critical alerts
- **Event-Driven**: Only sends notifications when risk transitions to HIGH_RISK
- **Audit Trail**: All notifications logged in database

### 4. Comprehensive Analytics

- **Weather Analytics**: Risk distribution, high-risk patterns, statistics by training level
- **Booking Metrics**: Total bookings, bookings by status and training level
- **Weather Conflicts**: High-risk flight detection and escalation tracking
- **Reschedule Analytics**: Successful reschedules, average rescheduling time

### 5. Role-Based Access Control

- **Student**: View own flights, book flights, request reschedules
- **Instructor**: View assigned flights, confirm reschedules, manage availability
- **Admin**: Full access to all flights, analytics, and system management

---

## API Documentation

### Authentication

All API endpoints (except `/auth/login` and `/auth/register`) require JWT authentication.

**Header**: `Authorization: Bearer <token>`

### Core Endpoints

#### Flights

- `GET /api/flights` - List flights (filtered by role)
- `POST /api/flights` - Create new flight
- `GET /api/flights/:id` - Get flight details
- `PUT /api/flights/:id` - Update flight
- `DELETE /api/flights/:id` - Cancel flight
- `GET /api/flights/:id/weather` - Get weather evaluation
- `POST /api/flights/:id/weather/refresh` - Manually refresh weather

#### Rescheduling

- `GET /api/flights/:id/reschedule-options` - Get existing reschedule options
- `POST /api/flights/:id/reschedule/generate` - Generate new AI reschedule options
- `POST /api/flights/:id/reschedule/confirm` - Confirm a reschedule option

#### Analytics

- `GET /api/analytics/weather/stats` - Weather statistics
- `GET /api/analytics/weather/high-risk-patterns` - High-risk patterns
- `GET /api/analytics/booking/stats` - Booking metrics
- `GET /api/analytics/weather/conflicts` - Weather conflicts
- `GET /api/analytics/reschedule/successful` - Successful reschedules
- `GET /api/analytics/reschedule/average-time` - Average rescheduling time

#### Authentication

- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `POST /api/auth/forgot-password` - Request password reset
- `POST /api/auth/reset-password` - Reset password with token

---

## Development Workflow

### Code Organization

- **Services**: Business logic in service classes (e.g., `WeatherEvaluationService`)
- **Routes**: Thin route handlers that delegate to services
- **Middleware**: Reusable middleware for auth, validation, error handling
- **Types**: Shared TypeScript types/interfaces

### Best Practices

1. **Type Safety**: Always use TypeScript types, avoid `any`
2. **Error Handling**: Use try-catch with proper error messages
3. **Logging**: Use structured logging with context
4. **Testing**: Write unit tests for critical business logic
5. **Documentation**: Document complex algorithms and decisions

### Git Workflow

```bash
# Create feature branch
git checkout -b feature/your-feature

# Make changes and commit
git add .
git commit -m "Description of changes"

# Push and create PR
git push origin feature/your-feature
```

---

## Testing

### Backend Tests

```bash
cd backend

# Run all tests
npm test

# Run specific test file
npm test -- safety-minimums.test.ts

# Run with coverage
npm test -- --coverage
```

### Manual Testing Scripts

```bash
# Test weather evaluation
npm run test:evaluation

# Test email service
npm run test:email your-email@example.com

# Test database operations
npm run test:db-ops
```

### Frontend Testing

```bash
cd frontend

# Run tests (if configured)
npm test
```

---

## Deployment

See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for detailed deployment instructions.

### Quick Deploy Options

1. **Railway** (Recommended): Full-stack deployment with PostgreSQL
2. **Render**: Free tier available, good for demos
3. **Vercel + Railway**: Frontend on Vercel, backend on Railway
4. **AWS**: Production-scale deployment

### Environment Setup

Ensure all environment variables are set in your deployment platform:
- Database connection string
- API keys (OpenAI, weather APIs, SendGrid, etc.)
- JWT secret (use strong random string)
- CORS origins (for frontend URL)

---

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes with tests
4. Submit a pull request with clear description

### Code Style

- Follow TypeScript best practices
- Use ESLint/Prettier configuration
- Write meaningful commit messages
- Add JSDoc comments for public APIs

---

## License

MIT License - see LICENSE file for details

---

## Additional Resources

- [Deployment Guide](./DEPLOYMENT_GUIDE.md)
- [Environment Setup](./ENV_SETUP.md)
- [API Documentation](./API_DOCS.md) (if available)
- [Architecture Diagrams](./docs/architecture/) (if available)

---

## Support

For issues, questions, or contributions, please open an issue on the repository.

---

**Built with ❤️ for aviation safety and efficiency**
