import { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Box,
  Typography,
} from '@mui/material';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { Flight } from '../services/api/flights';
import { flightAPI } from '../services/api/flights';

interface CreateFlightDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  students?: Array<{ id: string; name: string; email: string; trainingLevel: string }>;
  instructors?: Array<{ id: string; name: string; email: string }>;
}

export default function CreateFlightDialog({
  open,
  onClose,
  onSuccess,
  students = [],
  instructors = [],
}: CreateFlightDialogProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    studentId: '',
    instructorId: '',
    scheduledDate: new Date(),
    departureLocation: '',
    departureLat: 0,
    departureLon: 0,
    arrivalLocation: '',
    arrivalLat: 0,
    arrivalLon: 0,
  });

  // Common airport coordinates (simplified - in production, use an airport database)
  const airports: Record<string, { lat: number; lon: number }> = {
    'KJFK': { lat: 40.6413, lon: -73.7781 },
    'KLAX': { lat: 34.0522, lon: -118.2437 },
    'KSFO': { lat: 37.6213, lon: -122.3790 },
    'KSEA': { lat: 47.4502, lon: -122.3088 },
    'KORD': { lat: 41.9786, lon: -87.9048 },
    'KDFW': { lat: 32.8998, lon: -97.0403 },
    'KATL': { lat: 33.6407, lon: -84.4277 },
    'KDEN': { lat: 39.8561, lon: -104.6737 },
  };

  const handleAirportChange = (field: 'departureLocation' | 'arrivalLocation', value: string) => {
    const airport = airports[value.toUpperCase()];
    if (airport) {
      if (field === 'departureLocation') {
        setFormData({
          ...formData,
          departureLocation: value.toUpperCase(),
          departureLat: airport.lat,
          departureLon: airport.lon,
        });
      } else {
        setFormData({
          ...formData,
          arrivalLocation: value.toUpperCase(),
          arrivalLat: airport.lat,
          arrivalLon: airport.lon,
        });
      }
    } else {
      setFormData({ ...formData, [field]: value.toUpperCase() });
    }
  };

  const handleSubmit = async () => {
    if (!formData.studentId || !formData.instructorId || !formData.departureLocation || !formData.arrivalLocation) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      setLoading(true);
      await flightAPI.create({
        ...formData,
        scheduledDate: formData.scheduledDate.toISOString(),
      });
      onSuccess();
      onClose();
      // Reset form
      setFormData({
        studentId: '',
        instructorId: '',
        scheduledDate: new Date(),
        departureLocation: '',
        departureLat: 0,
        departureLon: 0,
        arrivalLocation: '',
        arrivalLat: 0,
        arrivalLon: 0,
      });
    } catch (error: any) {
      console.error('Error creating flight:', error);
      alert(error.response?.data?.message || 'Failed to create flight');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Create New Flight</DialogTitle>
      <DialogContent dividers>
        <Grid container spacing={2} sx={{ mt: 1 }}>
          <Grid item xs={12} sm={6}>
            <FormControl fullWidth required>
              <InputLabel>Student</InputLabel>
              <Select
                value={formData.studentId}
                label="Student"
                onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
              >
                {students.map((student) => (
                  <MenuItem key={student.id} value={student.id}>
                    {student.name} ({student.trainingLevel})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6}>
            <FormControl fullWidth required>
              <InputLabel>Instructor</InputLabel>
              <Select
                value={formData.instructorId}
                label="Instructor"
                onChange={(e) => setFormData({ ...formData, instructorId: e.target.value })}
              >
                {instructors.map((instructor) => (
                  <MenuItem key={instructor.id} value={instructor.id}>
                    {instructor.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12}>
            <DateTimePicker
              label="Scheduled Date & Time"
              value={formData.scheduledDate}
              onChange={(newValue) => {
                if (newValue) {
                  setFormData({ ...formData, scheduledDate: newValue });
                }
              }}
              slotProps={{
                textField: {
                  fullWidth: true,
                  required: true,
                },
              }}
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Departure Airport (ICAO)"
              value={formData.departureLocation}
              onChange={(e) => handleAirportChange('departureLocation', e.target.value)}
              placeholder="e.g., KJFK"
              required
              helperText="Enter 4-letter ICAO code (e.g., KJFK, KLAX)"
            />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              label="Arrival Airport (ICAO)"
              value={formData.arrivalLocation}
              onChange={(e) => handleAirportChange('arrivalLocation', e.target.value)}
              placeholder="e.g., KLAX"
              required
              helperText="Enter 4-letter ICAO code (e.g., KJFK, KLAX)"
            />
          </Grid>
          {(formData.departureLat !== 0 || formData.arrivalLat !== 0) && (
            <Grid item xs={12}>
              <Box sx={{ p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Coordinates:
                  {formData.departureLat !== 0 && (
                    <> Departure: {formData.departureLat.toFixed(4)}, {formData.departureLon.toFixed(4)}</>
                  )}
                  {formData.arrivalLat !== 0 && (
                    <> | Arrival: {formData.arrivalLat.toFixed(4)}, {formData.arrivalLon.toFixed(4)}</>
                  )}
                </Typography>
              </Box>
            </Grid>
          )}
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={handleSubmit} disabled={loading}>
          {loading ? 'Creating...' : 'Create Flight'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

