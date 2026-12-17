# Sweety 2.0 – AI-Powered Glucose & Nutrition Companion

> *"A little care. A healthier you."*

Sweety 2.0 is a full-stack blood glucose tracker and AI-powered Indian nutrition wellness companion built with **React**, **Framer Motion**, **Recharts**, **Express.js**, and **PostgreSQL**. It pairs a luminous **half light-blue / half white cross-snake frosted glass UI** and iOS-style navbar-origin page transitions with strict user data isolation, validation, reports, a 22-dish Indian Food Library, Smart Meal Analyzer, 7-day AI Weekly Meal Planner, and a Multilingual Voice/Text Companion.

---

## Key Features

### Blood Glucose Tracking & Reports
- **Overview Dashboard (`/dashboard`)**: Frosted glass Welcome Hero card, Today's Glucose Summary (Highest, Lowest, 1-decimal Average, `X/4` progress), connected 4-slot Today's Reading Timeline (`Morning (Fasting)`, `After Breakfast`, `After Lunch`, `After Dinner`), interactive `Recharts` monthly trend chart with slot filters, Health Insights, and **Your Daily Nutrition Companion**.
- **My Glucose (`/readings`)**: Searchable, paginated reading history with date/time-slot filtering, inline edit & confirmation delete modals, and CSV export.
- **Health Reports (`/reports`)**: Three report views (`Daily Report`, `Month-to-Date Report`, and `Previous Month Report`) with 4-slot breakdown, period stats, and trend visualization.
- **Validation & User Isolation**: Enforces whole-number glucose readings (`40–600 mg/dL`), no future dates, max 4 slots per date, unique `(user_id, date, time_slot)`, `bcrypt` password hashing, and strict JWT-scoped access control.

### AI Nutrition, Food Library & Multilingual Companion
- **Multilingual Voice/Text Glucose Companion**: Built into both the post-reading modal and the floating **Ask Sweety** drawer (`Web Speech API` voice input + spoken audio playback with server-side Q&A persistence across English, Hindi, Telugu, Tamil, Kannada, Malayalam, Spanish, French, German, Arabic, and Chinese).
- **AI Nutrition Assistant (`/ai-nutrition`)**: Combines multi-day glucose history, recent trends, meal timing, dietary preference (`vegetarian` / `non_vegetarian` / `vegan`), food allergies, dislikes, and goals into personalized food recommendations, foods to limit, hydration tips, and clinician/urgent-care safety notices for unusual values. Supports configurable server-side OpenAI / Gemini providers with automatic deterministic fallback.
- **Indian Food Library (`/food-library`)**: 22 PostgreSQL-backed South & North Indian dishes with local food photography, IFCT 2017 / USDA nutrition estimates, recipe steps, category/diet/high-fiber/protein-rich filters, search, and user Favorites.
- **Smart Meal Analyzer (`/meal-analyzer`)**: Parses natural-language meal descriptions (e.g., `"2 idlis and one bowl of sambar"`) with portion scaling (`Small`, `Regular`, `Large`), portion assumptions, macro breakdown pie/bar charts, and lookup history.
- **AI Weekly Meal Planner (`/meal-planner`)**: Personalized `Monday–Sunday` 4-meal planner supporting single-slot regeneration, dish replacement, meal completion toggles, plan saving, and weekly macro charts.
- **My Profile & Preferences (`/settings`)**: Dietary classification, allergies, disliked foods, cuisine, meal timings, nutrition goals, optional dietary restrictions, profile name updates, and password rotation.

---

## Tech Stack

- **Frontend**: React 18, React Router v6, Framer Motion, Recharts, Lucide React, Axios, Vite 6
- **Backend**: Node.js (ESM), Express.js, Helmet, CORS, bcrypt, `jsonwebtoken`
- **Database**: PostgreSQL (`pg` connection pool for PostgreSQL, with embedded `@electric-sql/pglite` automatic local fallback when `DATABASE_URL` is blank)

---

## How to Install

### Prerequisites
- **Node.js** `v18+` (recommended `v20+`) and `npm` `v9+`
- *(Optional)* Local or hosted **PostgreSQL** `v14+` (if omitted, Sweety runs automatically on embedded `@electric-sql/pglite`)

### Install Dependencies
Install root tooling plus server and client packages in one step:
```bash
npm run install:all
```

Or install each workspace manually:
```bash
npm install
npm --prefix server install
npm --prefix client install
```

---

