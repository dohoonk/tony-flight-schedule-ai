import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Stack,
  Alert,
  Box,
  Typography,
  Paper,
  Chip,
  CircularProgress,
  IconButton,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { flightAPI, CreateFlightRequest } from '../services/api/flights';
import { instructorsAPI, Instructor, InstructorAvailabilityResponse } from '../services/api/instructors';
import { format, addDays, startOfWeek, eachDayOfInterval, isSameDay, parseISO } from 'date-fns';

interface BookFlightDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

// Common airport coordinates (ICAO codes)
const AIRPORTS: Record<string, { lat: number; lon: number; name: string }> = {
  KJFK: { lat: 40.6413, lon: -73.7781, name: 'John F. Kennedy International Airport' },
  KLAX: { lat: 34.0522, lon: -118.2437, name: 'Los Angeles International Airport' },
  KSFO: { lat: 37.6213, lon: -122.379, name: 'San Francisco International Airport' },
  KSEA: { lat: 47.4502, lon: -122.3088, name: 'Seattle-Tacoma International Airport' },
  KORD: { lat: 41.9742, lon: -87.9073, name: "Chicago O'Hare International Airport" },
  KDFW: { lat: 32.8998, lon: -97.0403, name: 'Dallas/Fort Worth International Airport' },
  KMIA: { lat: 25.7959, lon: -80.287, name: 'Miami International Airport' },
  KBOS: { lat: 42.3656, lon: -71.0096, name: 'Logan International Airport' },
  KDEN: { lat: 39.8561, lon: -104.6737, name: 'Denver International Airport' },
  KATL: { lat: 33.6407, lon: -84.4277, name: 'Hartsfield-Jackson Atlanta International Airport' },
};

type Step = 'instructor' | 'calendar' | 'airports';

