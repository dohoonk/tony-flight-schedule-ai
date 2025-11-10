import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Typography,
  Box,
  Stack,
  Button,
  CircularProgress,
  Divider,
  Paper,
  Radio,
  RadioGroup,
  FormControlLabel,
  FormControl,
  Alert,
  Tabs,
  Tab,
  Chip,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ScheduleIcon from '@mui/icons-material/Schedule';
import PersonIcon from '@mui/icons-material/Person';
import SchoolIcon from '@mui/icons-material/School';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import FlightLandIcon from '@mui/icons-material/FlightLand';
import RefreshIcon from '@mui/icons-material/Refresh';
import { Flight } from '../services/api/flights';
import { weatherAPI, WeatherEvaluation } from '../services/api/weather';
import { rescheduleAPI, RescheduleOptionsResponse } from '../services/api/reschedule';
import RiskIndicator from './RiskIndicator';

interface FlightDetailsModalProps {
  flight: Flight;
  onClose: () => void;
  onUpdate: () => void;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`tabpanel-${index}`}
      aria-labelledby={`tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );
}

export default function FlightDetailsModal({ flight, onClose, onUpdate }: FlightDetailsModalProps) {
  const [weather, setWeather] = useState<WeatherEvaluation | null>(null);
  const [rescheduleOptions, setRescheduleOptions] = useState<RescheduleOptionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingReschedule, setLoadingReschedule] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [tabValue, setTabValue] = useState(0);

  useEffect(() => {
    loadWeather();
    if (flight.currentRiskLevel === 'HIGH_RISK') {
      loadRescheduleOptions();
    }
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
    } catch (error) {
      console.error('Error generating reschedule options:', error);
      alert('Failed to generate reschedule options');
    } finally {
      setLoadingReschedule(false);
    }
  };

  const handleConfirmReschedule = async () => {
    if (selectedOption === null || !rescheduleOptions) {
      alert('Please select a reschedule option');
      return;
    }

    try {
      setLoadingReschedule(true);
      await rescheduleAPI.confirm(flight.id, {
        rescheduleId: rescheduleOptions.rescheduleId,
        optionIndex: selectedOption,
      });
      alert('Reschedule confirmed successfully!');
      onUpdate();
      onClose();
    } catch (error: any) {
      console.error('Error confirming reschedule:', error);
      alert(error.response?.data?.message || 'Failed to confirm reschedule');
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

  return (
    <Dialog
      open={true}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          maxHeight: '90vh',
        },
      }}
    >
      <DialogTitle>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Box>
            <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
              <Typography variant="h5" component="div" sx={{ fontWeight: 600 }}>
                <FlightTakeoffIcon sx={{ verticalAlign: 'middle', mr: 1, fontSize: 28 }} />
                {flight.departureLocation} → {flight.arrivalLocation}
                <FlightLandIcon sx={{ verticalAlign: 'middle', ml: 1, fontSize: 28 }} />
              </Typography>
              {flight.currentRiskLevel && (
                <RiskIndicator level={flight.currentRiskLevel} score={flight.currentRiskScore} size="small" />
              )}
              <Chip
                label={flight.status}
                color={getStatusColor(flight.status)}
                size="small"
                variant="outlined"
              />
            </Stack>
          </Box>
          <IconButton
            aria-label="close"
            onClick={onClose}
            sx={{
              color: (theme) => theme.palette.grey[500],
            }}
          >
            <CloseIcon />
          </IconButton>
        </Stack>
      </DialogTitle>

      <Divider />

      <DialogContent>
        <Tabs value={tabValue} onChange={(_, newValue) => setTabValue(newValue)} sx={{ mb: 2 }}>
          <Tab label="Flight Info" />
          <Tab label="Weather" />
          {flight.currentRiskLevel === 'HIGH_RISK' && <Tab label="Reschedule" />}
        </Tabs>

        {/* Flight Info Tab */}
        <TabPanel value={tabValue} index={0}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, gap: 2 }}>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack direction="row" spacing={1} alignItems="center" mb={1}>
                <ScheduleIcon color="primary" />
                <Typography variant="subtitle2" color="text.secondary">
                  Scheduled Date
                </Typography>
              </Stack>
              <Typography variant="body1" fontWeight={500}>
                {formatDate(flight.scheduledDate)}
              </Typography>
            </Paper>

            {flight.student && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Stack direction="row" spacing={1} alignItems="center" mb={1}>
                  <SchoolIcon color="primary" />
                  <Typography variant="subtitle2" color="text.secondary">
                    Student
                  </Typography>
                </Stack>
                <Typography variant="body1" fontWeight={500}>
                  {flight.student.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {flight.student.trainingLevel}
                </Typography>
              </Paper>
            )}

            {flight.instructor && (
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Stack direction="row" spacing={1} alignItems="center" mb={1}>
                  <PersonIcon color="primary" />
                  <Typography variant="subtitle2" color="text.secondary">
                    Instructor
                  </Typography>
                </Stack>
                <Typography variant="body1" fontWeight={500}>
                  {flight.instructor.name}
                </Typography>
              </Paper>
            )}

            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="subtitle2" color="text.secondary" mb={1}>
                Risk Score
              </Typography>
              {flight.currentRiskScore !== undefined && flight.currentRiskScore !== null ? (
                <Typography variant="h4" component="span" fontWeight={700} color={flight.currentRiskLevel === 'HIGH_RISK' ? 'error.main' : 'text.primary'}>
                  {flight.currentRiskScore}/100
                </Typography>
              ) : (
                <Typography variant="body2" color="text.secondary" fontStyle="italic">
                  Not evaluated yet
                </Typography>
              )}
            </Paper>
          </Box>
        </TabPanel>

        {/* Weather Tab */}
        <TabPanel value={tabValue} index={1}>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : weather ? (
            <Stack spacing={3}>
              {/* Overall Risk Summary */}
              <Box>
                <Stack direction="row" spacing={2} alignItems="center" mb={2}>
                  <RiskIndicator
                    level={weather.currentRiskLevel}
                    score={weather.currentRiskScore}
                    size="medium"
                  />
                  {weather.evaluation && (
                    <Box>
                      <Typography variant="body2" color="text.secondary">
                        Hours until flight: <strong>{weather.evaluation.hoursUntilFlight?.toFixed(1) ?? 'N/A'}</strong>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Within 24h window: <strong>{weather.evaluation.isWithin24Hours ? 'Yes' : 'No'}</strong>
                      </Typography>
                    </Box>
                  )}
                </Stack>
                {weather.lastEvaluatedAt && (
                  <Typography variant="caption" color="text.secondary">
                    Last evaluated: {formatDate(weather.lastEvaluatedAt)}
                  </Typography>
                )}
              </Box>

              {/* Risk Score Explanation */}
              {weather.evaluation?.scoreExplanation && (
                <Paper variant="outlined" sx={{ p: 2, bgcolor: 'background.default' }}>
                  <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                    How Risk Score is Calculated
                  </Typography>
                  <Typography variant="body2" color="text.secondary" paragraph>
                    {weather.evaluation.scoreExplanation.calculation}
                  </Typography>
                  {weather.evaluation.scoreExplanation.worstSegment && (
                    <Box sx={{ mt: 1, p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }}>
                      <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                        Worst Segment:
                      </Typography>
                      <Typography variant="body2" fontWeight={500}>
                        {weather.evaluation.scoreExplanation.worstSegment.location} - Score: {weather.evaluation.scoreExplanation.worstSegment.riskScore}/100
                      </Typography>
                    </Box>
                  )}
                </Paper>
              )}

              {/* Segment Breakdown */}
              {weather.evaluation?.segments && weather.evaluation.segments.length > 0 && (
                <Box>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    Segment-by-Segment Breakdown
                  </Typography>
                  <Stack spacing={2}>
                    {weather.evaluation.segments.map((segment, index) => (
                      <Paper
                        key={index}
                        variant="outlined"
                        sx={{
                          p: 2,
                          borderLeft: 4,
                          borderColor:
                            segment.riskLevel === 'HIGH_RISK'
                              ? 'error.main'
                              : segment.riskLevel === 'CAUTION'
                              ? 'warning.main'
                              : 'success.main',
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                          <Box>
                            <Typography variant="subtitle2" fontWeight={600}>
                              {segment.location}
                            </Typography>
                            <Chip
                              label={segment.locationType}
                              size="small"
                              variant="outlined"
                              sx={{ mt: 0.5 }}
                            />
                          </Box>
                          <Box sx={{ textAlign: 'right' }}>
                            <RiskIndicator level={segment.riskLevel} score={segment.riskScore} size="small" />
                            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                              {segment.riskScore}/100
                            </Typography>
                          </Box>
                        </Stack>

                        <Divider sx={{ my: 1.5 }} />

                        <Typography variant="caption" color="text.secondary" gutterBottom display="block">
                          Weather Conditions:
                        </Typography>
                        <Box
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' },
                            gap: 1.5,
                            mt: 1,
                          }}
                        >
                          {segment.weatherConditions.ceiling !== undefined && (
                            <Box>
                              <Typography variant="caption" color="text.secondary">
                                Ceiling
                              </Typography>
                              <Typography variant="body2" fontWeight={500}>
                                {segment.weatherConditions.ceiling} ft AGL
                              </Typography>
                            </Box>
                          )}
                          {segment.weatherConditions.visibility !== undefined && segment.weatherConditions.visibility !== null && (
                            <Box>
                              <Typography variant="caption" color="text.secondary">
                                Visibility
                              </Typography>
                              <Typography variant="body2" fontWeight={500}>
                                {segment.weatherConditions.visibility.toFixed(2)} sm
                              </Typography>
                            </Box>
                          )}
                          {segment.weatherConditions.windSpeed !== undefined && (
                            <Box>
                              <Typography variant="caption" color="text.secondary">
                                Wind Speed
                              </Typography>
                              <Typography variant="body2" fontWeight={500}>
                                {segment.weatherConditions.windSpeed} kt
                              </Typography>
                            </Box>
                          )}
                          {segment.weatherConditions.conditions && (
                            <Box>
                              <Typography variant="caption" color="text.secondary">
                                Conditions
                              </Typography>
                              <Chip 
                                label={segment.weatherConditions.conditions} 
                                size="small" 
                                color={
                                  segment.weatherConditions.conditions.toLowerCase().includes('clear') || 
                                  segment.weatherConditions.conditions.toLowerCase().includes('sunny')
                                    ? 'success'
                                    : segment.weatherConditions.conditions.toLowerCase().includes('rain') ||
                                      segment.weatherConditions.conditions.toLowerCase().includes('thunder') ||
                                      segment.weatherConditions.conditions.toLowerCase().includes('storm')
                                    ? 'error'
                                    : 'default'
                                }
                                sx={{ mt: 0.5 }}
                              />
                            </Box>
                          )}
                          {(segment.weatherConditions.hasThunderstorm || segment.weatherConditions.hasIcing) && (
                            <Box>
                              <Typography variant="caption" color="text.secondary">
                                Hazards
                              </Typography>
                              <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                                {segment.weatherConditions.hasThunderstorm && (
                                  <Chip label="Thunderstorms" size="small" color="error" />
                                )}
                                {segment.weatherConditions.hasIcing && (
                                  <Chip label="Icing" size="small" color="error" />
                                )}
                              </Stack>
                            </Box>
                          )}
                        </Box>

                        {/* Detailed Score Breakdown */}
                        {segment.scoreBreakdown && (
                          <>
                            <Divider sx={{ my: 2 }} />
                            <Box>
                              <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                                Score Calculation Breakdown
                              </Typography>
                              
                              {/* Minimums vs Actual Comparison */}
                              <Paper variant="outlined" sx={{ p: 1.5, mt: 1, bgcolor: 'background.default' }}>
                                <Typography variant="caption" fontWeight={600} color="text.secondary" display="block" gutterBottom>
                                  Required Minimums vs Actual Conditions:
                                </Typography>
                                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1, mt: 1 }}>
                                  <Box>
                                    <Typography variant="caption" color="text.secondary" display="block">
                                      Visibility
                                    </Typography>
                                    <Typography variant="body2" fontWeight={500}>
                                      Min: {segment.scoreBreakdown.minimums.visibility} sm
                                    </Typography>
                                    <Typography 
                                      variant="body2" 
                                      color={segment.scoreBreakdown.actualConditions.visibility != null && 
                                        segment.scoreBreakdown.actualConditions.visibility < segment.scoreBreakdown.minimums.visibility 
                                        ? 'error.main' 
                                        : 'success.main'}
                                    >
                                      Actual: {segment.scoreBreakdown.actualConditions.visibility != null ? segment.scoreBreakdown.actualConditions.visibility.toFixed(2) : 'N/A'} sm
                                    </Typography>
                                  </Box>
                                  <Box>
                                    <Typography variant="caption" color="text.secondary" display="block">
                                      Ceiling
                                    </Typography>
                                    <Typography variant="body2" fontWeight={500}>
                                      Min: {segment.scoreBreakdown.minimums.ceiling} ft
                                    </Typography>
                                    <Typography 
                                      variant="body2" 
                                      color={segment.scoreBreakdown.actualConditions.ceiling != null && 
                                        segment.scoreBreakdown.actualConditions.ceiling < segment.scoreBreakdown.minimums.ceiling 
                                        ? 'error.main' 
                                        : 'success.main'}
                                    >
                                      Actual: {segment.scoreBreakdown.actualConditions.ceiling || 'N/A'} ft
                                    </Typography>
                                  </Box>
                                  <Box>
                                    <Typography variant="caption" color="text.secondary" display="block">
                                      Wind Speed
                                    </Typography>
                                    <Typography variant="body2" fontWeight={500}>
                                      Max: {segment.scoreBreakdown.minimums.maxWindSpeed} kt
                                    </Typography>
                                    <Typography 
                                      variant="body2" 
                                      color={segment.scoreBreakdown.actualConditions.windSpeed != null && 
                                        segment.scoreBreakdown.actualConditions.windSpeed > segment.scoreBreakdown.minimums.maxWindSpeed 
                                        ? 'error.main' 
                                        : 'success.main'}
                                    >
                                      Actual: {segment.scoreBreakdown.actualConditions.windSpeed || 'N/A'} kt
                                    </Typography>
                                  </Box>
                                </Box>
                              </Paper>

                              {/* Base Score */}
                              <Box sx={{ mt: 1.5 }}>
                                <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                                  Base Score: <strong>{segment.scoreBreakdown.baseScore}</strong>
                                </Typography>
                                {segment.scoreBreakdown.baseScore > 0 && (
                                  <Typography variant="caption" color="text.secondary">
                                    (Starting point when conditions fail minimums)
                                  </Typography>
                                )}
                              </Box>

                              {/* Contributing Factors */}
                              {segment.scoreBreakdown.contributingFactors.length > 0 && (
                                <Box sx={{ mt: 1.5 }}>
                                  <Typography variant="caption" fontWeight={600} color="text.secondary" display="block" gutterBottom>
                                    Contributing Factors:
                                  </Typography>
                                  <Stack spacing={0.5} sx={{ mt: 0.5 }}>
                                    {segment.scoreBreakdown.contributingFactors.map((factor, idx) => (
                                      <Box
                                        key={idx}
                                        sx={{
                                          display: 'flex',
                                          alignItems: 'flex-start',
                                          gap: 1,
                                          p: 0.75,
                                          bgcolor: 'action.hover',
                                          borderRadius: 0.5,
                                        }}
                                      >
                                        <Typography variant="body2" sx={{ flex: 1 }}>
                                          • {factor}
                                        </Typography>
                                      </Box>
                                    ))}
                                  </Stack>
                                </Box>
                              )}

                              {/* Final Score */}
                              <Box sx={{ mt: 1.5, p: 1, bgcolor: 'primary.light', borderRadius: 1 }}>
                                <Typography variant="caption" fontWeight={600} display="block" gutterBottom>
                                  Final Score:
                                </Typography>
                                <Typography variant="h6" fontWeight={700}>
                                  {segment.riskScore}/100
                                </Typography>
                              </Box>
                            </Box>
                          </>
                        )}
                      </Paper>
                    ))}
                  </Stack>
                </Box>
              )}

              <Button
                variant="outlined"
                startIcon={<RefreshIcon />}
                onClick={async () => {
                  try {
                    await weatherAPI.refresh(flight.id);
                    await loadWeather();
                    onUpdate();
                  } catch (error) {
                    console.error('Error refreshing weather:', error);
                  }
                }}
              >
                Refresh Weather Data
              </Button>
            </Stack>
          ) : (
            <Alert severity="info">No weather data available</Alert>
          )}
        </TabPanel>

        {/* Reschedule Tab */}
        {flight.currentRiskLevel === 'HIGH_RISK' && (
          <TabPanel value={tabValue} index={2}>
            <Stack spacing={3}>
              {!rescheduleOptions && (
                <Box>
                  <Alert severity="warning" sx={{ mb: 2 }}>
                    This flight is marked as high risk. Generate reschedule options to find alternative times.
                  </Alert>
                  <Button
                    variant="contained"
                    onClick={handleGenerateReschedule}
                    disabled={loadingReschedule}
                    fullWidth
                    size="large"
                  >
                    {loadingReschedule ? (
                      <>
                        <CircularProgress size={20} sx={{ mr: 1 }} />
                        Generating...
                      </>
                    ) : (
                      'Generate Reschedule Options'
                    )}
                  </Button>
                </Box>
              )}

              {rescheduleOptions && rescheduleOptions.options.length > 0 && (
                <Box>
                  <Typography variant="h6" gutterBottom>
                    Available Options
                  </Typography>
                  <FormControl component="fieldset" fullWidth>
                    <RadioGroup
                      value={selectedOption !== null ? selectedOption.toString() : ''}
                      onChange={(e) => setSelectedOption(parseInt(e.target.value))}
                    >
                      <Stack spacing={2}>
                        {rescheduleOptions.options.map((option, index) => (
                          <Paper
                            key={index}
                            variant="outlined"
                            sx={{
                              p: 2,
                              cursor: 'pointer',
                              transition: 'all 0.2s',
                              border: selectedOption === index ? 2 : 1,
                              borderColor: selectedOption === index ? 'primary.main' : 'divider',
                              bgcolor: selectedOption === index ? 'primary.50' : 'background.paper',
                              '&:hover': {
                                borderColor: 'primary.main',
                                bgcolor: 'action.hover',
                              },
                            }}
                            onClick={() => setSelectedOption(index)}
                          >
                            <FormControlLabel
                              value={index.toString()}
                              control={<Radio />}
                              label={
                                <Box>
                                  <Typography variant="subtitle1" fontWeight={600}>
                                    Option {index + 1}: {formatDate(option.date)}
                                  </Typography>
                                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                                    {option.reasoning}
                                  </Typography>
                                  {option.estimatedRiskScore !== undefined && (
                                    <Chip
                                      label={`Estimated Risk: ${option.estimatedRiskScore}/100`}
                                      size="small"
                                      color={option.estimatedRiskScore >= 70 ? 'error' : option.estimatedRiskScore >= 40 ? 'warning' : 'success'}
                                      sx={{ mt: 1 }}
                                    />
                                  )}
                                </Box>
                              }
                              sx={{ m: 0, width: '100%' }}
                            />
                          </Paper>
                        ))}
                      </Stack>
                    </RadioGroup>
                  </FormControl>

                  <Button
                    variant="contained"
                    color="success"
                    fullWidth
                    size="large"
                    onClick={handleConfirmReschedule}
                    disabled={selectedOption === null || loadingReschedule}
                    sx={{ mt: 3 }}
                  >
                    {loadingReschedule ? (
                      <>
                        <CircularProgress size={20} sx={{ mr: 1 }} />
                        Confirming...
                      </>
                    ) : (
                      'Confirm Reschedule'
                    )}
                  </Button>
                </Box>
              )}

              {rescheduleOptions && rescheduleOptions.options.length === 0 && (
                <Alert severity="info">No reschedule options available</Alert>
              )}
            </Stack>
          </TabPanel>
        )}
      </DialogContent>

      <Divider />

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
