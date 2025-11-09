import { Chip } from '@mui/material';

interface RiskIndicatorProps {
  level?: string;
  score?: number;
  size?: 'sm' | 'md' | 'lg';
}

export default function RiskIndicator({ level, score, size = 'md' }: RiskIndicatorProps) {
  const getRiskColor = (riskLevel?: string): 'error' | 'warning' | 'success' | 'default' => {
    switch (riskLevel) {
      case 'HIGH_RISK':
        return 'error';
      case 'CAUTION':
        return 'warning';
      case 'SAFE':
        return 'success';
      default:
        return 'default';
    }
  };

  const getRiskLabel = (riskLevel?: string) => {
    switch (riskLevel) {
      case 'HIGH_RISK':
        return 'High Risk';
      case 'CAUTION':
        return 'Caution';
      case 'SAFE':
        return 'Safe';
      default:
        return 'Unknown';
    }
  };

  const chipSize = size === 'sm' ? 'small' : size === 'lg' ? 'medium' : 'small';

  return (
    <Chip
      label={`${getRiskLabel(level)}${score !== undefined ? ` (${score})` : ''}`}
      color={getRiskColor(level)}
      size={chipSize}
      sx={{
        fontWeight: 600,
      }}
    />
  );
}

