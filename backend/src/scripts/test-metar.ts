/**
 * Test script for METAR service
 * Run with: npx tsx src/scripts/test-metar.ts <ICAO_CODE>
 * Example: npx tsx src/scripts/test-metar.ts KJFK
 */

import { metarService } from '../services/weather/metar.service';

async function testMetar() {
  const icao = process.argv[2] || 'KJFK'; // Default to JFK

  console.log(`\n🧪 Testing METAR service for ${icao}...\n`);

  try {
    // Test METAR
    console.log('📡 Fetching METAR...');
    const metar = await metarService.fetchMetar(icao);
    
    console.log('\n✅ METAR Data:');
    console.log('  ICAO:', metar.icao);
    console.log('  Raw:', metar.raw);
    console.log('  Ceiling:', metar.ceiling ? `${metar.ceiling} ft AGL` : 'N/A');
    console.log('  Visibility:', metar.visibility ? `${metar.visibility.toFixed(2)} sm` : 'N/A');
    console.log('  Wind:', metar.windSpeed ? `${metar.windSpeed} kt from ${metar.windDirection}°` : 'N/A');
    if (metar.windGusts) {
      console.log('  Wind Gusts:', `${metar.windGusts} kt`);
    }
    console.log('  Temperature:', metar.temperature ? `${metar.temperature}°C` : 'N/A');
    console.log('  Dewpoint:', metar.dewpoint ? `${metar.dewpoint}°C` : 'N/A');
    console.log('  Thunderstorms:', metar.hasThunderstorms ? '⚠️ YES' : '✅ No');
    console.log('  Icing:', metar.hasIcing ? '⚠️ YES' : '✅ No');
    console.log('  Timestamp:', metar.timestamp.toISOString());

    // Test TAF
    console.log('\n📡 Fetching TAF...');
    const taf = await metarService.fetchTaf(icao);
    
    console.log('\n✅ TAF Data:');
    console.log('  ICAO:', taf.icao);
    console.log('  Raw:', taf.raw);
    console.log('  Forecasts:', taf.forecasts.length);
    
    if (taf.forecasts.length > 0) {
      console.log('\n  First Forecast:');
      const first = taf.forecasts[0];
      console.log('    Period:', first.startTime.toISOString(), 'to', first.endTime.toISOString());
      console.log('    Ceiling:', first.ceiling ? `${first.ceiling} ft AGL` : 'N/A');
      console.log('    Visibility:', first.visibility ? `${first.visibility.toFixed(2)} sm` : 'N/A');
      console.log('    Wind:', first.windSpeed ? `${first.windSpeed} kt from ${first.windDirection}°` : 'N/A');
      console.log('    Thunderstorms:', first.hasThunderstorms ? '⚠️ YES' : '✅ No');
      console.log('    Icing:', first.hasIcing ? '⚠️ YES' : '✅ No');
    }

    console.log('\n✅ All tests passed!\n');
  } catch (error) {
    console.error('\n❌ Test failed:');
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

testMetar();

