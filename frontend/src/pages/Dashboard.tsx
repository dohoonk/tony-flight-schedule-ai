import { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Alert,
  CircularProgress,
  Paper,
  Stack,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import WarningIcon from '@mui/icons-material/Warning';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AddIcon from '@mui/icons-material/Add';
import { flightAPI, Flight } from '../services/api/flights';
import { authAPI, UserInfo } from '../services/api/auth';
import FlightCard from '../components/FlightCard';
import BookFlightDialog from '../components/BookFlightDialog';
import { apiClient } from '../services/api/client';
import AuthScreen from '../components/AuthScreen';
import DashboardLayout from '../components/DashboardLayout';

export default function Dashboard() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [bookDialogOpen, setBookDialogOpen] = useState(false);
  const [filters, setFilters] = useState({
    status: '',
    riskLevel: '',
  });

  useEffect(() => {
    if (apiClient.isAuthenticated()) {
      loadUserInfo();
      loadFlights();
    }
  }, [filters]);

  const loadUserInfo = async () => {
    try {
      const response = await authAPI.getCurrentUser();
      setUserInfo(response.data);
    } catch (err) {
      console.error('Error loading user info:', err);
    }
  };

  const loadFlights = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await flightAPI.list({
        status: filters.status || undefined,
        limit: 50,
      });
      setFlights(response.flights || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load flights');
      console.error('Error loading flights:', err);
    } finally {
      setLoading(false);
    }
  };

  // Filter flights by risk level
  const filteredFlights = flights.filter((flight) => {
    if (filters.riskLevel && flight.currentRiskLevel) {
      return flight.currentRiskLevel === filters.riskLevel;
    }
    return true;
  });

  // Group flights by risk level
  const highRiskFlights = filteredFlights.filter(
    (f) => f.currentRiskLevel === 'HIGH_RISK'
  );
  const cautionFlights = filteredFlights.filter(
    (f) => f.currentRiskLevel === 'CAUTION'
  );
  const safeFlights = filteredFlights.filter(
    (f) => f.currentRiskLevel === 'SAFE' || !f.currentRiskLevel
  );

  if (!apiClient.isAuthenticated()) {
    return <AuthScreen onAuthenticated={loadFlights} />;
  }

  return (
    <DashboardLayout>
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Risk Summary Cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 3, mb: 4 }}>
            <Card
              sx={{
                height: '100%',
                borderLeft: 4,
                borderColor: 'error.main',
                transition: 'transform 0.2s, box-shadow 0.2s',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: 4,
                },
              }}
            >
              <CardContent>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Box>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      High Risk Flights
                    </Typography>
                    <Typography variant="h3" component="div" color="error.main" sx={{ fontWeight: 700 }}>
                      {highRiskFlights.length}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Requires immediate attention
                    </Typography>
                  </Box>
                  <WarningIcon sx={{ fontSize: 48, color: 'error.main', opacity: 0.3 }} />
                </Stack>
              </CardContent>
            </Card>

          <Card
              sx={{
                height: '100%',
                borderLeft: 4,
                borderColor: 'warning.main',
                transition: 'transform 0.2s, box-shadow 0.2s',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: 4,
                },
              }}
            >
              <CardContent>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Box>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Caution Flights
                    </Typography>
                    <Typography variant="h3" component="div" color="warning.main" sx={{ fontWeight: 700 }}>
                      {cautionFlights.length}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Monitor closely
                    </Typography>
                  </Box>
                  <WarningIcon sx={{ fontSize: 48, color: 'warning.main', opacity: 0.3 }} />
                </Stack>
              </CardContent>
            </Card>

          <Card
              sx={{
                height: '100%',
                borderLeft: 4,
                borderColor: 'success.main',
                transition: 'transform 0.2s, box-shadow 0.2s',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: 4,
                },
              }}
            >
              <CardContent>
                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Box>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      Safe Flights
                    </Typography>
                    <Typography variant="h3" component="div" color="success.main" sx={{ fontWeight: 700 }}>
                      {safeFlights.length}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      All clear
                    </Typography>
                  </Box>
                  <CheckCircleIcon sx={{ fontSize: 48, color: 'success.main', opacity: 0.3 }} />
                </Stack>
              </CardContent>
            </Card>
        </Box>

        {/* Book Flight Button (for students) */}
        {userInfo?.role === 'student' && (
          <Box sx={{ mb: 3, display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              size="large"
              startIcon={<AddIcon />}
              onClick={() => setBookDialogOpen(true)}
            >
              Book New Flight
            </Button>
          </Box>
        )}

        {/* Filters */}
        <Paper elevation={1} sx={{ p: 3, mb: 3 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="flex-end">
            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="SCHEDULED">Scheduled</MenuItem>
                <MenuItem value="CONFIRMED">Confirmed</MenuItem>
                <MenuItem value="CANCELLED">Cancelled</MenuItem>
                <MenuItem value="RESCHEDULED">Rescheduled</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 200 }}>
              <InputLabel>Risk Level</InputLabel>
              <Select
                value={filters.riskLevel}
                label="Risk Level"
                onChange={(e) => setFilters({ ...filters, riskLevel: e.target.value })}
              >
                <MenuItem value="">All Risk Levels</MenuItem>
                <MenuItem value="HIGH_RISK">High Risk</MenuItem>
                <MenuItem value="CAUTION">Caution</MenuItem>
                <MenuItem value="SAFE">Safe</MenuItem>
              </Select>
            </FormControl>

            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={loadFlights}
              disabled={loading}
            >
              Refresh
            </Button>

            {(filters.status || filters.riskLevel) && (
              <Button
                variant="text"
                onClick={() => setFilters({ status: '', riskLevel: '' })}
                size="small"
              >
                Clear Filters
              </Button>
            )}
          </Stack>
        </Paper>

        {/* Error Message */}
        {error && (
          <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Results Count */}
        {!loading && filteredFlights.length > 0 && (
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              Showing <strong>{filteredFlights.length}</strong> of <strong>{flights.length}</strong> flights
            </Typography>
          </Box>
        )}

        {/* Flight List */}
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
            <Stack alignItems="center" spacing={2}>
              <CircularProgress size={60} />
              <Typography variant="body1" color="text.secondary">
                Loading flights...
              </Typography>
            </Stack>
          </Box>
        ) : filteredFlights.length === 0 ? (
          <Paper sx={{ p: 6, textAlign: 'center' }}>
            <Typography variant="h6" color="text.secondary" gutterBottom>
              No flights found
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              {flights.length > 0
                ? `No flights match your filters. Total flights: ${flights.length}`
                : 'No flights in the system'}
            </Typography>
            {flights.length > 0 && (
              <Button variant="outlined" onClick={() => setFilters({ status: '', riskLevel: '' })}>
                Clear Filters
              </Button>
            )}
          </Paper>
        ) : (
          <Stack spacing={2}>
            {filteredFlights.map((flight) => (
              <FlightCard key={flight.id} flight={flight} onUpdate={loadFlights} />
            ))}
          </Stack>
        )}
      </Container>

      {/* Book Flight Dialog */}
      <BookFlightDialog
        open={bookDialogOpen}
        onClose={() => setBookDialogOpen(false)}
        onSuccess={() => {
          loadFlights();
          setBookDialogOpen(false);
        }}
      />
    </DashboardLayout>
  );
}
