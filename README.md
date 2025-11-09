# Flight Schedule Pro - Weather Watch & AI Rescheduling

Automated weather monitoring and AI-powered rescheduling system for flight lessons.

## Project Structure

```
.
├── backend/          # Node.js/TypeScript backend API
├── frontend/         # React/TypeScript frontend dashboard
├── .taskmaster/      # Taskmaster AI configuration
└── README.md
```

## Tech Stack

### Backend
- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Prisma ORM
- **AI**: OpenAI API
- **Weather**: METAR/TAF (AVWX) + OpenWeatherMap OneCall
- **Messaging**: AWS SNS/SQS (PubSub)
- **Notifications**: SendGrid (Email), Twilio (SMS)

### Frontend
- **Framework**: React with TypeScript
- **Real-time**: WebSocket/PubSub client for live updates

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- npm or yarn

### Backend Setup

1. Install dependencies:
```bash
cd backend
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your actual values
```

3. Set up database:
```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate
```

4. Start development server:
```bash
npm run dev
```

The API will be available at `http://localhost:3001`

### Frontend Setup

(To be added)

## Environment Variables

See `backend/.env.example` for all required environment variables.

## Database Schema

The system uses PostgreSQL with the following main entities:
- **Students**: Student pilots with training levels
- **Instructors**: Flight instructors with availability windows
- **Flights**: Scheduled flight lessons with routes
- **RouteSegments**: Waypoints along flight corridors
- **WeatherSnapshots**: Historical weather data per location
- **Reschedules**: AI-generated rescheduling options
- **Notifications**: Audit trail of all notifications sent

## API Endpoints

(To be documented as endpoints are built)

## Development Workflow

1. Backend changes → Test → Commit
2. Frontend changes → Test → Commit
3. Integration testing → Commit

## Testing

```bash
# Backend tests
cd backend
npm test
```

## License

MIT

