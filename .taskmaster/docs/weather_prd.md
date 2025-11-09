# Weather Watch & AI Rescheduling PRD  
**Project Name:** Flight Schedule Pro – Weather Watch  
**Version:** v1.3  
**Last Updated:** YYYY-MM-DD  
**Owner:** TBD

## 1. Project Summary
Weather Watch automatically monitors weather for upcoming flight lessons, evaluates safety against student training-level minimums, identifies at-risk flights, and produces AI-assisted rescheduling options. The system supports real-time dashboard updates and human approval workflows.

## 2. Technical & Learning Goals

### 2.1 Engineering Learning Objectives
- Build a **resilient event-driven architecture** with background weather evaluation and conflict detection.
- Integrate **real-time aviation weather sources** (METAR/TAF + OpenWeatherMap).
- Implement **AI reasoning** to propose optimized rescheduling windows using AI SDK or LangGraph.
- Work with **geospatial route data** and **corridor weather sampling**.
- Design **normalized relational schemas** for scheduling, availability, weather snapshots, and audit trails.

### 2.2 Core Technical Requirements
| Area | Requirement |
|---|---|
| System Style | **Event-driven**, asynchronous pipeline |
| Real-time Updates | **PubSub-based messaging** (cloud-agnostic) |
| Dashboard Updates | UI updates must be **push-driven**, not polled |
| Background Jobs | Hourly weather re-evaluation + manual refresh triggers |
| Idempotency | Weather polling & conflict detection must be idempotent |
| Human in Loop | AI suggests, **operator confirms** |
| Corridor Weather | Flight path sampled into **5–15 lat/lon waypoints** |
| Ceiling Data | Airport ceiling from **METAR**, en-route ceiling **estimated** using FAA rule |
| Timezones | Store UTC, convert to airport local at display-time |

### 2.3 Technology Stack
| Layer | Technology | Notes |
|---|---|---|
| Frontend | React + TypeScript | Real-time operational dashboard |
| Messaging | **PubSub service (cloud-agnostic)**; examples: Azure Web PubSub, AWS SNS/SQS, Google Pub/Sub | For real-time flight status/event updates |
| Backend API | Node.js / TypeScript | Scheduling + conflict resolution |
| Background Jobs | Serverless (Azure Functions / AWS Lambda / Cloud Functions) | Runs weather polls + risk evaluation |
| AI Reasoning | AI SDK (Vercel) or LangGraph | Generates reschedule options & reasoning |
| Database | **PostgreSQL** preferred | Structured scheduling + audit tracing |
| Weather Sources | **METAR/TAF** (NOAA/AVWX/CheckWX) + **OpenWeatherMap OneCall** | METAR for ceiling/visibility; OWM for corridor sampling |
| Caching | Redis or in-memory coordinate-hour weather cache | Reduces external calls and load |

### 2.7 API & Client Compatibility Requirements
The system must remain compatible with both web and future mobile clients (e.g., React Native) without backend redesign.

#### Stateless API
- Each request must authenticate independently (Bearer or JWT tokens).
- No server-stored user session state.
- No UI state stored in backend.

#### Client-Agnostic Data Contracts
- API returns plain JSON; no UI formatting, styling, or presentation hints.
- Backend enforces business logic; UI determines display behavior.

#### Authentication
- Token-based auth required (JWT with optional refresh rotation).
- Avoid cookie-based session handling to ensure React Native compatibility.

#### Real-Time PubSub Requirements
| Event Channel | Purpose |
|---|---|
| `flights.risk.updated` | Update flight risk UI in real-time |
| `flights.conflict.created` | Trigger conflict/reschedule workflow UI |
| `reschedule.options.ready` | Notify that AI suggestions are ready |
| `reschedule.confirmed` | Update all clients after approval |

#### Success Requirement
The API must support new clients without backend code changes.

---

## 3. Key Concepts

