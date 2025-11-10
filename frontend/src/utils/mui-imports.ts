/**
 * Optimized MUI Import Utilities
 * 
 * This file provides optimized import patterns to prevent bundle bloat.
 * Use these patterns instead of barrel imports for better performance.
 */

// Example: Instead of importing from '@mui/material', import directly:
// import Button from '@mui/material/Button';
// import Card from '@mui/material/Card';

// For icons, always import specific icons:
// import DeleteIcon from '@mui/icons-material/Delete';
// import EditIcon from '@mui/icons-material/Edit';

/**
 * Re-export commonly used MUI components with optimized imports
 * This ensures tree-shaking works correctly
 */
export { default as Button } from '@mui/material/Button';
export { default as Card } from '@mui/material/Card';
export { default as CardContent } from '@mui/material/CardContent';
export { default as CardActions } from '@mui/material/CardActions';
export { default as TextField } from '@mui/material/TextField';
export { default as Select } from '@mui/material/Select';
export { default as MenuItem } from '@mui/material/MenuItem';
export { default as Typography } from '@mui/material/Typography';
export { default as Box } from '@mui/material/Box';
export { default as Container } from '@mui/material/Container';
export { default as Grid } from '@mui/material/Grid';
export { default as Paper } from '@mui/material/Paper';
export { default as Dialog } from '@mui/material/Dialog';
export { default as DialogTitle } from '@mui/material/DialogTitle';
export { default as DialogContent } from '@mui/material/DialogContent';
export { default as DialogActions } from '@mui/material/DialogActions';
export { default as CircularProgress } from '@mui/material/CircularProgress';
export { default as Alert } from '@mui/material/Alert';
export { default as Chip } from '@mui/material/Chip';

// Note: For icons, import them directly where needed:
// import DeleteIcon from '@mui/icons-material/Delete';

