-- Sweety 2.0 PostgreSQL Schema
-- Preserves users & readings tables and adds food library, preferences, favorites, meal plans, and meal analyses

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS readings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  time_slot VARCHAR(32) NOT NULL CHECK (
    time_slot IN ('morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner')
  ),
  glucose_value INTEGER NOT NULL CHECK (glucose_value >= 40 AND glucose_value <= 600),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT readings_user_date_slot_unique UNIQUE (user_id, date, time_slot)
);

CREATE INDEX IF NOT EXISTS idx_readings_user_date ON readings (user_id, date DESC);

-- Sweety 2.0 Food Library
CREATE TABLE IF NOT EXISTS foods (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(140) NOT NULL,
  category VARCHAR(32) NOT NULL CHECK (category IN ('breakfast', 'lunch', 'dinner', 'snacks')),
  image_url VARCHAR(500) NOT NULL,
  calories INTEGER NOT NULL,
  carbohydrates NUMERIC(6,1) NOT NULL,
  protein NUMERIC(6,1) NOT NULL,
  fat NUMERIC(6,1) NOT NULL,
  fiber NUMERIC(6,1) NOT NULL,
  serving_size VARCHAR(120) NOT NULL,
  cuisine_type VARCHAR(80) NOT NULL,
  dietary_classification VARCHAR(40) NOT NULL CHECK (
    dietary_classification IN ('vegetarian', 'non_vegetarian', 'vegan')
  ),
  tags TEXT[] NOT NULL DEFAULT '{}',
  allergens TEXT[] NOT NULL DEFAULT '{}',
  description TEXT NOT NULL,
  recipe_steps TEXT[] NOT NULL DEFAULT '{}',
  nutrition_source VARCHAR(180) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_foods_category ON foods (category);
CREATE INDEX IF NOT EXISTS idx_foods_diet ON foods (dietary_classification);

-- Per-user Nutrition Personalization Preferences
CREATE TABLE IF NOT EXISTS user_nutrition_preferences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  diet_type VARCHAR(32) NOT NULL DEFAULT 'vegetarian' CHECK (
    diet_type IN ('vegetarian', 'non_vegetarian', 'vegan')
  ),
  allergies TEXT[] NOT NULL DEFAULT '{}',
  disliked_foods TEXT[] NOT NULL DEFAULT '{}',
  preferred_cuisine VARCHAR(80) NOT NULL DEFAULT 'South Indian',
  meal_timings JSONB NOT NULL DEFAULT '{"breakfast":"08:00","lunch":"13:00","snack":"17:00","dinner":"20:00"}',
  nutrition_goals TEXT[] NOT NULL DEFAULT '{}',
  dietary_restrictions TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Saved / Favorite Foods per User
CREATE TABLE IF NOT EXISTS user_favorites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  food_id INTEGER NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT user_favorites_unique UNIQUE (user_id, food_id)
);

-- Weekly Meal Plans (Monday - Sunday) per User
CREATE TABLE IF NOT EXISTS meal_plans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_label VARCHAR(80) NOT NULL DEFAULT 'Current Week Plan',
  plan_data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meal_plans_user ON meal_plans (user_id, updated_at DESC);

-- Meal Analyzer History per User
CREATE TABLE IF NOT EXISTS meal_analyses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  query_text TEXT NOT NULL,
  category VARCHAR(32),
  portion_note VARCHAR(140),
  result_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Multilingual Glucose & Food Assistant History per User
CREATE TABLE IF NOT EXISTS assistant_messages (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
  language VARCHAR(24) NOT NULL DEFAULT 'en',
  message_text TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assistant_messages_user ON assistant_messages (user_id, created_at DESC);
