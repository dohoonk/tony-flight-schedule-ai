interface RiskIndicatorProps {
  level?: string;
  score?: number;
  size?: 'sm' | 'md' | 'lg';
}

export default function RiskIndicator({ level, score, size = 'md' }: RiskIndicatorProps) {
  const getRiskColor = (riskLevel?: string) => {
    switch (riskLevel) {
      case 'HIGH_RISK':
        return 'bg-red-600 text-white';
      case 'CAUTION':
        return 'bg-yellow-500 text-white';
      case 'SAFE':
        return 'bg-green-500 text-white';
      default:
        return 'bg-gray-400 text-white';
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

  const sizeClasses = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-3 py-1.5 text-sm',
    lg: 'px-4 py-2 text-base',
  };

  return (
    <div className={`inline-flex items-center gap-2 rounded-full font-semibold ${getRiskColor(level)} ${sizeClasses[size]}`}>
      <span>{getRiskLabel(level)}</span>
      {score !== undefined && (
        <span className="opacity-90">({score})</span>
      )}
    </div>
  );
}

