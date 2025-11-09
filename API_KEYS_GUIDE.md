# API Keys Setup Guide

This guide will help you obtain all the API keys needed for the Flight Schedule Pro application.

## AVWX API Key

**AVWX** provides METAR and TAF (Terminal Aerodrome Forecast) data for airports worldwide.

### How to Get AVWX API Key:

1. **Visit AVWX Website:**
   - Go to: https://avwx.rest/
   - Or: https://account.avwx.rest/

2. **Sign Up:**
   - Click "Sign Up" or "Register"
   - Create an account with your email
   - Verify your email address

3. **Get Your API Key:**
   - After logging in, go to your dashboard
   - Navigate to "API Keys" or "Settings"
   - Copy your API key (it will look like: `your-api-key-here`)

4. **Free Tier:**
   - AVWX offers a free tier with 1,000 requests per month
   - Perfect for development and testing
   - Upgrade to paid plans for higher limits

5. **Add to .env:**
   ```bash
   AVWX_API_KEY=your-actual-api-key-here
   ```

### Alternative: CheckWX

If you prefer CheckWX instead of AVWX:

1. **Visit CheckWX:**
   - Go to: https://www.checkwxapi.com/
   - Sign up for an account
   - Get your API key from the dashboard

2. **Add to .env:**
   ```bash
   CHECKWX_API_KEY=your-checkwx-api-key-here
   ```

**Note:** The application uses AVWX by default, but you can switch to CheckWX by updating the service configuration.

---

## OpenWeatherMap API Key

**OpenWeatherMap** provides weather data for en-route flight corridors (not just airports).

### How to Get OpenWeatherMap API Key:

1. **Visit OpenWeatherMap:**
   - Go to: https://openweathermap.org/api

2. **Sign Up:**
   - Click "Sign Up" (top right)
   - Create a free account
   - Verify your email

3. **Get Your API Key:**
   - After logging in, go to "API Keys" tab
   - Your default API key will be shown
   - Or create a new one

4. **Free Tier:**
   - 1,000 API calls per day
   - 60 calls per minute
   - Perfect for development

5. **Add to .env:**
   ```bash
   OPENWEATHERMAP_API_KEY=your-actual-api-key-here
   ```

---

## OpenAI API Key

**OpenAI** powers the AI rescheduling feature that generates optimal reschedule options.

### How to Get OpenAI API Key:

1. **Visit OpenAI:**
   - Go to: https://platform.openai.com/

2. **Sign Up / Log In:**
   - Create an account or log in
   - You may need to add payment method (they have pay-as-you-go)

3. **Get Your API Key:**
   - Go to: https://platform.openai.com/api-keys
   - Click "Create new secret key"
   - Copy the key immediately (you won't see it again!)

4. **Pricing:**
   - Pay-as-you-go pricing
   - GPT-4o: ~$2.50 per 1M input tokens, ~$10 per 1M output tokens
   - Very affordable for development/testing

5. **Add to .env:**
   ```bash
   OPENAI_API_KEY=sk-your-actual-api-key-here
   ```

---

## Quick Setup Summary

1. **AVWX** (Required for airport weather):
   - Sign up: https://avwx.rest/
   - Free tier: 1,000 requests/month
   - Get API key from dashboard

2. **OpenWeatherMap** (Required for en-route weather):
   - Sign up: https://openweathermap.org/api
   - Free tier: 1,000 calls/day
   - Get API key from dashboard

3. **OpenAI** (Required for AI rescheduling):
   - Sign up: https://platform.openai.com/
   - Pay-as-you-go pricing
   - Get API key from https://platform.openai.com/api-keys

### After Getting Keys:

Update `backend/.env`:
```bash
AVWX_API_KEY=your-actual-avwx-key
OPENWEATHERMAP_API_KEY=your-actual-owm-key
OPENAI_API_KEY=sk-your-actual-openai-key
```

Then restart your backend server for changes to take effect.

---

## Testing Without Keys

You can still test the application without all keys:

- ✅ **Basic API**: Works (needs database)
- ✅ **Authentication**: Works (JWT configured)
- ⚠️ **Weather Evaluation**: Needs AVWX + OpenWeatherMap keys
- ⚠️ **AI Rescheduling**: Needs OpenAI key
- ✅ **Flight CRUD**: Works without weather APIs
- ✅ **Dashboard UI**: Works (will show "no weather data")

Add keys as you need the features!

