# Network Performance Debugging

## Issue
Frontend API calls taking 6+ seconds, but backend responds in 48ms.

## Current Status
- **Backend**: 48ms response time ✅
- **Frontend**: 6000ms+ request time ❌
- **Gap**: ~5950ms unaccounted for

## Possible Causes

### 1. Browser Network Throttling
- Check DevTools Network tab → Throttling dropdown
- Should be set to "No throttling"
- If throttled, disable it

### 2. CORS Preflight Delays
- OPTIONS request might be taking time
- Check Network tab for OPTIONS requests
- Backend CORS configured to cache preflight (maxAge: 86400)

### 3. Browser Cache Issues
- 304 (Not Modified) responses might be slow
- Try: Hard refresh (Cmd+Shift+R) or disable cache in DevTools
- Check "Disable cache" checkbox in Network tab

### 4. Multiple Requests
- Check if multiple requests are being made
- Look for duplicate `/api/flights` requests in Network tab
- Check console for "[Performance] Skipping duplicate" messages

### 5. Network Stack Delays
- Browser might be queuing requests
- Check "Waterfall" view in Network tab to see request timing
- Look for "Stalled" or "Waiting" phases

## Debugging Steps

1. **Open Browser DevTools → Network Tab**
   - Filter by "XHR" or "Fetch"
   - Look for `/api/flights` request
   - Click on it to see details

2. **Check Timing Tab**
   - Look at the request timing breakdown:
     - **Queued**: Time before request starts
     - **Stalled**: Time waiting for connection
     - **DNS Lookup**: DNS resolution time
     - **Initial Connection**: TCP handshake time
     - **SSL Negotiation**: If using HTTPS
     - **Request Sent**: Time to send request
     - **Waiting (TTFB)**: Time to first byte from server
     - **Content Download**: Time to download response

3. **Check Console Logs**
   - Look for `[Network]` logs showing actual request time
   - Look for `[Frontend Performance]` logs
   - Compare with Network tab timing

4. **Test Direct Connection**
   ```bash
   curl -H "Authorization: Bearer YOUR_TOKEN" http://localhost:3001/api/flights?limit=5
   ```
   - If this is fast, issue is browser/network related
   - If this is slow, issue is backend related

## Expected Behavior

After fixes:
- Network request: < 100ms
- Total API call: < 150ms
- Backend processing: 48ms (already achieved)

## Next Steps

1. Check browser Network tab timing breakdown
2. Look for "Stalled" or long "Waiting" times
3. Check if OPTIONS preflight is taking time
4. Verify no network throttling is enabled
5. Check console for detailed timing logs

