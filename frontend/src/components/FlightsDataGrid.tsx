import { useMemo } from 'react';
import { DataGrid, GridColDef, GridActionsCellItem, GridRowParams } from '@mui/x-data-grid';
import { Flight } from '../services/api/flights';
import RiskIndicator from './RiskIndicator';
import { Chip, IconButton } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import RefreshIcon from '@mui/icons-material/Refresh';
import { weatherAPI } from '../services/api/weather';

interface FlightsDataGridProps {
  flights: Flight[];
  loading?: boolean;
  onViewDetails: (flight: Flight) => void;
  onRefreshWeather: (flightId: string) => Promise<void>;
}

export default function FlightsDataGrid({
  flights,
  loading = false,
  onViewDetails,
  onRefreshWeather,
}: FlightsDataGridProps) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusColor = (status: string): 'default' | 'primary' | 'success' | 'error' | 'warning' => {
    switch (status) {
      case 'SCHEDULED':
        return 'primary';
      case 'CONFIRMED':
        return 'success';
      case 'CANCELLED':
        return 'error';
      case 'RESCHEDULED':
        return 'warning';
      default:
        return 'default';
    }
  };

  const columns: GridColDef<Flight>[] = [
    {
      field: 'route',
      headerName: 'Route',
      width: 200,
      valueGetter: (value, row) => `${row.departureLocation} → ${row.arrivalLocation}`,
      renderCell: (params) => (
        <strong>{params.row.departureLocation} → {params.row.arrivalLocation}</strong>
      ),
    },
    {
      field: 'scheduledDate',
      headerName: 'Scheduled Date',
      width: 180,
      valueGetter: (value) => formatDate(value as string),
    },
    {
      field: 'student',
      headerName: 'Student',
      width: 150,
      valueGetter: (value, row) => row.student?.name || 'N/A',
      renderCell: (params) => (
        <div>
          <div>{params.row.student?.name || 'N/A'}</div>
          {params.row.student && (
            <div style={{ fontSize: '0.75rem', color: '#666' }}>
              {params.row.student.trainingLevel}
            </div>
          )}
        </div>
      ),
    },
    {
      field: 'instructor',
      headerName: 'Instructor',
      width: 150,
      valueGetter: (value, row) => row.instructor?.name || 'N/A',
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => (
        <Chip
          label={params.value}
          color={getStatusColor(params.value as string)}
          size="small"
        />
      ),
    },
    {
      field: 'currentRiskLevel',
      headerName: 'Risk Level',
      width: 150,
      renderCell: (params) => (
        <RiskIndicator
          level={params.row.currentRiskLevel}
          score={params.row.currentRiskScore}
          size="sm"
        />
      ),
    },
    {
      field: 'currentRiskScore',
      headerName: 'Risk Score',
      width: 120,
      valueGetter: (value, row) => row.currentRiskScore ?? 'N/A',
      renderCell: (params) => (
        <div>
          {params.row.currentRiskScore !== undefined && params.row.currentRiskScore !== null ? (
            <strong>{params.row.currentRiskScore}/100</strong>
          ) : (
            <span style={{ color: '#999', fontStyle: 'italic' }}>Not evaluated</span>
          )}
        </div>
      ),
    },
    {
      field: 'actions',
      type: 'actions',
      headerName: 'Actions',
      width: 150,
      getActions: (params: GridRowParams<Flight>) => [
        <GridActionsCellItem
          icon={<VisibilityIcon />}
          label="View Details"
          onClick={() => onViewDetails(params.row)}
        />,
        <GridActionsCellItem
          icon={<RefreshIcon />}
          label="Refresh Weather"
          onClick={async () => {
            await onRefreshWeather(params.row.id);
          }}
        />,
      ],
    },
  ];

  const rows = useMemo(() => {
    return flights.map((flight) => ({
      id: flight.id,
      ...flight,
    }));
  }, [flights]);

  return (
    <div style={{ height: 600, width: '100%' }}>
      <DataGrid
        rows={rows}
        columns={columns}
        loading={loading}
        pageSizeOptions={[10, 25, 50, 100]}
        initialState={{
          pagination: {
            paginationModel: { pageSize: 25 },
          },
          sorting: {
            sortModel: [{ field: 'scheduledDate', sort: 'asc' }],
          },
        }}
        sx={{
          '& .MuiDataGrid-cell:focus': {
            outline: 'none',
          },
          '& .MuiDataGrid-row:hover': {
            backgroundColor: 'action.hover',
            cursor: 'pointer',
          },
        }}
        onRowClick={(params) => onViewDetails(params.row)}
      />
    </div>
  );
}