export default function BookFlightDialog({ open, onClose, onSuccess }: BookFlightDialogProps) {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('instructor');
  const [selectedInstructor, setSelectedInstructor] = useState<Instructor | null>(null);
  const [availability, setAvailability] = useState<InstructorAvailabilityResponse | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [selectedDateTime, setSelectedDateTime] = useState<Date | null>(null);
  const [currentWeekStart, setCurrentWeekStart] = useState(startOfWeek(new Date(), { weekStartsOn: 0 }));
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const [formData, setFormData] = useState<Partial<CreateFlightRequest>>({
    instructorId: '',
    scheduledDate: null,
    departureLocation: '',
    arrivalLocation: '',
    departureLat: undefined,
    departureLon: undefined,
    arrivalLat: undefined,
    arrivalLon: undefined,
  });

  useEffect(() => {
    if (open) {
      loadInstructors();
      setStep('instructor');
      setSelectedInstructor(null);
      setAvailability(null);
      setSelectedDate(null);
      setSelectedTime(null);
      setSelectedDateTime(null);
      setExpandedDates(new Set());
      setFormData({
        instructorId: '',
        scheduledDate: null,
        departureLocation: '',
        arrivalLocation: '',
        departureLat: undefined,
        departureLon: undefined,
        arrivalLat: undefined,
        arrivalLon: undefined,
      });
    }
  }, [open]);

  const loadInstructors = async () => {
    try {
      const response = await instructorsAPI.list();
      setInstructors(response.data);
    } catch (err: any) {
      console.error('Error loading instructors:', err);
    }
  };

  const loadAvailability = async (instructorId: string) => {
    try {
      setLoadingAvailability(true);
      const start = new Date(currentWeekStart);
      const end = addDays(start, 13); // Show 2 weeks

      const response = await instructorsAPI.getAvailability(
        instructorId,
        start.toISOString(),
        end.toISOString(),
        2 // Default 2-hour flight duration
      );
      setAvailability(response);
    } catch (err: any) {
      console.error('Error loading availability:', err);
      setError('Failed to load instructor availability');
    } finally {
      setLoadingAvailability(false);
    }
  };

  const handleInstructorSelect = async (instructorId: string) => {
    const instructor = instructors.find((i) => i.id === instructorId);
    if (!instructor) return;

    setSelectedInstructor(instructor);
    setFormData((prev) => ({ ...prev, instructorId }));
    setStep('calendar');
    await loadAvailability(instructorId);
  };

  const handleTimeSlotSelect = (date: string, time: string, datetime: string) => {
    setSelectedDate(date);
    setSelectedTime(time);
    setSelectedDateTime(new Date(datetime));
    setFormData((prev) => ({ ...prev, scheduledDate: new Date(datetime) }));
    setStep('airports');
  };

  const handleAirportChange = (field: 'departureLocation' | 'arrivalLocation', value: string) => {
    setFormData((prev) => {
      const airport = AIRPORTS[value.toUpperCase()];
      if (airport) {
        if (field === 'departureLocation') {
          return {
            ...prev,
            departureLocation: value.toUpperCase(),
            departureLat: airport.lat,
            departureLon: airport.lon,
          };
        } else {
          return {
            ...prev,
            arrivalLocation: value.toUpperCase(),
            arrivalLat: airport.lat,
            arrivalLon: airport.lon,
          };
        }
      } else {
        return {
          ...prev,
          [field]: value,
        };
      }
    });
  };

  const handleManualCoordinateChange = (
    field: 'departureLat' | 'departureLon' | 'arrivalLat' | 'arrivalLon',
    value: string
  ) => {
    const numValue = parseFloat(value);
    if (!isNaN(numValue)) {
      setFormData((prev) => ({
        ...prev,
        [field]: numValue,
      }));
    }
  };

  const validateForm = (): boolean => {
    if (!formData.instructorId) {
      setError('Please select an instructor');
      return false;
    }
    if (!formData.scheduledDate) {
      setError('Please select a scheduled date and time');
      return false;
    }
    if (!formData.departureLocation) {
      setError('Please enter departure location');
      return false;
    }
    if (!formData.arrivalLocation) {
      setError('Please enter arrival location');
      return false;
    }
    if (!formData.departureLat || !formData.departureLon) {
      setError('Please enter departure coordinates or select a known airport');
      return false;
    }
    if (!formData.arrivalLat || !formData.arrivalLon) {
      setError('Please enter arrival coordinates or select a known airport');
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    setError(null);

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      await flightAPI.create({
        instructorId: formData.instructorId!,
        scheduledDate: (formData.scheduledDate as Date).toISOString(),
        departureLocation: formData.departureLocation!,
        departureLat: formData.departureLat!,
        departureLon: formData.departureLon!,
        arrivalLocation: formData.arrivalLocation!,
        arrivalLat: formData.arrivalLat!,
        arrivalLon: formData.arrivalLon!,
      });

      // Reset form
      setFormData({
        instructorId: '',
        scheduledDate: null,
        departureLocation: '',
        arrivalLocation: '',
        departureLat: undefined,
        departureLon: undefined,
        arrivalLat: undefined,
        arrivalLon: undefined,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to book flight. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setError(null);
      setFormData({
        instructorId: '',
        scheduledDate: null,
        departureLocation: '',
        arrivalLocation: '',
        departureLat: undefined,
        departureLon: undefined,
        arrivalLat: undefined,
        arrivalLon: undefined,
      });
      setStep('instructor');
      setSelectedInstructor(null);
      setAvailability(null);
      setSelectedDate(null);
      setSelectedTime(null);
      setSelectedDateTime(null);
      setExpandedDates(new Set());
      onClose();
    }
  };

  const getWeekDays = () => {
    const days = eachDayOfInterval({
      start: currentWeekStart,
      end: addDays(currentWeekStart, 6),
    });
    return days;
  };

  const getNextWeek = () => {
    setCurrentWeekStart(addDays(currentWeekStart, 7));
    if (selectedInstructor) {
      loadAvailability(selectedInstructor.id);
    }
  };

  const getPrevWeek = () => {
    setCurrentWeekStart(addDays(currentWeekStart, -7));
    if (selectedInstructor) {
      loadAvailability(selectedInstructor.id);
    }
  };

  const getTimeSlotsForDate = (date: string): string[] => {
    if (!availability) return [];
    return availability.slotsByDate[date] || [];
  };

  const renderInstructorSelection = () => (
    <Stack spacing={3}>
      <Typography variant="h6">Select an Instructor</Typography>
      <FormControl fullWidth required>
        <InputLabel>Instructor</InputLabel>
        <Select
          value={formData.instructorId || ''}
          label="Instructor"
          onChange={(e) => handleInstructorSelect(e.target.value)}
          disabled={loading}
        >
          {instructors.map((instructor) => (
            <MenuItem key={instructor.id} value={instructor.id}>
              {instructor.name} {instructor.email && `(${instructor.email})`}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    </Stack>
  );

  const renderCalendarView = () => {
    if (!selectedInstructor) return null;

    const weekDays = getWeekDays();
    const dayNames = ['S', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

    return (
      <Stack spacing={3}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h6">
            Select an appointment time
          </Typography>
          <Typography variant="caption" color="text.secondary">
            (GMT-06:00) Central Time - Chicago
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <IconButton onClick={getPrevWeek} disabled={loadingAvailability}>
            <ArrowBackIcon />
          </IconButton>
          <Typography variant="subtitle1" fontWeight={600}>
            {format(currentWeekStart, 'MMMM yyyy')}
          </Typography>
          <IconButton onClick={getNextWeek} disabled={loadingAvailability}>
            <ArrowForwardIcon />
          </IconButton>
        </Box>

        {loadingAvailability ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(1, 1fr)',
                sm: 'repeat(2, 1fr)',
                md: 'repeat(7, 1fr)',
              },
              gap: 1,
            }}
          >
            {weekDays.map((day, index) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const timeSlots = getTimeSlotsForDate(dateStr);
              const isSelected = selectedDate === dateStr;

              return (
                <Paper
                  key={dateStr}
                  variant="outlined"
                  sx={{
                    p: 1.5,
                    textAlign: 'center',
                    minHeight: 120,
                    bgcolor: isSelected ? 'primary.light' : 'background.paper',
                  }}
                >
                    <Typography variant="caption" color="text.secondary" display="block">
                      {dayNames[index]}
                    </Typography>
                    <Box
                      sx={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        bgcolor: isSelected ? 'primary.main' : 'transparent',
                        color: isSelected ? 'white' : 'text.primary',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        mx: 'auto',
                        my: 1,
                        fontWeight: isSelected ? 600 : 400,
                      }}
                    >
                      {format(day, 'd')}
                    </Box>
                    {timeSlots.length === 0 ? (
                      <Typography variant="caption" color="text.secondary">
                        —
                      </Typography>
                    ) : (
                      <Stack spacing={0.5} sx={{ mt: 1 }}>
                        {(expandedDates.has(dateStr) ? timeSlots : timeSlots.slice(0, 3)).map((time) => (
                          <Button
                            key={time}
                            size="small"
                            variant="outlined"
                            fullWidth
                            onClick={() => {
                              const slot = availability?.slots.find(
                                (s) => s.date === dateStr && s.time === time
                              );
                              if (slot) {
                                handleTimeSlotSelect(dateStr, time, slot.datetime);
                              }
                            }}
                            sx={{
                              fontSize: '0.75rem',
                              py: 0.5,
                              minHeight: 'auto',
                            }}
                          >
                            {time}
                          </Button>
                        ))}
                        {timeSlots.length > 3 && !expandedDates.has(dateStr) && (
                          <Button
                            size="small"
                            variant="text"
                            fullWidth
                            onClick={() => {
                              setExpandedDates((prev) => new Set(prev).add(dateStr));
                            }}
                            sx={{
                              fontSize: '0.7rem',
                              py: 0.25,
                              minHeight: 'auto',
                              color: 'primary.main',
                              textTransform: 'none',
                            }}
                          >
                            +{timeSlots.length - 3} more
                          </Button>
                        )}
                        {expandedDates.has(dateStr) && timeSlots.length > 3 && (
                          <Button
                            size="small"
                            variant="text"
                            fullWidth
                            onClick={() => {
                              setExpandedDates((prev) => {
                                const newSet = new Set(prev);
                                newSet.delete(dateStr);
                                return newSet;
                              });
                            }}
                            sx={{
                              fontSize: '0.7rem',
                              py: 0.25,
                              minHeight: 'auto',
                              color: 'text.secondary',
                              textTransform: 'none',
                            }}
                          >
                            Show less
                          </Button>
                        )}
                      </Stack>
                    )}
                  </Paper>
              );
            })}
          </Box>
        )}

        {selectedDateTime && (
          <Alert severity="info">
            Selected: {format(selectedDateTime, 'EEEE, MMMM d, yyyy')} at {selectedTime}
          </Alert>
        )}
      </Stack>
    );
  };

  const renderAirportSelection = () => (
    <Stack spacing={3}>
      <Box>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => setStep('calendar')}
          sx={{ mb: 2 }}
        >
          Back to Calendar
        </Button>
        {selectedDateTime && (
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Selected time: {format(selectedDateTime, 'EEEE, MMMM d, yyyy')} at {selectedTime}
          </Typography>
        )}
      </Box>

      <Box>
        <Typography variant="subtitle2" gutterBottom>
          Departure Airport
        </Typography>
        <Stack spacing={2}>
          <TextField
            fullWidth
            label="Airport Code (e.g., KJFK)"
            value={formData.departureLocation || ''}
            onChange={(e) => handleAirportChange('departureLocation', e.target.value)}
            placeholder="KJFK, KLAX, etc."
            disabled={loading}
            helperText={
              formData.departureLocation &&
              AIRPORTS[formData.departureLocation.toUpperCase()] &&
              AIRPORTS[formData.departureLocation.toUpperCase()].name
            }
          />
          <Stack direction="row" spacing={2}>
            <TextField
              fullWidth
              label="Latitude"
              type="number"
              value={formData.departureLat || ''}
              onChange={(e) => handleManualCoordinateChange('departureLat', e.target.value)}
              disabled={loading}
              placeholder="Auto-filled for known airports"
            />
            <TextField
              fullWidth
              label="Longitude"
              type="number"
              value={formData.departureLon || ''}
              onChange={(e) => handleManualCoordinateChange('departureLon', e.target.value)}
              disabled={loading}
              placeholder="Auto-filled for known airports"
            />
          </Stack>
        </Stack>
      </Box>

      <Box>
        <Typography variant="subtitle2" gutterBottom>
          Arrival Airport
        </Typography>
        <Stack spacing={2}>
          <TextField
            fullWidth
            label="Airport Code (e.g., KLAX)"
            value={formData.arrivalLocation || ''}
            onChange={(e) => handleAirportChange('arrivalLocation', e.target.value)}
            placeholder="KJFK, KLAX, etc."
            disabled={loading}
            helperText={
              formData.arrivalLocation &&
              AIRPORTS[formData.arrivalLocation.toUpperCase()] &&
              AIRPORTS[formData.arrivalLocation.toUpperCase()].name
            }
          />
          <Stack direction="row" spacing={2}>
            <TextField
              fullWidth
              label="Latitude"
              type="number"
              value={formData.arrivalLat || ''}
              onChange={(e) => handleManualCoordinateChange('arrivalLat', e.target.value)}
              disabled={loading}
              placeholder="Auto-filled for known airports"
            />
            <TextField
              fullWidth
              label="Longitude"
              type="number"
              value={formData.arrivalLon || ''}
              onChange={(e) => handleManualCoordinateChange('arrivalLon', e.target.value)}
              disabled={loading}
              placeholder="Auto-filled for known airports"
            />
          </Stack>
        </Stack>
      </Box>

      <Box sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary">
          💡 Tip: Enter an airport code (e.g., KJFK) to auto-fill coordinates. For custom locations, enter coordinates manually.
        </Typography>
      </Box>
    </Stack>
  );

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="lg" fullWidth>
      <DialogTitle>
        {step === 'instructor' && 'Book a New Flight'}
        {step === 'calendar' && selectedInstructor && `Meet w/${selectedInstructor.name}`}
        {step === 'airports' && 'Flight Details'}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          {error && (
            <Alert severity="error" onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          {step === 'instructor' && renderInstructorSelection()}
          {step === 'calendar' && renderCalendarView()}
          {step === 'airports' && renderAirportSelection()}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={loading}>
          Cancel
        </Button>
        {step === 'airports' && (
          <Button onClick={handleSubmit} variant="contained" disabled={loading}>
            {loading ? 'Booking...' : 'Book Flight'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
