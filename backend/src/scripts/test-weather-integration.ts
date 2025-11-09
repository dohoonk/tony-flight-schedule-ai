/**
 * Weather Service Integration Test
 * 
 * Tests the complete weather data flow:
 * 1. Fetch METAR for departure airport
 * 2. Fetch METAR for arrival airport
 * 3. Fetch OpenWeatherMap data for corridor waypoints
 * 4. Estimate ceiling for corridor points
 * 5. Verify all services work together
 * 
 * Run with: npx tsx src/scripts/test-weather-integration.ts
 * 
 * Example flight: KJFK (JFK) to KLAX (LAX)
 * Corridor waypoints: Sample coordinates along the route
 */

import { metarService } from '../services/weather/metar.service';
import { openWeatherService } from '../services/weather/openweather.service';
import { CeilingEstimator } from '../services/weather/ceiling-estimator';
import { WeatherEvaluation } from '../services/weather/types';

interface FlightRoute {
  departureIcao: string;
  arrivalIcao: string;
  corridorWaypoints: Array<{ lat: number; lon: number; name: string }>;
}

// Sample flight route: JFK to LAX with waypoints
const sampleFlight: FlightRoute = {
  departureIcao: 'KJFK', // John F. Kennedy International Airport
  arrivalIcao: 'KLAX',   // Los Angeles International Airport
  corridorWaypoints: [
    { lat: 40.6413, lon: -73.7781, name: 'JFK Departure' },
    { lat: 41.0, lon: -80.0, name: 'Waypoint 1' },
    { lat: 40.0, lon: -90.0, name: 'Waypoint 2' },
    { lat: 38.0, lon: -100.0, name: 'Waypoint 3' },
    { lat: 36.0, lon: -110.0, name: 'Waypoint 4' },
    { lat: 34.0522, lon: -118.2437, name: 'LAX Arrival' },
  ],
};

