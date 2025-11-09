import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Typography,
  Box,
  Grid,
  Button,
  Card,
  CardContent,
  Radio,
  RadioGroup,
  FormControlLabel,
  Divider,
  CircularProgress,
  Snackbar,
  Alert,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { Flight } from '../services/api/flights';
import { weatherAPI, WeatherEvaluation } from '../services/api/weather';
import { rescheduleAPI, RescheduleOptionsResponse } from '../services/api/reschedule';
import RiskIndicator from './RiskIndicator';

interface FlightDetailsModalProps {
  flight: Flight;
  onClose: () => void;
  onUpdate: () => void;
}

export default function FlightDetailsModal({ flight, onClose, onUpdate }: FlightDetailsModalProps) {
  const [weather, setWeather] = useState<WeatherEvaluation | null>(null);
  const [rescheduleOptions, setRescheduleOptions] = useState<RescheduleOptionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingReschedule, setLoadingReschedule] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    severity: 'info',
  });

  useEffect(() => {
    loadWeather();
    loadRescheduleOptions();
  }, [flight.id]);

  const loadWeather = async () => {
    try {
      const data = await weatherAPI.get(flight.id);
      setWeather(data);
    } catch (error) {
      console.error('Error loading weather:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRescheduleOptions = async () => {
    try {
      const data = await rescheduleAPI.getOptions(flight.id);
      setRescheduleOptions(data);
    } catch (error: any) {
      if (error.response?.status !== 404) {
        console.error('Error loading reschedule options:', error);
      }
    }
  };

  const handleGenerateReschedule = async () => {
    try {
      setLoadingReschedule(true);
      await rescheduleAPI.generate(flight.id);
      await loadRescheduleOptions();
      setSnackbar({ open: true, message: 'Reschedule options generated successfully', severity: 'success' });
    } catch (error) {
      console.error('Error generating reschedule options:', error);
      setSnackbar({ open: true, message: 'Failed to generate reschedule options', severity: 'error' });
    } finally {
      setLoadingReschedule(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (selectedOption === null || !rescheduleOptions) {
      setSnackbar({ open: true, message: 'Please select a reschedule option', severity: 'info' });
      return;
    }

    try {
      setLoadingReschedule(true);
      await rescheduleAPI.confirm(flight.id, {
        rescheduleId: rescheduleOptions.rescheduleId,
        optionIndex: selectedOption,
      });
      setSnackbar({ open: true, message: 'Reschedule confirmed successfully!', severity: 'success' });
      onUpdate();
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (error: any) {
      console.error('Error confirming reschedule:', error);
      setSnackbar({
        open: true,
        message: error.response?.data?.message || 'Failed to confirm reschedule',
        severity: 'error',
      });
    } finally {
      setLoadingReschedule(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <>
      <Dialog open={true} onClose={onClose} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography variant="h5" component="h2">
                {flight.departureLocation} → {flight.arrivalLocation}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Flight Details
              </Typography>
            </Box>
            <IconButton onClick={onClose} size="small">
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>

        <DialogContent dividers>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {/* Flight Info */}
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" color="text.secondary">
                  Scheduled Date
                </Typography>
                <Typography variant="body1" fontWeight="medium">
                  {formatDate(flight.scheduledDate)}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography variant="body2" color="text.secondary">
                  Status
                </Typography>
                <Typography variant="body1" fontWeight="medium">
                  {flight.status}
                </Typography>
              </Grid>
              {flight.student && (
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="text.secondary">
                    Student
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {flight.student.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {flight.student.trainingLevel}
                  </Typography>
                </Grid>
              )}
              {flight.instructor && (
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="text.secondary">
                    Instructor
                  </Typography>
                  <Typography variant="body1" fontWeight="medium">
                    {flight.instructor.name}
                  </Typography>
                </Grid>
              )}
            </Grid>

            <Divider />

            {/* Weather Evaluation */}
            <Box>
              <Typography variant="h6" gutterBottom>
                Weather Evaluation
              </Typography>
              {loading ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <CircularProgress size={20} />
                  <Typography variant="body2" color="text.secondary">
                    Loading weather data...
                  </Typography>
                </Box>
              ) : weather ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                    <RiskIndicator
                      level={weather.currentRiskLevel}
                      score={weather.currentRiskScore}
                      size="md"
                    />
                    {weather.evaluation && (
                      <Box>
                        <Typography variant="body2" color="text.secondary">
                          Hours until flight: {weather.evaluation.hoursUntilFlight.toFixed(1)}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          Within 24h window: {weather.evaluation.isWithin24Hours ? 'Yes' : 'No'}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                  {weather.lastEvaluatedAt && (
                    <Typography variant="caption" color="text.secondary">
                      Last evaluated: {formatDate(weather.lastEvaluatedAt)}
                    </Typography>
                  )}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No weather data available
                </Typography>
              )}
            </Box>

            {/* Reschedule Options */}
            {flight.currentRiskLevel === 'HIGH_RISK' && (
              <>
                <Divider />
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Typography variant="h6">Reschedule Options</Typography>
                    {!rescheduleOptions && (
                      <Button
                        variant="contained"
                        onClick={handleGenerateReschedule}
                        disabled={loadingReschedule}
                        startIcon={loadingReschedule ? <CircularProgress size={16} /> : null}
                      >
                        {loadingReschedule ? 'Generating...' : 'Generate Options'}
                      </Button>
                    )}
                  </Box>

                  {rescheduleOptions && rescheduleOptions.options.length > 0 ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <RadioGroup
                        value={selectedOption}
                        onChange={(e) => setSelectedOption(parseInt(e.target.value, 10))}
                      >
                        {rescheduleOptions.options.map((option, index) => (
                          <Card
                            key={index}
                            sx={{
                              border: 2,
                              borderColor: selectedOption === index ? 'primary.main' : 'divider',
                              bgcolor: selectedOption === index ? 'primary.50' : 'background.paper',
                              cursor: 'pointer',
                              '&:hover': {
                              borderColor: 'primary.main',
                            },
                            }}
                            onClick={() => setSelectedOption(index)}
                          >
                            <CardContent>
                              <FormControlLabel
                                value={index}
                                control={<Radio />}
                                label={
                                  <Box>
                                    <Typography variant="subtitle1" fontWeight="medium">
                                      Option {index + 1}: {formatDate(option.date)}
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                      {option.reasoning}
                                    </Typography>
                                    {option.estimatedRiskScore !== undefined && (
                                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                                        Estimated Risk: {option.estimatedRiskScore}/100
                                      </Typography>
                                    )}
                                  </Box>
                                }
                                sx={{ m: 0, width: '100%' }}
                              />
                            </CardContent>
                          </Card>
                        ))}
                      </RadioGroup>
                      <Button
                        variant="contained"
                        color="success"
                        onClick={handleConfirmReschedule}
                        disabled={selectedOption === null || loadingReschedule}
                        fullWidth
                        startIcon={loadingReschedule ? <CircularProgress size={16} /> : null}
                      >
                        {loadingReschedule ? 'Confirming...' : 'Confirm Reschedule'}
                      </Button>
                    </Box>
                  ) : rescheduleOptions ? (
                    <Typography variant="body2" color="text.secondary">
                      No reschedule options available
                    </Typography>
                  ) : null}
                </Box>
              </>
            )}
          </Box>
        </DialogContent>

        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
}
