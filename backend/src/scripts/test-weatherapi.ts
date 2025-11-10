/**
 * Test script for WeatherAPI.com service
 * Run with: npx tsx src/scripts/test-weatherapi.ts <LAT> <LON>
 * Example: npx tsx src/scripts/test-weatherapi.ts 40.7128 -74.0060 (New York)
 */

import { weatherAPIService } from '../services/weather/weatherapi.service';

async function testWeatherAPI() {
  const lat = parseFloat(process.argv[2] || '40.7128');
  const lon = parseFloat(process.argv[3] || '-74.0060');

  console.log(`\n🧪 Testing WeatherAPI.com service for coordinates (${lat}, ${lon})...\n`);

  try {
    // Test current weather
    console.log('1️⃣ Testing current weather fetch...');
    const weather = await weatherAPIService.fetchWeather(lat, lon);
    console.log('✅ Current weather fetched successfully!');
    console.log(`   Temperature: ${weather.temperature}°C`);
    console.log(`   Dewpoint: ${weather.dewpoint.toFixed(1)}°C`);
    console.log(`   Cloud Cover: ${weather.cloudCover}%`);
    console.log(`   Visibility: ${weather.visibility.toFixed(2)} statute miles (${(weather.visibility / 0.621371).toFixed(2)} km)`);
    console.log(`   Wind Speed: ${weather.windSpeed.toFixed(1)} knots`);
    console.log(`   Wind Direction: ${weather.windDirection}°`);
    console.log(`   Conditions: ${weather.conditions}`);
    console.log(`   Timestamp: ${weather.timestamp instanceof Date ? weather.timestamp.toISOString() : new Date(weather.timestamp).toISOString()}\n`);

    // Test forecast
    console.log('2️⃣ Testing forecast fetch...');
    const futureTime = new Date();
    futureTime.setHours(futureTime.getHours() + 6); // 6 hours from now
    const forecast = await weatherAPIService.fetchForecast(lat, lon, futureTime);
    console.log('✅ Forecast fetched successfully!');
    console.log(`   Target time: ${futureTime.toISOString()}`);
    console.log(`   Temperature: ${forecast.temperature}°C`);
    console.log(`   Visibility: ${forecast.visibility.toFixed(2)} statute miles (${(forecast.visibility / 0.621371).toFixed(2)} km)`);
    console.log(`   Wind Speed: ${forecast.windSpeed.toFixed(1)} knots\n`);

    // Test batch
    console.log('3️⃣ Testing batch fetch...');
    const coordinates = [
      { lat: 40.7128, lon: -74.0060 }, // New York
      { lat: 34.0522, lon: -118.2437 }, // Los Angeles
      { lat: 41.8781, lon: -87.6298 }, // Chicago
    ];
    const batchResults = await weatherAPIService.fetchWeatherBatch(coordinates);
    console.log('✅ Batch fetch successful!');
    batchResults.forEach((result, index) => {
      console.log(`   Location ${index + 1}: Visibility ${result.visibility.toFixed(2)} sm`);
    });

    console.log('\n✅ All tests passed!\n');
  } catch (error: any) {
    console.error('❌ Test failed:', error.message);
    if (error.response) {
      console.error('   Response status:', error.response.status);
      console.error('   Response data:', JSON.stringify(error.response.data, null, 2));
    }
    process.exit(1);
  }
}

testWeatherAPI();

