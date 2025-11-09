import { useState, useEffect } from 'react';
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
        rescheduleId: rescheduleOptions.rescheduleId, // Use the actual reschedule ID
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {flight.departureLocation} → {flight.arrivalLocation}
            </h2>
            <p className="text-sm text-gray-600 mt-1">Flight Details</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Flight Info */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-gray-600">Scheduled Date</p>
              <p className="text-lg text-gray-900">{formatDate(flight.scheduledDate)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">Status</p>
              <p className="text-lg text-gray-900">{flight.status}</p>
            </div>
            {flight.student && (
              <div>
                <p className="text-sm font-medium text-gray-600">Student</p>
                <p className="text-lg text-gray-900">{flight.student.name}</p>
                <p className="text-sm text-gray-500">{flight.student.trainingLevel}</p>
              </div>
            )}
            {flight.instructor && (
              <div>
                <p className="text-sm font-medium text-gray-600">Instructor</p>
                <p className="text-lg text-gray-900">{flight.instructor.name}</p>
              </div>
            )}
          </div>

          {/* Weather Evaluation */}
          <div className="border-t border-gray-200 pt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Weather Evaluation</h3>
            {loading ? (
              <p className="text-gray-600">Loading weather data...</p>
            ) : weather ? (
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <RiskIndicator
                    level={weather.currentRiskLevel}
                    score={weather.currentRiskScore}
                    size="md"
                  />
                  {weather.evaluation && (
                    <div className="text-sm text-gray-600">
                      <p>Hours until flight: {weather.evaluation.hoursUntilFlight.toFixed(1)}</p>
                      <p>Within 24h window: {weather.evaluation.isWithin24Hours ? 'Yes' : 'No'}</p>
                    </div>
                  )}
                </div>
                {weather.lastEvaluatedAt && (
                  <p className="text-sm text-gray-500">
                    Last evaluated: {formatDate(weather.lastEvaluatedAt)}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-gray-600">No weather data available</p>
            )}
          </div>

          {/* Reschedule Options */}
          {flight.currentRiskLevel === 'HIGH_RISK' && (
            <div className="border-t border-gray-200 pt-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Reschedule Options</h3>
                {!rescheduleOptions && (
                  <button
                    onClick={handleGenerateReschedule}
                    disabled={loadingReschedule}
                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50"
                  >
                    {loadingReschedule ? 'Generating...' : 'Generate Options'}
                  </button>
                )}
              </div>

              {rescheduleOptions && rescheduleOptions.options.length > 0 ? (
                <div className="space-y-3">
                  {rescheduleOptions.options.map((option, index) => (
                    <div
                      key={index}
                      className={`border-2 rounded-lg p-4 cursor-pointer transition-colors ${
                        selectedOption === index
                          ? 'border-primary-600 bg-primary-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => setSelectedOption(index)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-semibold text-gray-900">
                            Option {index + 1}: {formatDate(option.date)}
                          </p>
                          <p className="text-sm text-gray-600 mt-1">{option.reasoning}</p>
                          {option.estimatedRiskScore !== undefined && (
                            <p className="text-xs text-gray-500 mt-2">
                              Estimated Risk: {option.estimatedRiskScore}/100
                            </p>
                          )}
                        </div>
                        <input
                          type="radio"
                          checked={selectedOption === index}
                          onChange={() => setSelectedOption(index)}
                          className="mt-1"
                        />
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={handleConfirmReschedule}
                    disabled={selectedOption === null || loadingReschedule}
                    className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loadingReschedule ? 'Confirming...' : 'Confirm Reschedule'}
                  </button>
                </div>
              ) : rescheduleOptions ? (
                <p className="text-gray-600">No reschedule options available</p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

