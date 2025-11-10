import Chip from '@mui/material/Chip';

interface RiskIndicatorProps {
  level?: string;
  score?: number;
  size?: 'small' | 'medium' | 'large';
}

export default function RiskIndicator({ level, score, size = 'medium' }: RiskIndicatorProps) {

  const getRiskConfig = (riskLevel?: string) => {
    switch (riskLevel) {
      case 'HIGH_RISK':
        return {
          label: 'High Risk',
          color: 'error' as const,
          icon: '⚠️',
        };
      case 'CAUTION':
        return {
          label: 'Caution',
          color: 'warning' as const,
          icon: '⚡',
        };
      case 'SAFE':
        return {
          label: 'Safe',
          color: 'success' as const,
          icon: '✓',
        };
      default:
        return {
          label: 'Unknown',
          color: 'default' as const,
          icon: '?',
        };
    }
  };

  const config = getRiskConfig(level);
  const chipSize = size === 'small' ? 'small' : size === 'large' ? undefined : 'medium';

  return (
    <Chip
      label={
        <span>
          {config.icon} {config.label}
          {score !== undefined && ` (${score})`}
        </span>
      }
      color={config.color}
      size={chipSize}
      sx={{
        fontWeight: 600,
        ...(size === 'large' && {
          fontSize: '1rem',
          height: '36px',
          padding: '0 16px',
        }),
      }}
    />
  );
}

