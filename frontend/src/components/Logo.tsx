import { Box, Typography } from '@mui/material';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';

interface LogoProps {
  size?: 'small' | 'medium' | 'large';
  showText?: boolean;
  variant?: 'horizontal' | 'vertical';
}

export default function Logo({ 
  size = 'medium', 
  showText = true, 
  variant = 'horizontal' 
}: LogoProps) {
  const iconSizes = {
    small: 24,
    medium: 32,
    large: 48,
  };

  const iconSize = iconSizes[size];

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        flexDirection: variant === 'vertical' ? 'column' : 'row',
        cursor: 'pointer',
        userSelect: 'none',
      }}
    >
      <Box
        sx={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Gradient background circle */}
        <Box
          sx={{
            position: 'absolute',
            width: iconSize + 8,
            height: iconSize + 8,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 50%, #60a5fa 100%)',
            opacity: 0.1,
            zIndex: 0,
          }}
        />
        {/* Icon */}
        <FlightTakeoffIcon
          sx={{
            fontSize: iconSize,
            color: 'primary.main',
            position: 'relative',
            zIndex: 1,
            transform: 'rotate(-45deg)',
            transition: 'transform 0.3s ease',
            '&:hover': {
              transform: 'rotate(-45deg) scale(1.1)',
            },
          }}
        />
      </Box>
      {showText && (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: variant === 'vertical' ? 'center' : 'flex-start',
          }}
        >
          <Typography
            variant={size === 'small' ? 'h6' : size === 'large' ? 'h4' : 'h5'}
            component="div"
            sx={{
              fontWeight: 700,
              background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              lineHeight: 1.2,
            }}
          >
            Flight Schedule Pro
          </Typography>
          {size !== 'small' && (
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontSize: size === 'large' ? '0.875rem' : '0.75rem',
                fontWeight: 500,
                letterSpacing: '0.5px',
                mt: -0.5,
              }}
            >
              Weather Watch
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}

