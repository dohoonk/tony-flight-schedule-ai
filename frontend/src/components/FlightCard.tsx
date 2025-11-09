import { useState } from 'react';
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'SCHEDULED':
        return 'bg-blue-100 text-blue-800';
      case 'CONFIRMED':
        return 'bg-green-100 text-green-800';
      case 'CANCELLED':
        return 'bg-red-100 text-red-800';
      case 'RESCHEDULED':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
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
      <div className="bg-white rounded-lg shadow-lg hover:shadow-xl transition-shadow p-6 border-2 border-blue-400 mb-4" style={{ minHeight: '200px' }}>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-4 mb-3 flex-wrap">
              <h3 className="text-xl font-semibold text-gray-900">
                {flight.departureLocation} → {flight.arrivalLocation}
              </h3>
              {riskLevel && (
                <RiskIndicator
                  level={riskLevel}
                  score={flight.currentRiskScore}
                  size="sm"
                />
              )}
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(flight.status)}`}>
                {flight.status}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600 mb-4">
              <div>
                <p className="font-medium text-gray-900">Scheduled</p>
                <p>{formatDate(flight.scheduledDate)}</p>
              </div>
              {flight.student && (
                <div>
                  <p className="font-medium text-gray-900">Student</p>
                  <p>{flight.student.name}</p>
                  <p className="text-xs text-gray-500">{flight.student.trainingLevel}</p>
                </div>
              )}
              {flight.instructor && (
                <div>
                  <p className="font-medium text-gray-900">Instructor</p>
                  <p>{flight.instructor.name}</p>
                </div>
              )}
              <div>
                <p className="font-medium text-gray-900">Risk Score</p>
                {flight.currentRiskScore !== undefined && flight.currentRiskScore !== null ? (
                  <p className="text-lg font-bold">{flight.currentRiskScore}/100</p>
                ) : (
                  <p className="text-sm text-gray-500 italic">Not evaluated yet</p>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowDetails(true)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
              >
                View Details
              </button>
              <button
                onClick={handleRefreshWeather}
                disabled={refreshing}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm font-medium disabled:opacity-50"
              >
                {refreshing ? 'Refreshing...' : 'Refresh Weather'}
              </button>
              {flight.currentRiskLevel === 'HIGH_RISK' && (
                <button
                  onClick={() => setShowDetails(true)}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium"
                >
                  View Reschedule Options
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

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