### 3.1 Weather Evaluation Window
Only evaluate flights starting within the next **24 hours** to ensure scale:
```
SELECT * FROM flights WHERE start_at BETWEEN now() AND now() + interval '24 hours';
```

### 3.2 Weather Data Sources
| Segment | Source | Purpose |
|---|---|---|
| Departure | **METAR/TAF** | Ceiling, visibility, wind, convective activity |
| Flight Path | **OpenWeatherMap** | En-route visibility, wind, precip, temp/dewpoint for icing + cloud base |
| Arrival | **METAR/TAF** | Ensures safe landing window |

### 3.3 En-Route Ceiling Estimation (Industry Standard / FAA Method)
METAR only exists at airports.  
To infer corridor cloud base:

```
Estimated Cloud Base (ft AGL) = (Temperature_C - Dewpoint_C) * 400
```

Used to enforce **VFR minima** for Student & Private pilots.

---

## 4. Safety Weather Minimums

| Training Level | Min Conditions | Hard Block Conditions | Data Source |
|---|---|---|---|
| **Student Pilot** | Vis > 5 sm, Wind < 10 kt, Ceiling >= 3000 ft (dep, arr, corridor) | Thunderstorms or icing | METAR + corridor estimate |
| **Private Pilot** | Vis > 3 sm, Ceiling > 1000 ft | Thunderstorms or icing | METAR + corridor estimate |
| **Instrument Rated** | IMC acceptable | Thunderstorms or icing only | METAR + icing inference |

---

## 5. Risk Evaluation
Each segment evaluated and scored **0–100**.  
Overall score = **max(segment scores)**.

Risk tiers:
- **0–25:** Safe  
- **26–60:** Caution  
- **61+:** High Risk → Reschedule workflow triggered

---

## 6. Notification & Escalation Logic
| Time Before Flight | Risk | Action |
|---|---|---|
| > 24h | Any | Dashboard display only |
| > 24h (persistent high risk) | High | Notify instructor, mark **Watch** |
| 12–24h | High | Notify student + instructor, generate reschedule options |
| < 12h | High | **Urgent notification** |
| < 2h | High | **Auto-cancel unless instructor overrides** |

---

## 7. PubSub Event Model (Cloud-Agnostic)

| Channel | Trigger | UI Response |
|---|---|---|
| `flights.risk.updated` | Weather re-evaluated | Update risk chip in dashboard |
| `flights.conflict.created` | High-risk event | Show alert + reschedule panel |
| `reschedule.options.ready` | AI finished suggestions | Display selectable recommendations |
| `reschedule.confirmed` | Operator approval | Update schedule + notify student |

Client dashboards **must auto-reconnect** to PubSub.

---

## 8. Rescheduling Workflow
- System generates **3 candidate reschedule times**, considering:
  - Instructor availability
  - Certification level requirements
  - Weather minimums at new times
- Operator confirms & notifications are sent.

---

## 9. Data Storage Requirements
- Store route as **simplified polyline** or `route_segments(flight_id, seq, lat, lon)`
- Weather caching at coordinate + hour granularity:
```
weather:{lat}:{lon}:{rounded_hour}  TTL ≈ 90 minutes
```

---

## 10. Background Processing Pipeline
1. Identify flights in upcoming 24h window.
2. Sample departure, corridor points, arrival.
3. Fetch METAR + OWM weather.
4. Estimate corridor ceiling.
5. Apply training-level safety rules.
6. Compute risk + detect conflicts.
7. Persist state.
8. **Publish PubSub events** if risk/status changed.

---

## 11. Success Criteria
✅ Dashboard updates within **< 2 seconds** of weather change  
✅ At least **3 valid reschedule options** are generated when required  
✅ No duplicate or spam notifications  
✅ Accurate and transparent safety evaluation logic  
✅ **API is stateless and client-agnostic**, enabling mobile clients without backend changes

---

## 12. Out of Scope (v1)
- Predictive ML weather modeling
- Tail/aircraft resource assignment
- Mobile push notifications
