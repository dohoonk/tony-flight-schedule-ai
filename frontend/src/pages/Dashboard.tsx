import { useState, useEffect } from 'react';
import {
  Container,
  Box,
  Typography,
  AppBar,
  Toolbar,
  Button,
  Card,
  CardContent,
  Grid,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Alert,
  CircularProgress,
  Paper,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import ViewModuleIcon from '@mui/icons-material/ViewModule';
import TableChartIcon from '@mui/icons-material/TableChart';
import { flightAPI, Flight } from '../services/api/flights';
import FlightCard from '../components/FlightCard';
import FlightsDataGrid from '../components/FlightsDataGrid';
import RiskIndicator from '../components/RiskIndicator';
import FlightDetailsModal from '../components/FlightDetailsModal';
import CreateFlightDialog from '../components/CreateFlightDialog';
import { apiClient } from '../services/api/client';
import { weatherAPI } from '../services/api/weather';
import { useNavigate } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import AnalyticsIcon from '@mui/icons-material/Analytics';

type ViewMode = 'cards' | 'table';

export default function Dashboard() {
  const navigate = useNavigate();
  const [flights, setFlights] = useState<Flight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [selectedFlight, setSelectedFlight] = useState<Flight | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [students, setStudents] = useState<Array<{ id: string; name: string; email: string; trainingLevel: string }>>([]);
  const [instructors, setInstructors] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [filters, setFilters] = useState({
    status: '',
    riskLevel: '',
  });

  useEffect(() => {
    // Only load flights if authenticated
    if (apiClient.isAuthenticated()) {
      loadFlights();
      loadStudentsAndInstructors();
    }
  }, [filters]);

  const loadStudentsAndInstructors = async () => {
    // Extract unique students and instructors from flights
    const uniqueStudents = new Map<string, { id: string; name: string; email: string; trainingLevel: string }>();
    const uniqueInstructors = new Map<string, { id: string; name: string; email: string }>();

    flights.forEach((flight) => {
      if (flight.student) {
        uniqueStudents.set(flight.student.id, flight.student);
      }
      if (flight.instructor) {
        uniqueInstructors.set(flight.instructor.id, flight.instructor);
      }
    });

    setStudents(Array.from(uniqueStudents.values()));
    setInstructors(Array.from(uniqueInstructors.values()));
  };

  const loadFlights = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await flightAPI.list({
        status: filters.status || undefined,
        limit: 50,
      });
      console.log('📊 API Response:', response);
      console.log('✈️ Flights received:', response.flights?.length || 0);
      if (response.flights && response.flights.length > 0) {
        console.log('First flight:', response.flights[0]);
      }
      setFlights(response.flights || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load flights');
      console.error('Error loading flights:', err);
      console.error('Error details:', err.response?.data);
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

  // Debug logging
  useEffect(() => {
    console.log('🔍 Current state:', {
      flightsCount: flights.length,
      filteredCount: filteredFlights.length,
      loading,
      error,
      authenticated: apiClient.isAuthenticated(),
    });
  }, [flights, filteredFlights, loading, error]);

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

  // Debug: Log risk summary
  useEffect(() => {
    if (flights.length > 0) {
      console.log('📊 Risk Summary:', {
        total: flights.length,
        filtered: filteredFlights.length,
        highRisk: highRiskFlights.length,
        caution: cautionFlights.length,
        safe: safeFlights.length,
      });
    }
  }, [flights, filteredFlights, highRiskFlights, cautionFlights, safeFlights]);

  if (!apiClient.isAuthenticated()) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'background.default',
        }}
      >
        <Paper sx={{ p: 4, textAlign: 'center', maxWidth: 500 }}>
          <Typography variant="h4" component="h2" gutterBottom>
            Authentication Required
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            Please set your authentication token to view flights.
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Button
              variant="contained"
              onClick={() => {
                const testToken = prompt('Enter JWT token (get it with: cd backend && npm run test:auth):');
                if (testToken) {
                  apiClient.setToken(testToken);
                  loadFlights();
                }
              }}
            >
              Set Token
            </Button>
            <Typography variant="caption" color="text.secondary">
              💡 Run <code style={{ background: '#f5f5f5', padding: '2px 4px', borderRadius: '4px' }}>cd backend && npm run test:auth</code> to generate a token
            </Typography>
          </Box>
        </Paper>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Header */}
      <AppBar position="static" elevation={1} sx={{ bgcolor: 'background.paper', color: 'text.primary' }}>
        <Toolbar>
          <Box sx={{ flexGrow: 1 }}>
            <Typography variant="h5" component="h1" fontWeight="bold">
              Flight Schedule Pro
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Weather Watch Dashboard
            </Typography>
          </Box>
          {apiClient.isAuthenticated() && (
            <>
              <Button
                color="inherit"
                startIcon={<AddIcon />}
                onClick={() => setCreateDialogOpen(true)}
                sx={{ mr: 1 }}
              >
                Create Flight
              </Button>
              <Button
                color="inherit"
                startIcon={<AnalyticsIcon />}
                onClick={() => navigate('/analytics')}
                sx={{ mr: 1 }}
              >
                Analytics
              </Button>
            </>
          )}
          <Button
            color="inherit"
            onClick={() => {
              if (apiClient.isAuthenticated()) {
                apiClient.clearToken();
                window.location.reload();
              } else {
                const token = prompt('Enter JWT token:');
                if (token) {
                  apiClient.setToken(token);
                  loadFlights();
                  loadStudentsAndInstructors();
                }
              }
            }}
          >
            {apiClient.isAuthenticated() ? 'Logout' : 'Authenticate'}
          </Button>
        </Toolbar>
      </AppBar>

      {/* Main Content */}
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Risk Summary */}
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={4}>
            <Card sx={{ borderLeft: 4, borderColor: 'error.main' }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      High Risk
                    </Typography>
                    <Typography variant="h3" color="error.main" fontWeight="bold" sx={{ mt: 1 }}>
                      {highRiskFlights.length}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                      Total: {flights.length}
                    </Typography>
                  </Box>
                  <RiskIndicator level="HIGH_RISK" size="lg" />
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card sx={{ borderLeft: 4, borderColor: 'warning.main' }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Caution
                    </Typography>
                    <Typography variant="h3" color="warning.main" fontWeight="bold" sx={{ mt: 1 }}>
                      {cautionFlights.length}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                      Filtered: {filteredFlights.length}
                    </Typography>
                  </Box>
                  <RiskIndicator level="CAUTION" size="lg" />
                </Box>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card sx={{ borderLeft: 4, borderColor: 'success.main' }}>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box>
                    <Typography variant="body2" color="text.secondary">
                      Safe
                    </Typography>
                    <Typography variant="h3" color="success.main" fontWeight="bold" sx={{ mt: 1 }}>
                      {safeFlights.length}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                      Loading: {loading ? 'Yes' : 'No'}
                    </Typography>
                  </Box>
                  <RiskIndicator level="SAFE" size="lg" />
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Filters */}
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                <FormControl size="small" sx={{ minWidth: 150 }}>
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
                <FormControl size="small" sx={{ minWidth: 150 }}>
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
                <Button variant="contained" onClick={loadFlights}>
                  Refresh
                </Button>
              </Box>
              <ToggleButtonGroup
                value={viewMode}
                exclusive
                onChange={(e, newView) => {
                  if (newView !== null) setViewMode(newView);
                }}
                size="small"
              >
                <ToggleButton value="cards" aria-label="card view">
                  <ViewModuleIcon sx={{ mr: 1 }} />
                  Cards
                </ToggleButton>
                <ToggleButton value="table" aria-label="table view">
                  <TableChartIcon sx={{ mr: 1 }} />
                  Table
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>
          </CardContent>
        </Card>

        {/* Error Message */}
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {/* Flight List */}
        {loading ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 8 }}>
            <CircularProgress size={48} />
            <Typography variant="body1" color="text.secondary" sx={{ mt: 2 }}>
              Loading flights...
            </Typography>
          </Box>
        ) : filteredFlights.length === 0 ? (
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 6 }}>
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No flights found
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Total flights in database: {flights.length} | 
                Filtered: {filteredFlights.length} | 
                Active filters: {filters.status || 'none'} / {filters.riskLevel || 'none'}
              </Typography>
              {flights.length > 0 && (
                <Button
                  variant="contained"
                  onClick={() => setFilters({ status: '', riskLevel: '' })}
                  sx={{ mt: 2 }}
                >
                  Clear Filters
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Showing {filteredFlights.length} of {flights.length} flights
            </Typography>
            {viewMode === 'cards' ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {filteredFlights.map((flight) => {
                  console.log('🎫 Rendering flight:', flight.id, flight.departureLocation, '→', flight.arrivalLocation);
                  return (
                    <FlightCard key={flight.id} flight={flight} onUpdate={loadFlights} />
                  );
                })}
              </Box>
            ) : (
              <Card>
                <CardContent>
                  <FlightsDataGrid
                    flights={filteredFlights}
                    loading={loading}
                    onViewDetails={(flight) => setSelectedFlight(flight)}
                    onRefreshWeather={async (flightId) => {
                      try {
                        await weatherAPI.refresh(flightId);
                        await loadFlights();
                      } catch (error) {
                        console.error('Error refreshing weather:', error);
                      }
                    }}
                  />
                </CardContent>
              </Card>
            )}
          </Box>
        )}
      </Container>

      {/* Flight Details Modal */}
      {selectedFlight && (
        <FlightDetailsModal
          flight={selectedFlight}
          onClose={() => setSelectedFlight(null)}
          onUpdate={() => {
            loadFlights();
            setSelectedFlight(null);
          }}
        />
      )}

      {/* Create Flight Dialog */}
      <CreateFlightDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onSuccess={() => {
          loadFlights();
          loadStudentsAndInstructors();
        }}
        students={students}
        instructors={instructors}
      />
    </Box>
  );
}
