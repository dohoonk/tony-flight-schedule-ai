# Database Setup Guide

## Prerequisites

1. **PostgreSQL Database**
   - Install PostgreSQL (version 12 or higher)
   - Create a database for the project
   - Note the connection details

2. **Environment Configuration**
   - Copy `.env.example` to `.env` (if not already done)
   - Set `DATABASE_URL` in `.env` file

## Database URL Format

```
DATABASE_URL="postgresql://username:password@localhost:5432/flight_schedule?schema=public"
```

Replace:
- `username`: Your PostgreSQL username
- `password`: Your PostgreSQL password
- `localhost:5432`: Your PostgreSQL host and port
- `flight_schedule`: Your database name

## Setup Steps

### 1. Generate Prisma Client

```bash
npm run db:generate
```

This generates the Prisma Client based on `prisma/schema.prisma`.

### 2. Run Database Migration

```bash
npm run db:migrate
```

This will:
- Create all tables defined in the Prisma schema
- Create migration files in `prisma/migrations/`
- Apply the migration to your database

**Note:** The first migration will create the initial schema. You'll be prompted to name it (e.g., "init").

### 3. Verify Database Connection

```bash
npm run test:db
```

This script will:
- Test the database connection
- List all tables
- Verify Prisma client operations

### 4. (Optional) Open Prisma Studio

```bash
npm run db:studio
```

This opens a visual database browser at http://localhost:5555

## Database Schema

The schema includes the following models:

- **Student**: Student pilots with training levels
- **Instructor**: Flight instructors with availability
- **Flight**: Scheduled flights with departure/arrival locations
- **RouteSegment**: Waypoints along flight corridors
- **WeatherSnapshot**: Weather data snapshots for each flight segment
- **Reschedule**: AI-generated rescheduling options
- **Notification**: Notification records
- **AvailabilityWindow**: Instructor availability windows

## Troubleshooting

### Error: P1001 - Can't reach database server

- Check if PostgreSQL is running
- Verify DATABASE_URL is correct
- Check firewall/network settings

### Error: P1003 - Database does not exist

- Create the database: `CREATE DATABASE flight_schedule;`
- Or update DATABASE_URL with correct database name

### Error: P1017 - Server has closed the connection

- Check PostgreSQL connection limits
- Verify credentials are correct
- Check PostgreSQL logs

## Next Steps

After database setup:
1. Run seed script: `npm run db:seed` (once created)
2. Test weather evaluation: `npm run test:evaluation`
3. Start development server: `npm run dev`

