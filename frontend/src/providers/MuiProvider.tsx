import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { theme } from '../theme';
import { ReactNode } from 'react';

interface MuiProviderProps {
  children: ReactNode;
}

/**
 * Optimized MUI Provider
 * 
 * Performance optimizations:
 * - Uses system fonts (no external loading)
 * - CssBaseline for consistent styling
 * - Theme configured for minimal overhead
 */
export function MuiProvider({ children }: MuiProviderProps) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}

