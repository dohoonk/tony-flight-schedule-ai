# Weather Analytics Guide

## Overview

The Weather Analytics Service provides comprehensive analysis of logged weather evaluations. All weather evaluations are automatically logged to the `WeatherSnapshot` table in the database, and the analytics service provides tools to query and analyze this data.

## Features

### 1. Evaluation Statistics
Get overall statistics about weather evaluations:
- Total evaluations and flights
- Risk distribution (Safe, Caution, High Risk)
- Average risk scores
- Statistics by training level
- Statistics by location type (departure, arrival, corridor)
- Time series data

### 2. Flight Risk Trends
Track how risk changes over time for individual flights:
- Historical risk scores
- Trend analysis (improving, worsening, stable)
- Score changes from first to last evaluation

### 3. High-Risk Patterns
Identify patterns in high-risk weather conditions:
- Common factors (thunderstorms, icing, low visibility, low ceiling, high wind)
- Patterns by time of day
- Patterns by day of week

## API Endpoints

All endpoints require authentication (admin or instructor role).

### GET /api/analytics/weather/stats
Get overall weather evaluation statistics.

**Query Parameters:**
- `startDate` (optional): ISO date string - filter by start date
- `endDate` (optional): ISO date string - filter by end date
- `flightId` (optional): Filter by specific flight
- `trainingLevel` (optional): Filter by training level (STUDENT_PILOT, PRIVATE_PILOT, INSTRUMENT_RATED)

**Example:**
```bash
GET /api/analytics/weather/stats?startDate=2025-11-01&endDate=2025-11-30
```

**Response:**
```json
{
  "totalEvaluations": 150,
  "totalFlights": 25,
  "riskDistribution": {
    "safe": 50,
    "caution": 70,
    "highRisk": 30
  },
  "averageRiskScore": 45.2,
  "riskScoreDistribution": [...],
  "byTrainingLevel": [...],
  "byLocationType": [...],
  "timeSeries": [...]
}
```

### GET /api/analytics/weather/flight/:id/trend
Get risk trend analysis for a specific flight.

**Example:**
```bash
GET /api/analytics/weather/flight/f881b91d-c657-471c-84b4-b7f18a78aa78/trend
```

**Response:**
```json
{
  "flightId": "f881b91d-c657-471c-84b4-b7f18a78aa78",
  "evaluations": [...],
  "trend": "improving",
  "averageScore": 65.5,
  "scoreChange": -15.2
}
```

### GET /api/analytics/weather/high-risk-patterns
Get high-risk weather patterns analysis.

**Query Parameters:**
- `startDate` (optional): ISO date string
- `endDate` (optional): ISO date string
- `minScore` (optional): Minimum risk score (default: 61)

**Example:**
```bash
GET /api/analytics/weather/high-risk-patterns?minScore=70
```

**Response:**
```json
{
  "totalHighRisk": 30,
  "commonFactors": {
    "thunderstorms": 5,
    "icing": 2,
    "lowVisibility": 15,
    "lowCeiling": 20,
    "highWind": 8
  },
  "byTimeOfDay": [...],
  "byDayOfWeek": [...]
}
```

### GET /api/analytics/weather/accuracy
Get accuracy metrics (placeholder for future enhancement).

## Testing

Run the analytics test script:

```bash
cd backend
npm run test:analytics
```

This will display:
1. Overall statistics
2. Statistics by training level
3. Statistics by location type
4. Time series data
5. High-risk patterns
6. Flight risk trends

## Data Logging

Weather evaluations are automatically logged when:
- Weather evaluation service runs (`WeatherEvaluationService.evaluateFlight()`)
- Manual weather refresh is triggered via API
- Background job runs hourly weather monitoring

Each evaluation creates `WeatherSnapshot` records for:
- Departure airport
- Corridor waypoints (if route segments exist)
- Arrival airport

Each snapshot includes:
- Weather data (METAR or OpenWeatherMap data)
- Risk score (0-100)
- Risk level (SAFE, CAUTION, HIGH_RISK)
- Location type and coordinates
- Timestamp

## Future Enhancements

1. **Accuracy Metrics**: Compare predicted vs actual weather conditions (requires tracking flight completion status)
2. **Predictive Analytics**: Use historical data to predict future risk patterns
3. **Visualization**: Add charts and graphs to the dashboard
4. **Export Reports**: Generate PDF/CSV reports from analytics data
5. **Alert Thresholds**: Set up alerts based on analytics patterns

## Usage Examples

### Get statistics for last 30 days
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  "http://localhost:3001/api/analytics/weather/stats?startDate=2025-10-10&endDate=2025-11-09"
```

### Get high-risk patterns for student pilots
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  "http://localhost:3001/api/analytics/weather/stats?trainingLevel=STUDENT_PILOT"
```

### Get risk trend for a specific flight
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  "http://localhost:3001/api/analytics/weather/flight/FLIGHT_ID/trend"
```

