import { useState, useEffect } from 'react';
import {
  Container,
  Box,
  Typography,
  Card,
  CardContent,
  Grid,
  CircularProgress,
  Alert,
  Tabs,
  Tab,
  Paper,
} from '@mui/material';
import { LineChart, BarChart, PieChart } from '@mui/x-charts';
import { apiClient } from '../services/api/client';
import { api } from '../services/api/client';

interface AnalyticsData {
  totalEvaluations: number;
  totalFlights: number;
  riskDistribution: {
    safe: number;
    caution: number;
    highRisk: number;
  };
  averageRiskScore: number;
  riskScoreDistribution: Array<{
    range: string;
    count: number;
    percentage: number;
  }>;
  byTrainingLevel: Array<{
    trainingLevel: string;
    total: number;
    averageScore: number;
    riskDistribution: {
      safe: number;
      caution: number;
      highRisk: number;
    };
  }>;
  byLocationType: Array<{
    locationType: string;
    total: number;
    averageScore: number;
  }>;
  timeSeries: Array<{
    date: string;
    count: number;
    averageScore: number;
  }>;
}

export default function Analytics() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    if (apiClient.isAuthenticated()) {
      loadAnalytics();
    }
  }, []);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get<AnalyticsData>('/api/analytics/weather/stats');
      setData(response.data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load analytics');
      console.error('Error loading analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!apiClient.isAuthenticated()) {
    return (
      <Container>
        <Alert severity="warning">Please authenticate to view analytics</Alert>
      </Container>
    );
  }

  if (loading) {
    return (
      <Container>
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (error || !data) {
    return (
      <Container>
        <Alert severity="error">{error || 'No data available'}</Alert>
      </Container>
    );
  }

  // Prepare chart data
  const riskDistributionData = [
    { id: 0, label: 'Safe', value: data.riskDistribution.safe, color: '#10b981' },
    { id: 1, label: 'Caution', value: data.riskDistribution.caution, color: '#f59e0b' },
    { id: 2, label: 'High Risk', value: data.riskDistribution.highRisk, color: '#ef4444' },
  ].filter((item) => item.value > 0);

  const timeSeriesData = (data.timeSeries || []).map((point) => ({
    date: new Date(point.date).getTime(),
    count: point.count,
    score: point.averageScore,
  }));

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom fontWeight={700}>
          Weather Analytics
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Comprehensive insights into flight weather risk assessments and patterns
        </Typography>
      </Box>

      <Tabs value={tab} onChange={(e, newValue) => setTab(newValue)} sx={{ mb: 3 }}>
        <Tab label="Overview" />
        <Tab label="Risk Distribution" />
        <Tab label="Time Series" />
        <Tab label="By Training Level" />
      </Tabs>

      {tab === 0 && (
        <Grid container spacing={3}>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Total Evaluations
                </Typography>
                <Typography variant="h3" color="primary">
                  {data.totalEvaluations}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Across {data.totalFlights} flights
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Average Risk Score
                </Typography>
                <Typography variant="h3" color="primary">
                  {data.averageRiskScore.toFixed(1)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Out of 100
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Risk Distribution
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Safe:</Typography>
                    <Typography variant="body2" fontWeight="bold" color="success.main">
                      {data.riskDistribution.safe}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Caution:</Typography>
                    <Typography variant="body2" fontWeight="bold" color="warning.main">
                      {data.riskDistribution.caution}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">High Risk:</Typography>
                    <Typography variant="body2" fontWeight="bold" color="error.main">
                      {data.riskDistribution.highRisk}
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {tab === 1 && (
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Risk Distribution (Pie Chart)
                </Typography>
                {riskDistributionData.length > 0 ? (
                  <PieChart
                    series={[
                      {
                        data: riskDistributionData,
                        innerRadius: 30,
                        outerRadius: 100,
                      },
                    ]}
                    width={400}
                    height={300}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                    No data available
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Risk Score Distribution
                </Typography>
                {data.riskScoreDistribution && data.riskScoreDistribution.length > 0 ? (
                  <BarChart
                    xAxis={[
                      {
                        scaleType: 'band',
                        data: data.riskScoreDistribution.map((r) => r.range),
                      },
                    ]}
                    series={[
                      {
                        data: data.riskScoreDistribution.map((r) => r.count),
                        color: '#2563eb',
                      },
                    ]}
                    width={400}
                    height={300}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                    No data available
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {tab === 2 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Time Series Analysis
            </Typography>
            {timeSeriesData.length > 0 ? (
              <LineChart
                xAxis={[
                  {
                    data: timeSeriesData.map((d) => d.date),
                    scaleType: 'time',
                    label: 'Date',
                  },
                ]}
                series={[
                  {
                    data: timeSeriesData.map((d) => d.count),
                    label: 'Evaluations',
                    color: '#2563eb',
                  },
                  {
                    data: timeSeriesData.map((d) => d.score),
                    label: 'Average Score',
                    color: '#ef4444',
                    yAxisId: 'right-axis',
                  },
                ]}
                rightAxis="right-axis"
                width={800}
                height={400}
              />
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                No time series data available
              </Typography>
            )}
          </CardContent>
        </Card>
      )}

      {tab === 3 && (
        <Grid container spacing={3}>
          {data.byTrainingLevel && data.byTrainingLevel.length > 0 ? (
            data.byTrainingLevel.map((level) => (
            <Grid item xs={12} md={4} key={level.trainingLevel}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    {level.trainingLevel.replace('_', ' ')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Total: {level.total} | Avg Score: {level.averageScore.toFixed(1)}
                  </Typography>
                  <Box sx={{ mt: 2 }}>
                    <Typography variant="caption" color="text.secondary">
                      Distribution:
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                      <Box sx={{ flex: 1, bgcolor: 'success.main', height: 20, borderRadius: 1 }} />
                      <Box sx={{ flex: 1, bgcolor: 'warning.main', height: 20, borderRadius: 1 }} />
                      <Box sx={{ flex: 1, bgcolor: 'error.main', height: 20, borderRadius: 1 }} />
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
                      <Typography variant="caption">Safe: {level.riskDistribution.safe}</Typography>
                      <Typography variant="caption">Caution: {level.riskDistribution.caution}</Typography>
                      <Typography variant="caption">High: {level.riskDistribution.highRisk}</Typography>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
            ))
          ) : (
            <Grid item xs={12}>
              <Card>
                <CardContent>
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
                    No training level data available
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          )}
        </Grid>
      )}
    </Container>
  );
}

