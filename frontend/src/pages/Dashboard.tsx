import { useState, useEffect } from 'react';
import {
  Container,
  Box,
  Typography,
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
  Stack,
  Chip,
} from '@mui/material';
import ViewModuleIcon from '@mui/icons-material/ViewModule';
import TableChartIcon from '@mui/icons-material/TableChart';
import RefreshIcon from '@mui/icons-material/Refresh';
import FilterListIcon from '@mui/icons-material/FilterList';
import AddIcon from '@mui/icons-material/Add';
import { flightAPI, Flight } from '../services/api/flights';
import FlightCard from '../components/FlightCard';
import FlightsDataGrid from '../components/FlightsDataGrid';
import RiskIndicator from '../components/RiskIndicator';
import FlightDetailsModal from '../components/FlightDetailsModal';
import CreateFlightDialog from '../components/CreateFlightDialog';
import { apiClient } from '../services/api/client';
import { weatherAPI } from '../services/api/weather';

type ViewMode = 'cards' | 'table';

export default function Dashboard() {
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
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Paper 
          elevation={0}
          sx={{ 
            p: 4, 
            textAlign: 'center', 
            borderRadius: 3,
            border: 1,
            borderColor: 'divider',
          }}
        >
          <Typography variant="h4" component="h2" gutterBottom fontWeight={600}>
            Authentication Required
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            Please authenticate to view and manage your flight schedules.
          </Typography>
          <Button
            variant="contained"
            size="large"
            onClick={() => {
              const testToken = prompt('Enter JWT token (get it with: cd backend && npm run test:auth):');
              if (testToken) {
                apiClient.setToken(testToken);
                loadFlights();
              }
            }}
            sx={{ mb: 2 }}
          >
            Authenticate
          </Button>
          <Typography variant="caption" color="text.secondary" display="block">
            💡 Run <code style={{ background: '#f5f5f5', padding: '2px 4px', borderRadius: '4px' }}>cd backend && npm run test:auth</code> to generate a token
          </Typography>
        </Paper>
      </Container>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>

      {/* Main Content */}
      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Page Header */}
        <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h4" component="h1" gutterBottom fontWeight={700}>
              Flight Dashboard
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Monitor and manage your flight schedules with real-time weather risk assessment
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setCreateDialogOpen(true)}
            size="large"
            sx={{ alignSelf: 'flex-start' }}
          >
            Create Flight
          </Button>
        </Box>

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

        {/* Filters and Controls */}
        <Card elevation={0} sx={{ mb: 3, border: 1, borderColor: 'divider' }}>
          <CardContent>
            <Stack 
              direction={{ xs: 'column', md: 'row' }} 
              spacing={2} 
              alignItems={{ xs: 'stretch', md: 'center' }}
              justifyContent="space-between"
            >
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ flexGrow: 1 }}>
                <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 150 } }}>
                  <InputLabel>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <FilterListIcon fontSize="small" />
                      Status
                    </Box>
                  </InputLabel>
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
                <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 150 } }}>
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
                  onClick={loadFlights}
                  startIcon={<RefreshIcon />}
                  sx={{ minWidth: { xs: '100%', sm: 'auto' } }}
                >
                  Refresh
                </Button>
              </Stack>
              <ToggleButtonGroup
                value={viewMode}
                exclusive
                onChange={(e, newView) => {
                  if (newView !== null) setViewMode(newView);
                }}
                size="small"
                sx={{ alignSelf: { xs: 'stretch', md: 'center' } }}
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
            </Stack>
            {/* Active Filters Display */}
            {(filters.status || filters.riskLevel) && (
              <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Typography variant="caption" color="text.secondary">
                  Active filters:
                </Typography>
                {filters.status && (
                  <Chip
                    label={`Status: ${filters.status}`}
                    size="small"
                    onDelete={() => setFilters({ ...filters, status: '' })}
                  />
                )}
                {filters.riskLevel && (
                  <Chip
                    label={`Risk: ${filters.riskLevel}`}
                    size="small"
                    onDelete={() => setFilters({ ...filters, riskLevel: '' })}
                  />
                )}
              </Box>
            )}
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
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Showing <strong>{filteredFlights.length}</strong> of <strong>{flights.length}</strong> flights
              </Typography>
            </Box>
            {viewMode === 'cards' ? (
              <Grid container spacing={2}>
                {filteredFlights.map((flight) => {
                  console.log('🎫 Rendering flight:', flight.id, flight.departureLocation, '→', flight.arrivalLocation);
                  return (
                    <Grid item xs={12} key={flight.id} sx={{ display: 'flex' }}>
                      <FlightCard flight={flight} onUpdate={loadFlights} />
                    </Grid>
                  );
                })}
              </Grid>
            ) : (
              <Card elevation={0} sx={{ border: 1, borderColor: 'divider' }}>
                <CardContent sx={{ p: 0 }}>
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

