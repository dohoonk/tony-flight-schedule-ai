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
  Autocomplete,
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
// Major US airports with METAR reporting capability
const AIRPORTS: Record<string, { lat: number; lon: number; name: string }> = {
  // East Coast
  KJFK: { lat: 40.6413, lon: -73.7781, name: 'John F. Kennedy International Airport (New York)' },
  KLGA: { lat: 40.7769, lon: -73.874, name: 'LaGuardia Airport (New York)' },
  KEWR: { lat: 40.6925, lon: -74.1687, name: 'Newark Liberty International Airport' },
  KBOS: { lat: 42.3656, lon: -71.0096, name: 'Logan International Airport (Boston)' },
  KPHL: { lat: 39.8719, lon: -75.2411, name: 'Philadelphia International Airport' },
  KBWI: { lat: 39.1774, lon: -76.6684, name: 'Baltimore/Washington International Airport' },
  KDCA: { lat: 38.8521, lon: -77.0377, name: 'Ronald Reagan Washington National Airport' },
  KIAD: { lat: 38.9445, lon: -77.4558, name: 'Washington Dulles International Airport' },
  KMIA: { lat: 25.7959, lon: -80.287, name: 'Miami International Airport' },
  KFLL: { lat: 26.0726, lon: -80.1528, name: 'Fort Lauderdale-Hollywood International Airport' },
  KMCO: { lat: 28.4312, lon: -81.3083, name: 'Orlando International Airport' },
  KTPA: { lat: 27.9755, lon: -82.5332, name: 'Tampa International Airport' },
  KATL: { lat: 33.6407, lon: -84.4277, name: 'Hartsfield-Jackson Atlanta International Airport' },
  KCLT: { lat: 35.2144, lon: -80.9473, name: 'Charlotte Douglas International Airport' },
  
  // Midwest
  KORD: { lat: 41.9742, lon: -87.9073, name: "Chicago O'Hare International Airport" },
  KMDW: { lat: 41.7868, lon: -87.7522, name: 'Chicago Midway International Airport' },
  KDTW: { lat: 42.2162, lon: -83.3554, name: 'Detroit Metropolitan Airport' },
  KMSP: { lat: 44.8831, lon: -93.2218, name: 'Minneapolis-Saint Paul International Airport' },
  KMCI: { lat: 39.2976, lon: -94.7139, name: 'Kansas City International Airport' },
  KSTL: { lat: 38.7487, lon: -90.3700, name: 'St. Louis Lambert International Airport' },
  KCVG: { lat: 39.0488, lon: -84.6678, name: 'Cincinnati/Northern Kentucky International Airport' },
  KCMH: { lat: 39.9980, lon: -82.8919, name: 'John Glenn Columbus International Airport' },
  KIND: { lat: 39.7173, lon: -86.2944, name: 'Indianapolis International Airport' },
  
  // West Coast
  KLAX: { lat: 34.0522, lon: -118.2437, name: 'Los Angeles International Airport' },
  KSNA: { lat: 33.6757, lon: -117.8682, name: 'John Wayne Airport (Orange County)' },
  KSAN: { lat: 32.7338, lon: -117.1933, name: 'San Diego International Airport' },
  KSFO: { lat: 37.6213, lon: -122.379, name: 'San Francisco International Airport' },
  KOAK: { lat: 37.7213, lon: -122.2207, name: 'Oakland International Airport' },
  KSJC: { lat: 37.3626, lon: -121.9290, name: 'San Jose International Airport' },
  KSEA: { lat: 47.4502, lon: -122.3088, name: 'Seattle-Tacoma International Airport' },
  KPDX: { lat: 45.5898, lon: -122.5951, name: 'Portland International Airport' },
  KPHX: { lat: 33.4342, lon: -112.0116, name: 'Phoenix Sky Harbor International Airport' },
  KLAS: { lat: 36.0840, lon: -115.1537, name: 'McCarran International Airport (Las Vegas)' },
  
  // Southwest & Texas
  KDFW: { lat: 32.8998, lon: -97.0403, name: 'Dallas/Fort Worth International Airport' },
  KDAL: { lat: 32.8471, lon: -96.8518, name: 'Dallas Love Field' },
  KIAH: { lat: 29.9844, lon: -95.3414, name: 'George Bush Intercontinental Airport (Houston)' },
  KHOU: { lat: 29.6454, lon: -95.2789, name: 'William P. Hobby Airport (Houston)' },
  KSAT: { lat: 29.5337, lon: -98.4698, name: 'San Antonio International Airport' },
  KAUS: { lat: 30.1945, lon: -97.6699, name: 'Austin-Bergstrom International Airport' },
  
  // Mountain & Central
  KDEN: { lat: 39.8561, lon: -104.6737, name: 'Denver International Airport' },
  KSLC: { lat: 40.7899, lon: -111.9791, name: 'Salt Lake City International Airport' },
  KOMA: { lat: 41.3032, lon: -95.8941, name: 'Eppley Airfield (Omaha)' },
  
  // Additional Major Airports
  KMEM: { lat: 35.0424, lon: -89.9767, name: 'Memphis International Airport' },
  KMKE: { lat: 42.9472, lon: -87.8966, name: 'General Mitchell International Airport (Milwaukee)' },
  KBNA: { lat: 36.1245, lon: -86.6782, name: 'Nashville International Airport' },
  KRDU: { lat: 35.8776, lon: -78.7875, name: 'Raleigh-Durham International Airport' },
  KMSY: { lat: 29.9934, lon: -90.2581, name: 'Louis Armstrong New Orleans International Airport' },
};

