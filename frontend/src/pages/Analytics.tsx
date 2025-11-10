import { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  CircularProgress,
  Alert,
  Paper,
  Stack,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { analyticsAPI, WeatherStats, HighRiskPatterns, BookingStats, WeatherConflicts, SuccessfulReschedules, AverageReschedulingTime } from '../services/api/analytics';
import { apiClient } from '../services/api/client';
import AuthScreen from '../components/AuthScreen';
import DashboardLayout from '../components/DashboardLayout';

export default function Analytics() {
  const [stats, setStats] = useState<WeatherStats | null>(null);
  const [patterns, setPatterns] = useState<HighRiskPatterns | null>(null);
  const [bookingStats, setBookingStats] = useState<BookingStats | null>(null);
  const [conflicts, setConflicts] = useState<WeatherConflicts | null>(null);
  const [successfulReschedules, setSuccessfulReschedules] = useState<SuccessfulReschedules | null>(null);
  const [averageReschedulingTime, setAverageReschedulingTime] = useState<AverageReschedulingTime | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    trainingLevel: '',
  });

  useEffect(() => {
    if (apiClient.isAuthenticated()) {
      loadAnalytics();
    }
  }, [filters]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);

      const params: any = {};
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.trainingLevel) params.trainingLevel = filters.trainingLevel;

      const [statsData, patternsData, bookingStatsData, conflictsData, reschedulesData, avgTimeData] = await Promise.all([
        analyticsAPI.getWeatherStats(params),
        analyticsAPI.getHighRiskPatterns(params),
        analyticsAPI.getBookingStats(params),
        analyticsAPI.getWeatherConflicts(params),
        analyticsAPI.getSuccessfulReschedules(params),
        analyticsAPI.getAverageReschedulingTime(params),
      ]);

      setStats(statsData);
      setPatterns(patternsData);
      setBookingStats(bookingStatsData);
      setConflicts(conflictsData);
      setSuccessfulReschedules(reschedulesData);
      setAverageReschedulingTime(avgTimeData);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load analytics');
      console.error('Error loading analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!apiClient.isAuthenticated()) {
    return <AuthScreen onAuthenticated={loadAnalytics} />;
  }

  return (
    <DashboardLayout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Box sx={{ mb: 4 }}>
          <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
            Weather Analytics
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Comprehensive analysis of weather evaluations and risk patterns
          </Typography>
        </Box>

        {/* Filters */}
        <Paper elevation={1} sx={{ p: 3, mb: 3 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="flex-end">
            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Start Date</InputLabel>
              <Select
                value={filters.startDate}
                label="Start Date"
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              >
                <MenuItem value="">All Time</MenuItem>
                <MenuItem value={new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}>
                  Last 7 Days
                </MenuItem>
                <MenuItem value={new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}>
                  Last 30 Days
                </MenuItem>
                <MenuItem value={new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}>
                  Last 90 Days
                </MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Training Level</InputLabel>
              <Select
                value={filters.trainingLevel}
                label="Training Level"
                onChange={(e) => setFilters({ ...filters, trainingLevel: e.target.value })}
              >
                <MenuItem value="">All Levels</MenuItem>
                <MenuItem value="STUDENT_PILOT">Student Pilot</MenuItem>
                <MenuItem value="PRIVATE_PILOT">Private Pilot</MenuItem>
                <MenuItem value="INSTRUMENT_RATED">Instrument Rated</MenuItem>
              </Select>
            </FormControl>

            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={loadAnalytics}
              disabled={loading}
            >
              Refresh
            </Button>
          </Stack>
        </Paper>

        {error && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress size={60} />
          </Box>
        ) : (
          <>
            {/* Booking Metrics Section */}
            {bookingStats && (
              <Card sx={{ mb: 4 }}>
                <CardContent>
                  <Typography variant="h5" gutterBottom sx={{ fontWeight: 600, mb: 3 }}>
                    Booking Metrics
                  </Typography>
                  
                  {/* Total Bookings Card */}
                  <Box sx={{ mb: 3 }}>
                    <Card variant="outlined" sx={{ bgcolor: 'primary.light', color: 'primary.contrastText' }}>
                      <CardContent>
                        <Typography variant="body2" sx={{ opacity: 0.9 }} gutterBottom>
                          Total Bookings Created
                        </Typography>
                        <Typography variant="h3" sx={{ fontWeight: 700 }}>
                          {bookingStats.totalBookings.toLocaleString()}
                        </Typography>
                      </CardContent>
                    </Card>
                  </Box>

                  {/* Bookings by Status */}
                  {bookingStats.bookingsByStatus && bookingStats.bookingsByStatus.length > 0 && (
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="h6" gutterBottom>
                        Bookings by Status
                      </Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2, mt: 2 }}>
                        {bookingStats.bookingsByStatus.map((status) => (
                          <Paper variant="outlined" sx={{ p: 2 }} key={status.status}>
                            <Typography variant="body2" color="text.secondary" gutterBottom>
                              {status.status}
                            </Typography>
                            <Typography variant="h5" sx={{ fontWeight: 600 }}>
                              {status.count}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {status.percentage.toFixed(1)}%
                            </Typography>
                          </Paper>
                        ))}
                      </Box>
                    </Box>
                  )}

                  {/* Bookings by Training Level */}
                  {bookingStats.bookingsByTrainingLevel && bookingStats.bookingsByTrainingLevel.length > 0 && (
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="h6" gutterBottom>
                        Bookings by Training Level
                      </Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mt: 2 }}>
                        {bookingStats.bookingsByTrainingLevel.map((level) => (
                          <Paper variant="outlined" sx={{ p: 2 }} key={level.trainingLevel}>
                            <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                              {level.trainingLevel.replace(/_/g, ' ')}
                            </Typography>
                            <Typography variant="h6" sx={{ fontWeight: 600 }}>
                              {level.count}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {level.percentage.toFixed(1)}% of total
                            </Typography>
                          </Paper>
                        ))}
                      </Box>
                    </Box>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Successful Reschedules Section */}
            {successfulReschedules && (
              <Card sx={{ mb: 4 }}>
                <CardContent>
                  <Typography variant="h5" gutterBottom sx={{ fontWeight: 600, mb: 3 }}>
                    Successful Reschedules
                  </Typography>
                  
                  {/* Total Successful Reschedules Card */}
                  <Box sx={{ mb: 3 }}>
                    <Card variant="outlined" sx={{ bgcolor: 'success.light', color: 'success.contrastText' }}>
                      <CardContent>
                        <Typography variant="body2" sx={{ opacity: 0.9 }} gutterBottom>
                          Total Successful Reschedules
                        </Typography>
                        <Typography variant="h3" sx={{ fontWeight: 700 }}>
                          {successfulReschedules.totalSuccessful.toLocaleString()}
                        </Typography>
                      </CardContent>
                    </Card>
                  </Box>

                  {/* Reschedules by Training Level */}
                  {successfulReschedules.reschedulesByTrainingLevel && successfulReschedules.reschedulesByTrainingLevel.length > 0 && (
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="h6" gutterBottom>
                        Successful Reschedules by Training Level
                      </Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mt: 2 }}>
                        {successfulReschedules.reschedulesByTrainingLevel.map((level) => (
                          <Paper variant="outlined" sx={{ p: 2 }} key={level.trainingLevel}>
                            <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                              {level.trainingLevel.replace(/_/g, ' ')}
                            </Typography>
                            <Typography variant="h6" sx={{ fontWeight: 600, color: 'success.main' }}>
                              {level.count}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {level.percentage.toFixed(1)}% of total
                            </Typography>
                          </Paper>
                        ))}
                      </Box>
                    </Box>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Average Rescheduling Time Section */}
            {averageReschedulingTime && (
              <Card sx={{ mb: 4 }}>
                <CardContent>
                  <Typography variant="h5" gutterBottom sx={{ fontWeight: 600, mb: 3 }}>
                    Average Rescheduling Time
                  </Typography>
                  
                  {/* Average Time Card */}
                  <Box sx={{ mb: 3 }}>
                    <Card variant="outlined" sx={{ bgcolor: 'info.light', color: 'info.contrastText' }}>
                      <CardContent>
                        <Typography variant="body2" sx={{ opacity: 0.9 }} gutterBottom>
                          Average Time from Creation to Confirmation
                        </Typography>
                        <Typography variant="h3" sx={{ fontWeight: 700 }}>
                          {averageReschedulingTime.averageTimeDays >= 1
                            ? `${averageReschedulingTime.averageTimeDays.toFixed(1)} days`
                            : `${averageReschedulingTime.averageTimeHours.toFixed(1)} hours`}
                        </Typography>
                        <Typography variant="body2" sx={{ mt: 1, opacity: 0.9 }}>
                          Based on {averageReschedulingTime.totalReschedules} reschedules
                        </Typography>
                      </CardContent>
                    </Card>
                  </Box>

                  {/* Time Distribution */}
                  {averageReschedulingTime.timeDistribution && averageReschedulingTime.timeDistribution.length > 0 && (
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="h6" gutterBottom>
                        Time Distribution
                      </Typography>
                      <Stack spacing={2} sx={{ mt: 2 }}>
                        {averageReschedulingTime.timeDistribution.map((dist) => (
                          <Box key={dist.range}>
                            <Stack direction="row" justifyContent="space-between" mb={1}>
                              <Typography variant="body2">{dist.range}</Typography>
                              <Typography variant="body2" fontWeight={600}>
                                {dist.count} ({dist.percentage.toFixed(1)}%)
                              </Typography>
                            </Stack>
                            <Box
                              sx={{
                                height: 8,
                                bgcolor: 'info.main',
                                borderRadius: 1,
                                width: `${dist.percentage}%`,
                              }}
                            />
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Weather Conflicts Section */}
            {conflicts && (
              <Card sx={{ mb: 4 }}>
                <CardContent>
                  <Typography variant="h5" gutterBottom sx={{ fontWeight: 600, mb: 3 }}>
                    Weather Conflicts Detected
                  </Typography>
                  
                  {/* Total Conflicts Card */}
                  <Box sx={{ mb: 3 }}>
                    <Card variant="outlined" sx={{ bgcolor: 'error.light', color: 'error.contrastText' }}>
                      <CardContent>
                        <Typography variant="body2" sx={{ opacity: 0.9 }} gutterBottom>
                          Total Weather Conflicts (HIGH_RISK)
                        </Typography>
                        <Typography variant="h3" sx={{ fontWeight: 700 }}>
                          {conflicts.totalConflicts.toLocaleString()}
                        </Typography>
                        {conflicts.averageRiskScore > 0 && (
                          <Typography variant="body2" sx={{ mt: 1, opacity: 0.9 }}>
                            Average Risk Score: {conflicts.averageRiskScore.toFixed(1)}/100
                          </Typography>
                        )}
                      </CardContent>
                    </Card>
                  </Box>

                  {/* Conflicts by Status */}
                  {conflicts.conflictsByStatus && conflicts.conflictsByStatus.length > 0 && (
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="h6" gutterBottom>
                        Conflicts by Status
                      </Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2, mt: 2 }}>
                        {conflicts.conflictsByStatus.map((status) => (
                          <Paper variant="outlined" sx={{ p: 2 }} key={status.status}>
                            <Typography variant="body2" color="text.secondary" gutterBottom>
                              {status.status}
                            </Typography>
                            <Typography variant="h5" sx={{ fontWeight: 600, color: 'error.main' }}>
                              {status.count}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {status.percentage.toFixed(1)}%
                            </Typography>
                          </Paper>
                        ))}
                      </Box>
                    </Box>
                  )}

                  {/* Conflicts by Training Level */}
                  {conflicts.conflictsByTrainingLevel && conflicts.conflictsByTrainingLevel.length > 0 && (
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="h6" gutterBottom>
                        Conflicts by Training Level
                      </Typography>
                      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mt: 2 }}>
                        {conflicts.conflictsByTrainingLevel.map((level) => (
                          <Paper variant="outlined" sx={{ p: 2 }} key={level.trainingLevel}>
                            <Typography variant="subtitle2" fontWeight={600} gutterBottom>
                              {level.trainingLevel.replace(/_/g, ' ')}
                            </Typography>
                            <Typography variant="h6" sx={{ fontWeight: 600, color: 'error.main' }}>
                              {level.count}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {level.percentage.toFixed(1)}% of conflicts
                            </Typography>
                          </Paper>
                        ))}
                      </Box>
                    </Box>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Weather Analytics Section */}
            {stats && patterns && (
              <>
                <Box sx={{ mb: 4 }}>
                  <Typography variant="h5" component="h2" gutterBottom sx={{ fontWeight: 600 }}>
                    Weather Analytics
                  </Typography>
                </Box>

                {/* Summary Cards */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 3, mb: 4 }}>
              <Card>
                <CardContent>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Total Evaluations
                    </Typography>
                    <Typography variant="h4" sx={{ fontWeight: 700 }}>
                      {stats?.totalEvaluations?.toLocaleString() ?? '0'}
                    </Typography>
                  </CardContent>
                </Card>

              <Card>
                <CardContent>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Total Flights
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>
                    {stats?.totalFlights?.toLocaleString() ?? '0'}
                  </Typography>
                </CardContent>
              </Card>

              <Card>
                <CardContent>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Average Risk Score
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>
                    {stats?.averageRiskScore?.toFixed(1) ?? '0.0'}
                  </Typography>
                </CardContent>
              </Card>

              <Card>
                <CardContent>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    High Risk Evaluations
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 700, color: 'error.main' }}>
                    {stats?.riskDistribution?.highRisk ?? 0}
                  </Typography>
                </CardContent>
              </Card>
            </Box>

            {/* Risk Distribution */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 3, mb: 4 }}>
              <Card>
                <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Risk Distribution
                    </Typography>
                    <Stack spacing={2} sx={{ mt: 2 }}>
                      <Box>
                        <Stack direction="row" justifyContent="space-between" mb={1}>
                          <Typography variant="body2">Safe</Typography>
                          <Typography variant="body2" fontWeight={600}>
                            {stats?.riskDistribution?.safe ?? 0} (
                            {stats?.totalEvaluations && stats.totalEvaluations > 0
                              ? ((stats.riskDistribution.safe / stats.totalEvaluations) * 100).toFixed(1)
                              : '0.0'}%)
                          </Typography>
                        </Stack>
                        <Box
                          sx={{
                            height: 8,
                            bgcolor: 'success.main',
                            borderRadius: 1,
                            width: stats?.totalEvaluations && stats.totalEvaluations > 0
                              ? `${(stats.riskDistribution.safe / stats.totalEvaluations) * 100}%`
                              : '0%',
                          }}
                        />
                      </Box>
                      <Box>
                        <Stack direction="row" justifyContent="space-between" mb={1}>
                          <Typography variant="body2">Caution</Typography>
                          <Typography variant="body2" fontWeight={600}>
                            {stats?.riskDistribution?.caution ?? 0} (
                            {stats?.totalEvaluations && stats.totalEvaluations > 0
                              ? ((stats.riskDistribution.caution / stats.totalEvaluations) * 100).toFixed(1)
                              : '0.0'}%)
                          </Typography>
                        </Stack>
                        <Box
                          sx={{
                            height: 8,
                            bgcolor: 'warning.main',
                            borderRadius: 1,
                            width: stats?.totalEvaluations && stats.totalEvaluations > 0
                              ? `${(stats.riskDistribution.caution / stats.totalEvaluations) * 100}%`
                              : '0%',
                          }}
                        />
                      </Box>
                      <Box>
                        <Stack direction="row" justifyContent="space-between" mb={1}>
                          <Typography variant="body2">High Risk</Typography>
                          <Typography variant="body2" fontWeight={600}>
                            {stats?.riskDistribution?.highRisk ?? 0} (
                            {stats?.totalEvaluations && stats.totalEvaluations > 0
                              ? ((stats.riskDistribution.highRisk / stats.totalEvaluations) * 100).toFixed(1)
                              : '0.0'}%)
                          </Typography>
                        </Stack>
                        <Box
                          sx={{
                            height: 8,
                            bgcolor: 'error.main',
                            borderRadius: 1,
                            width: stats?.totalEvaluations && stats.totalEvaluations > 0
                              ? `${(stats.riskDistribution.highRisk / stats.totalEvaluations) * 100}%`
                              : '0%',
                          }}
                        />
                      </Box>
                    </Stack>
                  </CardContent>
                </Card>

              {/* High Risk Patterns */}
              <Card>
                <CardContent>
                    <Typography variant="h6" gutterBottom>
                      High Risk Patterns
                    </Typography>
                    <Stack spacing={2} sx={{ mt: 2 }}>
                      {patterns?.commonFactors && Object.entries(patterns.commonFactors).map(([factor, count]) => (
                        <Box key={factor}>
                          <Stack direction="row" justifyContent="space-between" mb={1}>
                            <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                              {factor.replace(/([A-Z])/g, ' $1').trim()}
                            </Typography>
                            <Typography variant="body2" fontWeight={600}>
                              {count ?? 0}
                            </Typography>
                          </Stack>
                          <Box
                            sx={{
                              height: 8,
                              bgcolor: 'error.main',
                              borderRadius: 1,
                              width: patterns?.totalHighRisk && patterns.totalHighRisk > 0
                                ? `${((count ?? 0) / patterns.totalHighRisk) * 100}%`
                                : '0%',
                            }}
                          />
                        </Box>
                      ))}
                    </Stack>
                  </CardContent>
                </Card>
            </Box>

            {/* By Training Level */}
            {stats?.byTrainingLevel && stats.byTrainingLevel.length > 0 && (
              <Card sx={{ mb: 4 }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Statistics by Training Level
                  </Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 2, mt: 1 }}>
                    {stats.byTrainingLevel.map((level) => (
                      <Paper variant="outlined" sx={{ p: 2 }} key={level.trainingLevel}>
                        <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                          {level.trainingLevel.replace(/_/g, ' ')}
                        </Typography>
                        <Stack spacing={1}>
                          <Typography variant="body2">
                            Total: <strong>{level.total}</strong>
                          </Typography>
                          <Typography variant="body2">
                            Avg Score: <strong>{level.averageScore.toFixed(1)}</strong>
                          </Typography>
                          <Stack direction="row" spacing={1} flexWrap="wrap">
                            <Chip label={`Safe: ${level.riskDistribution.safe}`} size="small" color="success" />
                            <Chip
                              label={`Caution: ${level.riskDistribution.caution}`}
                              size="small"
                              color="warning"
                            />
                            <Chip
                              label={`High: ${level.riskDistribution.highRisk}`}
                              size="small"
                              color="error"
                            />
                          </Stack>
                        </Stack>
                      </Paper>
                    ))}
                  </Box>
                </CardContent>
              </Card>
            )}
              </>
            )}
          </>
        )}
      </Container>
    </DashboardLayout>
  );
}

