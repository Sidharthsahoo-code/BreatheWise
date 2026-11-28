# BreatheWise

**Urban Air Quality Intelligence & Personal Wellness Assistant for families.**

- **Live demo:** https://breathe-wise-black.vercel.app
- **API health check:** https://breathewise-uk2j.onrender.com/api/health
- **Source:** https://github.com/Sidharthsahoo-code/BreatheWise

> The API runs on a free hosting tier that sleeps when idle, so the very first request can take up to a minute.

## Overview

BreatheWise helps a family understand outdoor air pollution, reduce their exposure, and improve the air at home. It combines
live modelled air quality data with Google Gemini to turn numbers into practical, personalised daily decisions.

## Problem statement

Air quality numbers are hard to act on. Families see an AQI value but not what it means for their children's playtime, a
morning walk, or when to open the windows, and most apps give generic advice that ignores the household and its routine.

## Solution

BreatheWise pairs real air quality data with a family profile and daily routine, then uses a validated AI workflow to produce
three outcomes:

1. **Personalised low-emission activity recommendations**, timed against the hourly forecast.
2. **Practical indoor air improvement suggestions**, tied to conditions outside.
3. **Clear air quality and pollution insights**, with honest labelling of what is modelled.

## Main features

| Module | What it does |
|---|---|
| **Dashboard** | Current AQI (US or European scale), six pollutants compared with WHO guidelines, hourly outlook chart, AI recommendations, quick links |
| **AI Air Assistant** | Chat grounded in the selected city's live data and the family profile, with verdicts, actions, best time windows and data notes |
| **Indoor Air Advisor** | Home assessment form, ventilation guidance based on the outdoor forecast, prioritised checklist, cooking, dust and purifier advice |
| **Family Routine Planner** | Household profile and daily routine, with an AI-generated plan: suggested time, reasoning, forecast, alternative and precaution per activity |
| **Pollution Map** | MapLibre map with city search and click-to-pin, showing the model's values and plain data-derived insights for any point |
| **Insights** | AQI, PM2.5 and PM10 trends, 48-hour forecast bars, pollutant comparison, daily summaries, calculated insights |
| **Settings** | AQI standard and scale reference, privacy controls (see, export and clear saved data), live system status, data credits |

Honesty rules built into the product:

- AQI is always named "US AQI" or "European AQI", never the Indian CPCB AQI.
- Data is described as modelled, not measured. Past hours are labelled "model analysis" and future hours "forecast".
- Indoor air quality is never claimed to be measured.
- There is no heatmap, because the model has no street-level resolution.
- No AI answer is shown without validation.

## Tech stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Recharts, React Router, MapLibre GL
- **Backend:** Node.js, Express, TypeScript, Zod, express-rate-limit, Helmet
- **AI:** Google Gemini API (`@google/genai`) with structured prompts and validated JSON responses
- **Data:** Open-Meteo Air Quality API and Open-Meteo Geocoding API
- **Hosting:** Vercel (frontend), Render (backend)

## System architecture

```
Browser (React SPA, Vercel)
   │  /api/*  (HTTPS, CORS restricted to the frontend origin)
   ▼
Express API (Render)
   ├── Validation (Zod) ── Rate limiting ── Error handler
   ├── openMeteoService ──► Open-Meteo Geocoding + Air Quality APIs (10-minute cache)
   └── recommendationService ──► geminiService ──► Gemini API (main model, fallback model)
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design.

## Data flow

1. The user searches a city; the browser calls `GET /api/geocoding/search`, which queries the Open-Meteo Geocoding API.
2. The chosen coordinates go to `GET /api/air-quality` and `GET /api/air-quality/forecast`; the server fetches and normalises
   the Open-Meteo response, adding AQI categories and WHO guideline ratios.
3. The dashboard renders AQI, pollutants and charts from that data.
4. For an AI feature, the browser sends **only the location and the family profile** (age groups and a sensitivity flag, no names).
5. The server fetches the air data itself, builds a structured prompt, calls Gemini, validates the JSON against a schema
   (retrying once), and returns the result with metadata about the data it used.
6. The browser renders the result and shows the data time, so the user can see what the advice is based on.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Status, environment, uptime, whether Gemini is configured |
| GET | `/api/air-quality?latitude=&longitude=` | Current AQI (US and European), six pollutants, WHO ratios |
| GET | `/api/air-quality/forecast?latitude=&longitude=&pastDays=&forecastDays=` | Hourly series (past analysis and forecast) and daily summaries |
| GET | `/api/geocoding/search?q=` | City search |
| POST | `/api/ai/recommendations` | Dashboard recommendations |
| POST | `/api/ai/chat` | Assistant answer with conversation history |
| POST | `/api/ai/indoor-advice` | Indoor air plan from the home assessment |
| POST | `/api/ai/daily-plan` | Plan for the family's routine |

Every error uses one shape: `{ "error": { "code", "message", "details?" } }`.

## AI prompt design

Each AI request builds one system instruction from five blocks: **rules**, **air quality data** (current values, the current hour
plus the next 36 hourly rows, and daily summaries), **family profile**, **task**, and **response format**. Gemini is asked for JSON
only, the server validates it with Zod, retries once on a malformed answer, and falls back to a second model on timeouts, overload
or quota errors. The rules forbid invented measurements, medical claims, claims about indoor air quality, and mislabelled AQI
scales.

## Folder structure

```
BreatheWise/
├── client/
│   └── src/
│       ├── components/   layout, dashboard, assistant, indoor, planner, map, insights, settings, common, ui (shadcn)
│       ├── pages/        Dashboard, AIAdvisor, IndoorAir, FamilyPlanner, PollutionMapPage, Insights, Settings
│       ├── services/     api client, air quality, AI, geocoding
│       ├── hooks/        useAirQuality, useFamilyProfile, useRoutine, useIndoorAssessment, useApiHealth
│       ├── context/      AppContext (location, AQI standard, family profile, air data)
│       ├── types/        airQuality, family, assistant
│       └── utils/        aqiUtils, formatters, chartUtils, insights, localData
├── server/
│   └── src/
│       ├── config/       env validation
│       ├── controllers/  airQuality, geocoding, ai
│       ├── routes/       airQuality, geocoding, ai
│       ├── services/     openMeteoService, geminiService, recommendationService
│       ├── middleware/   errorHandler, rateLimiter
│       └── utils/        aqiCalculator
├── docs/                 ARCHITECTURE.md
└── package.json          root scripts
```

## Local setup

Requirements: Node.js 20 or newer and a free Gemini API key from https://aistudio.google.com/apikey.

```bash
git clone https://github.com/Sidharthsahoo-code/BreatheWise.git
cd BreatheWise
npm run install:all

