import { useState } from 'react';
import {
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  Stack,
  Box,
  Chip,
  IconButton,
  Tooltip,
  Divider,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import VisibilityIcon from '@mui/icons-material/Visibility';
import ScheduleIcon from '@mui/icons-material/Schedule';
import PersonIcon from '@mui/icons-material/Person';
import SchoolIcon from '@mui/icons-material/School';
import CancelIcon from '@mui/icons-material/Cancel';
import { Flight, flightAPI } from '../services/api/flights';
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
  const [cancelling, setCancelling] = useState(false);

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

  const handleCancelFlight = async () => {
    if (!window.confirm('Are you sure you want to cancel this flight? This action cannot be undone.')) {
      return;
    }

    try {
      setCancelling(true);
      await flightAPI.cancel(flight.id);
      onUpdate(); // Refresh the flight list
    } catch (error: any) {
      console.error('Error cancelling flight:', error);
      const message = error?.response?.data?.message || error?.message || 'Failed to cancel flight';
      alert(message);
    } finally {
      setCancelling(false);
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

  const isHighRisk = riskLevel === 'HIGH_RISK';
  const canCancel = flight.status === 'SCHEDULED' || flight.status === 'CONFIRMED';

  return (
    <>
      <Card
        elevation={isHighRisk ? 4 : 2}
        sx={{
          transition: 'all 0.3s ease',
          borderLeft: isHighRisk ? 4 : 0,
          borderColor: isHighRisk ? 'error.main' : 'transparent',
          '&:hover': {
            elevation: 6,
            transform: 'translateY(-2px)',
          },
        }}
      >
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between">
            {/* Flight Route */}
            <Box sx={{ flex: 1 }}>
              <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                <Typography variant="h6" component="h3" sx={{ fontWeight: 600 }}>
                  {flight.departureLocation} → {flight.arrivalLocation}
                </Typography>
                {riskLevel && (
                  <RiskIndicator level={riskLevel} score={flight.currentRiskScore} size="small" />
                )}
                {flight.student && (
                  <Chip
                    label={flight.student.trainingLevel.replace(/_/g, ' ')}
                    size="small"
                    color="info"
                    variant="outlined"
                  />
                )}
                <Chip
                  label={flight.status}
                  color={getStatusColor(flight.status)}
                  size="small"
                  variant="outlined"
                />
              </Stack>
            </Box>
          </Stack>

          <Divider sx={{ my: 2 }} />

          {/* Flight Details Grid */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
              gap: 2,
              mb: 2,
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <ScheduleIcon fontSize="small" color="action" />
              <Box>
                <Typography variant="caption" color="text.secondary" display="block">
                  Scheduled
                </Typography>
                <Typography variant="body2" fontWeight={500}>
                  {formatDate(flight.scheduledDate)}
                </Typography>
              </Box>
            </Stack>

            {flight.student && (
              <Stack direction="row" spacing={1} alignItems="center">
                <SchoolIcon fontSize="small" color="action" />
                <Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Student
                  </Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {flight.student.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {flight.student.trainingLevel}
                  </Typography>
                </Box>
              </Stack>
            )}

            {flight.instructor && (
              <Stack direction="row" spacing={1} alignItems="center">
                <PersonIcon fontSize="small" color="action" />
                <Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Instructor
                  </Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {flight.instructor.name}
                  </Typography>
                </Box>
              </Stack>
            )}

            <Box>
              <Typography variant="caption" color="text.secondary" display="block">
                Risk Score
              </Typography>
              {flight.currentRiskScore !== undefined && flight.currentRiskScore !== null ? (
                <>
                  <Typography variant="h6" component="span" fontWeight={700} color={isHighRisk ? 'error.main' : 'text.primary'}>
                    {flight.currentRiskScore}/100
                  </Typography>
                  {flight.student && (
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                      Baseline: {flight.student.trainingLevel.replace(/_/g, ' ')}
                    </Typography>
                  )}
                </>
              ) : (
                <Typography variant="body2" color="text.secondary" fontStyle="italic">
                  Not evaluated
                </Typography>
              )}
            </Box>
          </Box>
        </CardContent>

        <Divider />

        <CardActions sx={{ px: 2, py: 1.5, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <Button
              variant="contained"
              startIcon={<VisibilityIcon />}
              onClick={() => setShowDetails(true)}
              size="small"
            >
              View Details
            </Button>
            <Tooltip title="Refresh weather data">
              <IconButton
                onClick={handleRefreshWeather}
                disabled={refreshing}
                size="small"
                color="primary"
              >
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            {canCancel && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<CancelIcon />}
                onClick={handleCancelFlight}
                disabled={cancelling}
                size="small"
              >
                {cancelling ? 'Cancelling...' : 'Cancel Booking'}
              </Button>
            )}
          </Stack>

          {isHighRisk && (
            <Button
              variant="contained"
              color="error"
              onClick={() => setShowDetails(true)}
              size="small"
            >
              Reschedule Options
            </Button>
          )}
        </CardActions>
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