// Convert airports object to array for Autocomplete
const AIRPORT_OPTIONS = Object.entries(AIRPORTS).map(([code, data]) => ({
  code,
  ...data,
}));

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

  const handleAirportChange = (
    field: 'departureLocation' | 'arrivalLocation',
    value: { code: string; lat: number; lon: number; name: string } | null
  ) => {
    if (value) {
      if (field === 'departureLocation') {
        setFormData((prev) => ({
          ...prev,
          departureLocation: value.code,
          departureLat: value.lat,
          departureLon: value.lon,
        }));
      } else {
        setFormData((prev) => ({
          ...prev,
          arrivalLocation: value.code,
          arrivalLat: value.lat,
          arrivalLon: value.lon,
        }));
      }
    } else {
      // Clear the field if value is null
      if (field === 'departureLocation') {
        setFormData((prev) => ({
          ...prev,
          departureLocation: '',
          departureLat: undefined,
          departureLon: undefined,
        }));
      } else {
        setFormData((prev) => ({
          ...prev,
          arrivalLocation: '',
          arrivalLat: undefined,
          arrivalLon: undefined,
        }));
      }
    }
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
          <Autocomplete
            fullWidth
            options={AIRPORT_OPTIONS}
            getOptionLabel={(option) => `${option.code} - ${option.name}`}
            value={
              formData.departureLocation
                ? AIRPORT_OPTIONS.find((opt) => opt.code === formData.departureLocation) || null
                : null
            }
            onChange={(_, newValue) => handleAirportChange('departureLocation', newValue)}
            filterOptions={(options, { inputValue }) => {
              const searchTerm = inputValue.toLowerCase();
              return options.filter(
                (option) =>
                  option.code.toLowerCase().includes(searchTerm) ||
                  option.name.toLowerCase().includes(searchTerm)
              );
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Search Departure Airport"
                placeholder="Type airport code or name (e.g., KJFK or JFK)"
                disabled={loading}
              />
            )}
            renderOption={(props, option) => (
              <Box component="li" {...props} key={option.code}>
                <Box>
                  <Typography variant="body1" fontWeight="bold">
                    {option.code}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {option.name}
                  </Typography>
                </Box>
              </Box>
            )}
            noOptionsText="No airports found"
            disabled={loading}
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
          <Autocomplete
            fullWidth
            options={AIRPORT_OPTIONS}
            getOptionLabel={(option) => `${option.code} - ${option.name}`}
            value={
              formData.arrivalLocation
                ? AIRPORT_OPTIONS.find((opt) => opt.code === formData.arrivalLocation) || null
                : null
            }
            onChange={(_, newValue) => handleAirportChange('arrivalLocation', newValue)}
            filterOptions={(options, { inputValue }) => {
              const searchTerm = inputValue.toLowerCase();
              return options.filter(
                (option) =>
                  option.code.toLowerCase().includes(searchTerm) ||
                  option.name.toLowerCase().includes(searchTerm)
              );
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Search Arrival Airport"
                placeholder="Type airport code or name (e.g., KLAX or LAX)"
                disabled={loading}
              />
            )}
            renderOption={(props, option) => (
              <Box component="li" {...props} key={option.code}>
                <Box>
                  <Typography variant="body1" fontWeight="bold">
                    {option.code}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {option.name}
                  </Typography>
                </Box>
              </Box>
            )}
            noOptionsText="No airports found"
            disabled={loading}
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