cp server/.env.example server/.env    # then add your GEMINI_API_KEY
cp client/.env.example client/.env

npm run dev
```

On Windows PowerShell use `Copy-Item server\.env.example server\.env` and `Copy-Item client\.env.example client\.env`.

The client runs on http://localhost:5173 and the API on http://localhost:5000. In development the Vite proxy forwards `/api`.
Without a Gemini key everything except the AI features works, and the AI endpoints return a clear "not configured" error.

## Environment variables

**server/.env**

| Variable | Default | Purpose |
|---|---|---|
| `NODE_ENV` | `development` | `production` on Render |
| `PORT` | `5000` | Render sets this automatically |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `GEMINI_API_KEY` | none | Gemini credential, never sent to the browser |
| `GEMINI_MODEL` | `gemini-3.6-flash` | Main model |
| `GEMINI_FALLBACK_MODEL` | none | Used when the main model times out, is overloaded or over quota |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window |
| `RATE_LIMIT_MAX` | `100` | Requests per window, all endpoints |
| `AI_RATE_LIMIT_MAX` | `15` | Requests per window, AI endpoints |

**client/.env**

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `/api` | Backend base URL; set to the Render URL plus `/api` in production |

## Development commands

| Command | Purpose |
|---|---|
| `npm run dev` | Run client and server together |
| `npm run build` | Type-check and build both |
| `npm run lint --prefix client` | Lint the client |
| `npm run typecheck --prefix server` | Type-check the server |

## Deployment

**Backend (Render):** Web Service, root directory `server`, build command `npm install --include=dev && npm run build`, start
command `npm start`, health check path `/api/health`, with the server environment variables above.

**Frontend (Vercel):** root directory `client`, Vite preset, environment variable
`VITE_API_BASE_URL=https://<render-service>.onrender.com/api` (it is baked in at build time, so redeploy after changing it).
`client/vercel.json` rewrites all routes to `index.html` so deep links work. Then set `CLIENT_ORIGIN` on Render to the Vercel URL.

## Security and privacy

- Gemini credentials live only in server environment variables and are never exposed to the browser.
- All request bodies and queries are validated with Zod; AI responses are validated before they are returned.
- CORS is restricted to the configured frontend origins; Helmet sets secure headers.
- A general rate limit and a stricter AI rate limit protect the API and the Gemini quota.
- The family profile, routine and home answers are stored only in the user's browser, and can be exported or cleared from Settings.
  No names are collected, and only age groups and the sensitivity flag are sent to the AI.

## Limitations and future improvements

- Data is modelled on a coarse grid (about 10 to 40 km), not measured at street level or at a nearby station. Ground-station data
  (for example OpenAQ) could be added alongside it.
- The free hosting tier sleeps when idle, causing slow first requests.
- AI output is general guidance, can contain mistakes, and is not medical advice. It is English only.
- Indoor air quality is not measured; an indoor sensor integration would make the advisor much stronger.
- There are no user accounts and nothing is synced across devices. Supabase persistence is the planned next step.
- Automated tests are not included in this MVP; unit tests for the insight calculations and API contract tests are the priority.
- Further ideas: Hindi and Odia, push alerts for bad-air days, streaming AI responses, and exporting the daily plan.