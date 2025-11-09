import { useState } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Box,
  Chip,
  CircularProgress,
} from '@mui/material';
import { Flight } from '../services/api/flights';
import { weatherAPI } from '../services/api/weather';
import RiskIndicator from './RiskIndicator';
import FlightDetailsModal from './FlightDetailsModal';

interface FlightCardProps {
  flight: Flight;
  onUpdate: () => void;
}

export default function FlightCard({ flight, onUpdate }: FlightCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefreshWeather = async () => {
    try {
      setRefreshing(true);
      await weatherAPI.refresh(flight.id);
      onUpdate();
    } catch (error: any) {
      console.error('Error refreshing weather:', error);
      const message = error?.response?.data?.message || error?.message || 'Failed to refresh weather';
      alert(message);
    } finally {
      setRefreshing(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusColor = (status: string): 'default' | 'primary' | 'success' | 'error' | 'warning' => {
    switch (status) {
      case 'SCHEDULED':
        return 'primary';
      case 'CONFIRMED':
        return 'success';
      case 'CANCELLED':
        return 'error';
      case 'RESCHEDULED':
        return 'warning';
      default:
        return 'default';
    }
  };

  // Determine risk level from score if not provided
  const riskLevel = flight.currentRiskLevel || 
    (flight.currentRiskScore !== undefined 
      ? flight.currentRiskScore >= 70 ? 'HIGH_RISK' 
        : flight.currentRiskScore >= 40 ? 'CAUTION' 
        : 'SAFE' 
      : undefined);

  return (
    <>
      <Card sx={{ mb: 2, minHeight: 200, width: '100%', display: 'flex', flexDirection: 'column' }}>
        <CardContent sx={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 2, width: '100%' }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
                <Typography variant="h6" component="h3">
                  {flight.departureLocation} → {flight.arrivalLocation}
                </Typography>
                {riskLevel && (
                  <RiskIndicator
                    level={riskLevel}
                    score={flight.currentRiskScore}
                    size="sm"
                  />
                )}
                <Chip
                  label={flight.status}
                  color={getStatusColor(flight.status)}
                  size="small"
                />
              </Box>

              <Grid container spacing={2} sx={{ mb: 2, width: '100%' }}>
                <Grid item xs={6} md={3}>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    Scheduled
                  </Typography>
                  <Typography variant="body1" noWrap>
                    {formatDate(flight.scheduledDate)}
                  </Typography>
                </Grid>
                {flight.student && (
                  <Grid item xs={6} md={3}>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      Student
                    </Typography>
                    <Typography variant="body1" noWrap>
                      {flight.student.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {flight.student.trainingLevel}
                    </Typography>
                  </Grid>
                )}
                {flight.instructor && (
                  <Grid item xs={6} md={3}>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      Instructor
                    </Typography>
                    <Typography variant="body1" noWrap>
                      {flight.instructor.name}
                    </Typography>
                  </Grid>
                )}
                <Grid item xs={6} md={3}>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    Risk Score
                  </Typography>
                  {flight.currentRiskScore !== undefined && flight.currentRiskScore !== null ? (
                    <Typography variant="h6" fontWeight="bold" noWrap>
                      {flight.currentRiskScore}/100
                    </Typography>
                  ) : (
                    <Typography variant="body2" color="text.secondary" fontStyle="italic" noWrap>
                      Not evaluated yet
                    </Typography>
                  )}
                </Grid>
              </Grid>

              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button
                  variant="contained"
                  onClick={() => setShowDetails(true)}
                  size="small"
                >
                  View Details
                </Button>
                <Button
                  variant="outlined"
                  onClick={handleRefreshWeather}
                  disabled={refreshing}
                  size="small"
                  startIcon={refreshing ? <CircularProgress size={16} /> : null}
                >
                  {refreshing ? 'Refreshing...' : 'Refresh Weather'}
                </Button>
                {flight.currentRiskLevel === 'HIGH_RISK' && (
                  <Button
                    variant="contained"
                    color="error"
                    onClick={() => setShowDetails(true)}
                    size="small"
                  >
                    View Reschedule Options
                  </Button>
                )}
              </Box>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {showDetails && (
        <FlightDetailsModal
          flight={flight}
          onClose={() => setShowDetails(false)}
          onUpdate={onUpdate}
        />
      )}
    </>
  );
}