## Environment Variables (`.env.example`)

Copy `.env.example` to `.env` at the repository root (or `server/.env`) before running in production or configuring external PostgreSQL / AI providers:

```bash
cp .env.example .env
```

All variables documented in `.env.example` (no real secrets included):

| Variable | Default / Example | Purpose |
| :--- | :--- | :--- |
| `PORT` | `5000` | Express API port |
| `NODE_ENV` | `development` | Runtime mode (`development`, `production`, `test`) |
| `DATABASE_URL` | *(blank)* or `postgresql://...` | PostgreSQL connection URL; leave blank to use embedded PGlite |
| `PGLITE_DATA_DIR` | `./server/.pglite-data` | Custom storage path when using embedded PGlite |
| `PGLITE_TEST_DIR` | `memory://` | Isolated storage used during `NODE_ENV=test` |
| `JWT_SECRET` | `sweety_dev_super_secret_key_...` | Signing key for JWT auth tokens (replace in production) |
| `JWT_EXPIRES_IN` | `7d` | JWT expiration duration |
| `CLIENT_URL` | `http://localhost:5173` | Allowed frontend origin for Express CORS |
| `VITE_API_URL` | `/api` | Frontend Axios base URL (`/api` proxies to port `5000` in dev) |
| `AI_PROVIDER` | `auto` | AI engine selector: `auto` \| `openai` \| `gemini` \| `fallback` |
| `AI_API_KEY` | *(blank)* | Server-side AI provider key (never exposed to browser) |
| `OPENAI_API_KEY` | *(blank)* | Alternative OpenAI key if `AI_API_KEY` is blank |
| `GEMINI_API_KEY` | *(blank)* | Alternative Gemini key if `AI_API_KEY` is blank |
| `AI_MODEL` | *(blank)* | Optional model override (`gpt-4o-mini` / `gemini-2.0-flash`) |
| `AI_BASE_URL` | *(blank)* | Optional custom OpenAI-compatible endpoint URL |

---

## Database Setup & Seed Script

The schema ([server/src/db/schema.sql](server/src/db/schema.sql)) creates `users`, `readings`, `foods`, `user_nutrition_preferences`, `user_favorites`, `meal_plans`, `meal_analyses`, and `assistant_messages`.

### Option A: Standard PostgreSQL
1. Create a PostgreSQL database (for example, `sweety`):
   ```bash
   createdb sweety
   ```
2. Set `DATABASE_URL` in `.env` (for example, `postgresql://postgres:your_password@localhost:5432/sweety`).
3. Initialize tables and seed demo data:
   ```bash
   npm run db:setup
   npm run db:seed
   ```

### Option B: Embedded Zero-Config PostgreSQL (`@electric-sql/pglite`)
Leave `DATABASE_URL=` blank in `.env` and run:
```bash
npm run db:setup
npm run db:seed
```
Embedded data persists locally inside `server/.pglite-data/`.