async function testWeatherIntegration() {
  console.log('\n🧪 Weather Service Integration Test\n');
  console.log('=' .repeat(60));
  console.log(`Flight Route: ${sampleFlight.departureIcao} → ${sampleFlight.arrivalIcao}`);
  console.log(`Corridor Waypoints: ${sampleFlight.corridorWaypoints.length}`);
  console.log('=' .repeat(60) + '\n');

  try {
    // Step 1: Fetch METAR for departure airport
    console.log('📡 Step 1: Fetching METAR for departure airport...');
    const departureMetar = await metarService.fetchMetar(sampleFlight.departureIcao);
    
    console.log(`\n✅ Departure (${departureMetar.icao}):`);
    console.log(`   Ceiling: ${departureMetar.ceiling ? `${departureMetar.ceiling} ft AGL` : 'N/A'}`);
    console.log(`   Visibility: ${departureMetar.visibility ? `${departureMetar.visibility.toFixed(2)} sm` : 'N/A'}`);
    console.log(`   Wind: ${departureMetar.windSpeed ? `${departureMetar.windSpeed} kt from ${departureMetar.windDirection}°` : 'N/A'}`);
    console.log(`   Thunderstorms: ${departureMetar.hasThunderstorms ? '⚠️ YES' : '✅ No'}`);
    console.log(`   Icing: ${departureMetar.hasIcing ? '⚠️ YES' : '✅ No'}`);

    // Step 2: Fetch METAR for arrival airport
    console.log('\n📡 Step 2: Fetching METAR for arrival airport...');
    const arrivalMetar = await metarService.fetchMetar(sampleFlight.arrivalIcao);
    
    console.log(`\n✅ Arrival (${arrivalMetar.icao}):`);
    console.log(`   Ceiling: ${arrivalMetar.ceiling ? `${arrivalMetar.ceiling} ft AGL` : 'N/A'}`);
    console.log(`   Visibility: ${arrivalMetar.visibility ? `${arrivalMetar.visibility.toFixed(2)} sm` : 'N/A'}`);
    console.log(`   Wind: ${arrivalMetar.windSpeed ? `${arrivalMetar.windSpeed} kt from ${arrivalMetar.windDirection}°` : 'N/A'}`);
    console.log(`   Thunderstorms: ${arrivalMetar.hasThunderstorms ? '⚠️ YES' : '✅ No'}`);
    console.log(`   Icing: ${arrivalMetar.hasIcing ? '⚠️ YES' : '✅ No'}`);

    // Step 3: Fetch OpenWeatherMap data for corridor waypoints
    console.log('\n📡 Step 3: Fetching OpenWeatherMap data for corridor waypoints...');
    const corridorWeather = await openWeatherService.fetchWeatherBatch(
      sampleFlight.corridorWaypoints.map(wp => ({ lat: wp.lat, lon: wp.lon }))
    );

    console.log(`\n✅ Corridor Weather (${corridorWeather.length} waypoints):`);
    corridorWeather.forEach((weather, index) => {
      const waypoint = sampleFlight.corridorWaypoints[index];
      console.log(`   ${waypoint.name} (${weather.lat.toFixed(4)}, ${weather.lon.toFixed(4)}):`);
      console.log(`     Temp: ${weather.temperature.toFixed(1)}°C, Dewpoint: ${weather.dewpoint.toFixed(1)}°C`);
      console.log(`     Cloud Cover: ${weather.cloudCover}%, Visibility: ${weather.visibility.toFixed(2)} sm`);
    });

    // Step 4: Estimate ceiling for corridor points
    console.log('\n📡 Step 4: Estimating ceiling for corridor waypoints...');
    const estimatedCeilings = CeilingEstimator.estimateBatch(corridorWeather);

    console.log(`\n✅ Estimated Ceilings:`);
    estimatedCeilings.forEach((ceiling, index) => {
      const waypoint = sampleFlight.corridorWaypoints[index];
      if (ceiling !== undefined) {
        const category = CeilingEstimator.getCeilingCategory(ceiling);
        console.log(`   ${waypoint.name}: ${ceiling} ft AGL (${category})`);
      } else {
        console.log(`   ${waypoint.name}: Unlimited`);
      }
    });

    // Step 5: Create complete weather evaluation
    console.log('\n📡 Step 5: Creating complete weather evaluation...');
    
    const evaluations: WeatherEvaluation[] = [];

    // Departure evaluation
    evaluations.push({
      location: departureMetar.icao,
      ceiling: departureMetar.ceiling,
      visibility: departureMetar.visibility,
      windSpeed: departureMetar.windSpeed,
      windGusts: departureMetar.windGusts,
      hasThunderstorms: departureMetar.hasThunderstorms,
      hasIcing: departureMetar.hasIcing,
      source: 'metar',
      timestamp: departureMetar.timestamp,
    });

    // Corridor evaluations
    corridorWeather.forEach((weather, index) => {
      const waypoint = sampleFlight.corridorWaypoints[index];
      const ceiling = estimatedCeilings[index];
      
      evaluations.push({
        location: waypoint.name,
        lat: weather.lat,
        lon: weather.lon,
        ceiling,
        visibility: weather.visibility,
        windSpeed: Math.round(weather.windSpeed),
        hasThunderstorms: false, // OpenWeatherMap doesn't provide thunderstorm data directly
        hasIcing: false, // Would need additional analysis
        source: 'estimated',
        timestamp: weather.timestamp,
      });
    });

    // Arrival evaluation
    evaluations.push({
      location: arrivalMetar.icao,
      ceiling: arrivalMetar.ceiling,
      visibility: arrivalMetar.visibility,
      windSpeed: arrivalMetar.windSpeed,
      windGusts: arrivalMetar.windGusts,
      hasThunderstorms: arrivalMetar.hasThunderstorms,
      hasIcing: arrivalMetar.hasIcing,
      source: 'metar',
      timestamp: arrivalMetar.timestamp,
    });

    console.log(`\n✅ Complete Weather Evaluation (${evaluations.length} segments):`);
    evaluations.forEach((evaluation, index) => {
      console.log(`\n   Segment ${index + 1}: ${evaluation.location}`);
      console.log(`     Source: ${evaluation.source}`);
      console.log(`     Ceiling: ${evaluation.ceiling ? `${evaluation.ceiling} ft AGL` : 'Unlimited'}`);
      console.log(`     Visibility: ${evaluation.visibility ? `${evaluation.visibility.toFixed(2)} sm` : 'N/A'}`);
      console.log(`     Wind: ${evaluation.windSpeed ? `${evaluation.windSpeed} kt` : 'N/A'}`);
      console.log(`     Thunderstorms: ${evaluation.hasThunderstorms ? '⚠️ YES' : '✅ No'}`);
      console.log(`     Icing: ${evaluation.hasIcing ? '⚠️ YES' : '✅ No'}`);
    });

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('✅ Integration Test Summary:');
    console.log('='.repeat(60));
    console.log(`✓ METAR service: ${departureMetar.icao}, ${arrivalMetar.icao}`);
    console.log(`✓ OpenWeatherMap service: ${corridorWeather.length} waypoints`);
    console.log(`✓ Ceiling estimation: ${estimatedCeilings.filter(c => c !== undefined).length} calculated`);
    console.log(`✓ Complete evaluation: ${evaluations.length} segments`);
    console.log('='.repeat(60));
    console.log('\n✅ All integration tests passed!\n');
  } catch (error) {
    console.error('\n❌ Integration test failed:');
    console.error(error instanceof Error ? error.message : error);
    if (error instanceof Error && error.stack) {
      console.error('\nStack trace:');
      console.error(error.stack);
    }
    process.exit(1);
  }
}

// Run the test
testWeatherIntegration();

