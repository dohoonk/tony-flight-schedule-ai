import { useState, useEffect } from 'react';
import { flightAPI, Flight } from '../services/api/flights';
import FlightCard from '../components/FlightCard';
import RiskIndicator from '../components/RiskIndicator';
import { apiClient } from '../services/api/client';

export default function Dashboard() {
  const [flights, setFlights] = useState<Flight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    status: '',
    riskLevel: '',
  });

  useEffect(() => {
    // Only load flights if authenticated
    if (apiClient.isAuthenticated()) {
      loadFlights();
    }
  }, [filters]);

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
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Authentication Required</h2>
          <p className="text-gray-600 mb-4">Please set your authentication token to view flights.</p>
          <div className="space-y-4">
            <button
              onClick={() => {
                // For testing: Set a test token
                const testToken = prompt('Enter JWT token (get it with: cd backend && npm run test:auth):');
                if (testToken) {
                  apiClient.setToken(testToken);
                  loadFlights();
                }
              }}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
            >
              Set Token
            </button>
            <p className="text-sm text-gray-600">
              💡 Run <code className="bg-gray-100 px-2 py-1 rounded">cd backend && npm run test:auth</code> to generate a token
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Flight Schedule Pro</h1>
              <p className="text-sm text-gray-600 mt-1">Weather Watch Dashboard</p>
            </div>
            <button
              onClick={() => {
                apiClient.clearToken();
                window.location.reload();
              }}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Risk Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-risk-high">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">High Risk</p>
                <p className="text-3xl font-bold text-risk-high mt-2">{highRiskFlights.length}</p>
                <p className="text-xs text-gray-500 mt-1">Total: {flights.length}</p>
              </div>
              <RiskIndicator level="HIGH_RISK" size="lg" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-risk-caution">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Caution</p>
                <p className="text-3xl font-bold text-risk-caution mt-2">{cautionFlights.length}</p>
                <p className="text-xs text-gray-500 mt-1">Filtered: {filteredFlights.length}</p>
              </div>
              <RiskIndicator level="CAUTION" size="lg" />
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-risk-safe">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Safe</p>
                <p className="text-3xl font-bold text-risk-safe mt-2">{safeFlights.length}</p>
                <p className="text-xs text-gray-500 mt-1">Loading: {loading ? 'Yes' : 'No'}</p>
              </div>
              <RiskIndicator level="SAFE" size="lg" />
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex flex-wrap gap-4">
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">All Statuses</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="RESCHEDULED">Rescheduled</option>
            </select>
            <select
              value={filters.riskLevel}
              onChange={(e) => setFilters({ ...filters, riskLevel: e.target.value })}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">All Risk Levels</option>
              <option value="HIGH_RISK">High Risk</option>
              <option value="CAUTION">Caution</option>
              <option value="SAFE">Safe</option>
            </select>
            <button
              onClick={loadFlights}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Flight List */}
        {loading ? (
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            <p className="mt-4 text-gray-600">Loading flights...</p>
          </div>
        ) : filteredFlights.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-gray-600 mb-2">No flights found</p>
            <p className="text-sm text-gray-500">
              Total flights in database: {flights.length} | 
              Filtered: {filteredFlights.length} | 
              Active filters: {filters.status || 'none'} / {filters.riskLevel || 'none'}
            </p>
            {flights.length > 0 && (
              <button
                onClick={() => setFilters({ status: '', riskLevel: '' })}
                className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="mb-4 text-sm text-gray-600">
              Showing {filteredFlights.length} of {flights.length} flights
            </div>
            {filteredFlights.map((flight) => {
              console.log('🎫 Rendering flight:', flight.id, flight.departureLocation, '→', flight.arrivalLocation);
              return (
                <FlightCard key={flight.id} flight={flight} onUpdate={loadFlights} />
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

