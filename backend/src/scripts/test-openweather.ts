/**
 * Test script for OpenWeatherMap service
 * Run with: npx tsx src/scripts/test-openweather.ts <LAT> <LON>
 * Example: npx tsx src/scripts/test-openweather.ts 40.7128 -74.0060 (New York)
 */

import { openWeatherService } from '../services/weather/openweather.service';

async function testOpenWeather() {
  const lat = parseFloat(process.argv[2] || '40.7128'); // Default to NYC
  const lon = parseFloat(process.argv[3] || '-74.0060');

  console.log(`\n🧪 Testing OpenWeatherMap service for coordinates (${lat}, ${lon})...\n`);

  try {
    // Test current weather
    console.log('📡 Fetching current weather...');
    const weather = await openWeatherService.fetchWeather(lat, lon);
    
    console.log('\n✅ Current Weather Data:');
    console.log('  Coordinates:', `(${weather.lat}, ${weather.lon})`);
    console.log('  Temperature:', `${weather.temperature.toFixed(1)}°C`);
    console.log('  Dewpoint:', `${weather.dewpoint.toFixed(1)}°C`);
    console.log('  Cloud Cover:', `${weather.cloudCover}%`);
    console.log('  Visibility:', `${weather.visibility.toFixed(2)} sm`);
    console.log('  Wind:', `${weather.windSpeed.toFixed(1)} kt from ${weather.windDirection}°`);
    console.log('  Conditions:', weather.conditions);
    console.log('  Timestamp:', weather.timestamp.toISOString());

    // Test forecast (1 hour from now)
    console.log('\n📡 Fetching forecast (1 hour from now)...');
    const futureTime = new Date();
    futureTime.setHours(futureTime.getHours() + 1);
    const forecast = await openWeatherService.fetchForecast(lat, lon, futureTime);
    
    console.log('\n✅ Forecast Data:');
    console.log('  Target Time:', futureTime.toISOString());
    console.log('  Temperature:', `${forecast.temperature.toFixed(1)}°C`);
    console.log('  Dewpoint:', `${forecast.dewpoint.toFixed(1)}°C`);
    console.log('  Cloud Cover:', `${forecast.cloudCover}%`);
    console.log('  Visibility:', `${forecast.visibility.toFixed(2)} sm`);

    // Test batch fetch
    console.log('\n📡 Testing batch fetch...');
    const coordinates = [
      { lat: 40.7128, lon: -74.0060 }, // NYC
      { lat: 34.0522, lon: -118.2437 }, // LA
    ];
    const batchResults = await openWeatherService.fetchWeatherBatch(coordinates);
    
    console.log('\n✅ Batch Results:');
    batchResults.forEach((result, index) => {
      console.log(`  ${index + 1}. (${result.lat}, ${result.lon}): ${result.temperature.toFixed(1)}°C, ${result.cloudCover}% clouds`);
    });

    console.log('\n✅ All tests passed!\n');
  } catch (error) {
    console.error('\n❌ Test failed:');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

testOpenWeather();

