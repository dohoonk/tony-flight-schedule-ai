import { createTheme } from '@mui/material/styles';

/**
 * MUI Theme Configuration - Performance Optimized
 * 
 * Key optimizations:
 * - Uses system fonts (no external font loading = no delay)
 * - Matches existing Tailwind color scheme
 * - Production-ready configuration
 */
export const theme = createTheme({
  // Use system fonts to avoid font loading delay
  typography: {
    fontFamily: [
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
    ].join(','),
  },
  // Disable font loading - use system fonts only
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        '@global': {
          '@font-face': [],
        },
      },
    },
  },
  palette: {
    primary: {
      main: '#2563eb', // primary-600 from Tailwind config
      light: '#3b82f6', // primary-500
      dark: '#1d4ed8', // primary-700
      contrastText: '#ffffff',
    },
    error: {
      main: '#ef4444', // risk-high
      light: '#f87171',
      dark: '#dc2626',
    },
    warning: {
      main: '#f59e0b', // risk-caution
      light: '#fbbf24',
      dark: '#d97706',
    },
    success: {
      main: '#10b981', // risk-safe
      light: '#34d399',
      dark: '#059669',
    },
    background: {
      default: '#f5f5f5', // matches index.css
      paper: '#ffffff',
    },
  },
  // Performance: Reduce transitions for faster rendering
  transitions: {
    duration: {
      shortest: 150,
      shorter: 200,
      short: 250,
      standard: 300,
      complex: 375,
      enteringScreen: 225,
      leavingScreen: 195,
    },
  },
});

