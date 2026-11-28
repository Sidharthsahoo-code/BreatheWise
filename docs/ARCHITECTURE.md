# Architecture

## Overview

BreatheWise is a monorepo with a React single-page app (`client/`) and a stateless Express API (`server/`). The API owns every
external integration and every secret; the browser only talks to the API.

```mermaid
sequenceDiagram
  participant U as User
  participant C as React client (Vercel)
  participant S as Express API (Render)
  participant O as Open-Meteo
  participant G as Gemini

  U->>C: Select a city
  C->>S: GET /api/geocoding/search
  S->>O: Geocoding API
  O-->>S: Places
  S-->>C: Normalised places
  C->>S: GET /api/air-quality (+ /forecast)
  S->>O: Air Quality API (cached 10 min)
  O-->>S: Hourly model data
  S-->>C: Normalised AQI, pollutants, hourly series
  U->>C: Ask the assistant / generate a plan
  C->>S: POST /api/ai/* (location + family profile only)
  S->>O: Latest air data (cache hit)
  S->>G: System prompt (rules, data, profile, task, format)
  G-->>S: JSON
  S->>S: Validate with Zod, retry once, fall back to second model
  S-->>C: Validated result + metadata
```

## Backend

| Layer | Responsibility |
|---|---|
| `config/env.ts` | Validates environment variables at startup and fails fast on invalid values |
| `routes/` and `controllers/` | Map endpoints to services; each controller validates input with Zod before doing work |
| `services/openMeteoService.ts` | The only module that talks to Open-Meteo: fetching, timeouts, error mapping, normalisation, daily summaries, in-memory cache |
| `services/geminiService.ts` | The only module that talks to Gemini: client setup, timeout, retry, model fallback, JSON parsing and validation |
| `services/recommendationService.ts` | Request and response contracts, prompt building, and the four AI features |
| `middleware/` | Central error handler with one error shape; general and AI-specific rate limiters |
| `utils/aqiCalculator.ts` | AQI category bands and WHO guideline comparison. AQI values themselves come from Open-Meteo |

### Reliability decisions

- **Cache:** upstream air data is cached in memory for 10 minutes per rounded coordinate pair, so the dashboard, charts and AI
  requests share one upstream call.
- **Timeouts and error mapping:** every upstream call has a timeout (10 s for Open-Meteo, 25 s per Gemini call) and maps failures
  to specific codes (`UPSTREAM_TIMEOUT`, `AI_QUOTA_EXCEEDED`, `AI_TIMEOUT`, and so on) with user-readable messages.
- **Model fallback:** if the main Gemini model times out, is overloaded, retired or over quota, the same request goes to a
  fallback model. A malformed answer is retried once.
- **No silent substitution:** missing values stay `null` and are shown as unavailable; nothing is replaced with made-up data.

### Security

Secrets are environment-only; CORS is limited to configured origins; Helmet headers are on; request bodies are capped at 100 KB;
all input is validated; `/api` has a general rate limit and `/api/ai` a stricter one; AI endpoints accept only a location and age
groups, never free-form personal data beyond a length-limited chat question and activity names.

## Frontend

- **State:** `AppContext` holds the selected location, AQI standard, family profile and the dashboard's air data; each is
  persisted in the browser. Page-level state (chat, plans, checklists) lives in `sessionStorage` or `localStorage` as appropriate.
- **Data fetching:** hooks use `AbortController`, ignore stale responses, and expose `loading`, `error` and `retry`.
- **UI states:** every data view has a skeleton, an error state with retry, and an empty state.
- **Performance:** pages are loaded on demand with `React.lazy` and `Suspense`, so the map and chart libraries are not shipped
  with the first screen.
- **Design system:** Tailwind tokens (forest green, emerald, off-white, charcoal, muted blue) plus AQI colour tokens; shadcn/ui
  components; consistent page layout; collapsible sidebar on desktop and a drawer on mobile.
- **Charts:** Recharts, with past hours drawn as a solid line and forecast hours dashed, and a "Now" marker.
- **Map:** MapLibre GL on desaturated OpenStreetMap tiles with one marker per point; no heatmap, because the data has no
  street-level resolution.

## Key design decisions

1. **The server fetches air data for AI requests.** The browser sends only a location, so it cannot inject fabricated measurements
   into a prompt, and payloads stay small.
2. **Insights are calculated, not generated.** The Insights page and map observations come from arithmetic on the model values,
   so they cost no AI quota and cannot be hallucinated.
3. **Modelled data is labelled as modelled** everywhere it appears, and "past" is called model analysis, never "observed".
4. **Structured output over free text.** Every AI feature returns a fixed JSON shape, so the UI renders verdicts, priorities and
   times consistently instead of parsing prose.

## Deployment topology

Vercel serves the static SPA (all routes rewritten to `index.html`). Render runs the Express API behind its proxy
(`trust proxy` is set so rate limiting sees real client IPs). The two are connected by `VITE_API_BASE_URL` (build-time, frontend)
and `CLIENT_ORIGIN` (runtime, backend).