import { Container, Typography, Paper, Stack, Button, Alert } from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import { apiClient } from '../services/api/client';
import AuthScreen from '../components/AuthScreen';
import DashboardLayout from '../components/DashboardLayout';

export default function Settings() {
  if (!apiClient.isAuthenticated()) {
    return <AuthScreen onAuthenticated={() => {}} />;
  }

  return (
    <DashboardLayout>
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
          Settings
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
          Manage your application settings and preferences
        </Typography>

        <Paper elevation={1} sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom>
            Application Settings
          </Typography>
          <Stack spacing={3} sx={{ mt: 2 }}>
            <Alert severity="info">
              Settings page is under development. More configuration options will be available soon.
            </Alert>
            <Button variant="contained" startIcon={<SaveIcon />} disabled>
              Save Settings
            </Button>
          </Stack>
        </Paper>
      </Container>
    </DashboardLayout>
  );
}