### Seeded Demo Account & Sample Data
Running `npm run db:seed` (implemented in [server/src/db/seed.js](server/src/db/seed.js)) idempotently seeds:
- **Demo User**: `Maya Lin` (`maya@sweety.health` / `SweetyCare123!`)
- **Sample Glucose Readings**: Previous calendar month readings, current month-to-date readings, and **3 of 4 readings for today** (leaving `After Dinner` open to demonstrate adding today's final reading)
- **22 Indian Dishes** in `foods`
- **Starter Preferences, 3 Favorites, and a 7-Day Meal Plan** for the demo account

---

## How to Run Server, Client & Tests

### Run Both Server & Client Together (Recommended)
```bash
npm run dev
```
- **Frontend Client (Vite)**: `http://localhost:5173`
- **Backend API (Express)**: `http://localhost:5000/api` (`GET /api/health`)

### Run Server Only
```bash
# Development (watch mode)
npm --prefix server run dev

# Production mode
npm --prefix server start
```

### Run Client Only & Build Bundle
```bash
# Vite dev server (expects API on port 5000)
npm --prefix client run dev

# Production build (outputs to client/dist)
npm run build
```

### Run Automated Tests
Run the **16-test** end-to-end backend integration suite (`node --test server/tests/api.test.js`, using isolated in-memory PostgreSQL via PGlite):
```bash
npm test
```
Tests verify health checks, `bcrypt` signup/login & duplicate email errors, unauthenticated route protection, glucose range/decimal/future-date/max-4-slots validation, today summary stats, strict cross-user isolation, daily/MTD/previous-month reports, Indian food catalog filtering, personalized AI recommendations with allergy exclusions, Smart Meal Analyzer, Weekly Meal Planner persistence, and Multilingual Q&A isolation.

---

## API Overview

- **Auth**: `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile`
- **Readings**: `GET /api/readings/today`, `GET /api/readings/summary`, `GET /api/readings`, `POST /api/readings`, `PUT /api/readings/:id`, `DELETE /api/readings/:id`
- **Reports**: `GET /api/reports/daily`, `GET /api/reports/month-to-date`, `GET /api/reports/previous-month`
- **Nutrition & AI**: `GET /api/nutrition/food-library`, `POST /api/nutrition/recommendations`, `POST /api/nutrition/analyze-meal`, `GET /api/nutrition/analyze-meal/history`, `GET /api/nutrition/meal-plan`, `POST /api/nutrition/meal-plan/generate`, `PUT /api/nutrition/meal-plan`, `GET` / `POST /api/nutrition/favorites`, `GET` / `PUT /api/nutrition/preferences`, `GET /api/nutrition/dashboard-summary`, `GET` / `POST /api/nutrition/assistant`

---

## Suggested 2–3 Minute Demo Walkthrough (Screenshots / Recording)

1. **Authentication (`/login` -> Demo Sign In)**: Showcase split frosted cross-snake card layout and 1-click demo login (`maya@sweety.health`).
2. **Overview (`/dashboard`)**: Highlight the cross-snake frosted navbar & hero card, 4 summary cards, connected `3/4` daily timeline, empty slot `+ Add Reading`, trend chart, and Daily Nutrition Companion.
3. **Log Reading + Multilingual Q&A**: Log `After Dinner` (`118 mg/dL`) via `+ Add Reading` and ask a follow-up question in English, Hindi, or Telugu inside the Reading Modal / Ask Sweety drawer.
4. **iOS Navbar Transitions Across Pages**: Click `My Glucose` -> `AI Nutrition` -> `Food Library` -> `Meal Planner` -> `Reports` -> `My Profile` to show navbar-origin animations, Smart Meal Analyzer (`"2 idlis and one bowl of sambar"`), weekly plan swap/complete controls, and all 3 Report tabs.

---

## Notes

### Assumptions
- **Wellness vs. Clinical Scope**: Sweety is designed as a supportive wellness tracking & general Indian nutrition assistant. It deliberately avoids diagnosing diabetes, prescribing medication, labeling single readings as medically "safe" or "dangerous," or recommending nutrition solely from one reading; unusually high/low entries always display clinician care-plan / urgent-care notices.
- **Reading Validation Rules**: Blood glucose entries accept whole integers from `40` to `600 mg/dL`, reject future dates relative to the user's local calendar date, and allow at most one reading per `(user_id, date, time_slot)` (`4` daily slots max).
- **Nutrition Figures**: Built-in dish macros are standard-serving reference estimates curated from IFCT 2017 (ICMR-NIN) and USDA FoodData Central rather than lab-weighed exact meal measurements.
- **Zero-Config Local Database & AI Fallback**: Embedded `@electric-sql/pglite` and the rule-based nutrition/multilingual engine allow reviewers to install, seed, and test every workflow offline without external Postgres credentials or paid AI keys, while preserving drop-in compatibility with standard PostgreSQL (`DATABASE_URL`) and OpenAI/Gemini APIs.
- **Browser Voice Features**: Spoken voice input (`SpeechRecognition`) and playback (`SpeechSynthesis`) rely on standard Web Speech APIs supported in Chromium-based browsers, with full text input fallback in browsers without speech recognition.

### What I Would Improve With More Time
- **Automated End-to-End Browser & Visual Tests**: Add a headless Playwright suite in CI covering login, CRUD validation, chart rendering, responsive viewports, and visual regression across glassmorphic themes.
- **Clinician-Shareable PDF Reports & Custom Target Bands**: Export monthly/MTD reports with time-in-range summaries and allow users to save optional clinician-configured fasting/post-meal reference targets.
- **Device & CGM Data Import**: Support CSV/Apple Health/glucometer batch imports with duplicate slot conflict resolution.
- **Photo & Barcode Food Logging**: Let users snap or scan packaged foods alongside natural-language descriptions in the Smart Meal Analyzer.
- **Offline-First PWA Sync**: Service-worker caching and queued offline reading sync for mobile use in low-connectivity areas.
