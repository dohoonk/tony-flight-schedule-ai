import { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Paper,
  Stack,
  Button,
  Alert,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
  Box,
  Snackbar,
  CircularProgress,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import { apiClient } from '../services/api/client';
import AuthScreen from '../components/AuthScreen';
import DashboardLayout from '../components/DashboardLayout';
import { studentsAPI, StudentProfile } from '../services/api/students';

export default function Settings() {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  // Form state
  const [name, setName] = useState('');
  const [trainingLevel, setTrainingLevel] = useState<'STUDENT_PILOT' | 'PRIVATE_PILOT' | 'INSTRUMENT_RATED'>('STUDENT_PILOT');

  useEffect(() => {
    if (apiClient.isAuthenticated()) {
      loadProfile();
    }
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await studentsAPI.getProfile();
      setProfile(data);
      setName(data.name || '');
      setTrainingLevel(data.trainingLevel || 'STUDENT_PILOT');
    } catch (err: any) {
      if (err.response?.status === 404 || err.response?.status === 403) {
        // Not a student or profile not found
        setError('Profile not available. This feature is only available for student accounts.');
      } else {
        setError(err.response?.data?.message || 'Failed to load profile');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!name || !name.trim()) {
      setError('Name is required');
      return;
    }

    try {
      setSaving(true);
      const updated = await studentsAPI.updateProfile({
        name: name.trim(),
        trainingLevel,
      });
      setProfile(updated);
      setSuccess(true);
      setSnackbarMessage('Profile updated successfully!');
      setSnackbarOpen(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (!apiClient.isAuthenticated()) {
    return <AuthScreen onAuthenticated={loadProfile} />;
  }

  return (
    <DashboardLayout>
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
          Settings
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
          Manage your account settings and profile information
        </Typography>

        <Stack spacing={3}>
          {/* Profile Section */}
          <Paper elevation={1} sx={{ p: 3 }}>
            <Typography variant="h6" gutterBottom>
              Profile Information
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Update your name and training level
            </Typography>

            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress />
              </Box>
            ) : error && !profile ? (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            ) : (
              <>
                {error && (
                  <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
                    {error}
                  </Alert>
                )}

                {success && (
                  <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(false)}>
                    Profile updated successfully!
                  </Alert>
                )}

                <Box component="form" onSubmit={handleSaveProfile}>
                  <Stack spacing={3}>
                    <TextField
                      fullWidth
                      label="Name"
                      value={name || ''}
                      onChange={(e) => setName(e.target.value)}
                      required
                      disabled={saving}
                      helperText="Your full name"
                    />

                    <FormControl fullWidth required disabled={saving}>
                      <InputLabel>Training Level</InputLabel>
                      <Select
                        value={trainingLevel}
                        label="Training Level"
                        onChange={(e) =>
                          setTrainingLevel(e.target.value as 'STUDENT_PILOT' | 'PRIVATE_PILOT' | 'INSTRUMENT_RATED')
                        }
                      >
                        <MenuItem value="STUDENT_PILOT">Student Pilot</MenuItem>
                        <MenuItem value="PRIVATE_PILOT">Private Pilot</MenuItem>
                        <MenuItem value="INSTRUMENT_RATED">Instrument Rated</MenuItem>
                      </Select>
                    </FormControl>

                    {profile && (
                      <Box>
                        <Typography variant="caption" color="text.secondary">
                          Email: {profile.email}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                          Profile ID: {profile.id}
                        </Typography>
                      </Box>
                    )}

                    <Button
                      type="submit"
                      variant="contained"
                      startIcon={<SaveIcon />}
                      disabled={saving || !name || !name.trim()}
                    >
                      {saving ? 'Saving...' : 'Save Changes'}
                    </Button>
                  </Stack>
                </Box>
              </>
            )}
          </Paper>
        </Stack>
      </Container>

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={() => setSnackbarOpen(false)}
        message={snackbarMessage}
      />
    </DashboardLayout>
  );
}
