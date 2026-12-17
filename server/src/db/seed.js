import { pathToFileURL } from 'node:url';
import bcrypt from 'bcrypt';
import { ensureSchema, query, closeDb, getDbMode } from './index.js';
import { getLocalTodayDateString } from '../utils/validation.js';
import { INDIAN_FOODS_SEED } from './foodsData.js';
import { generateWeeklyMealPlan } from '../services/nutritionEngine.js';

const DEMO_USER = {
  full_name: 'Maya Lin',
  email: 'maya@sweety.health',
  password: 'SweetyCare123!',
};

function formatUTCDate(dateObj) {
  const y = dateObj.getUTCFullYear();
  const m = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Generates deterministic realistic glucose readings for previous month and
 * current month up to today (never future dates).
 */
function buildSeedReadings(todayStr) {
  const [y, m, d] = todayStr.split('-').map(Number);
  const todayUTC = new Date(Date.UTC(y, m - 1, d));

  // Previous calendar month bounds
  const prevMonthStart = new Date(Date.UTC(y, m - 2, 1));
  const prevMonthEnd = new Date(Date.UTC(y, m - 1, 0));

  const entries = [];

  // Helper to produce smooth, varied realistic mg/dL values
  const makeValue = (base, dayIndex, slotOffset) => {
    const wave = Math.round(Math.sin((dayIndex + slotOffset) * 0.65) * 11);
    const drift = ((dayIndex * 7 + slotOffset * 13) % 9) - 4;
    return Math.min(260, Math.max(68, base + wave + drift));
  };

  // Seed 18 days across previous calendar month
  const prevDays = prevMonthEnd.getUTCDate();
  let dayIdx = 0;
  for (let day = 1; day <= prevDays; day++) {
    // Seed ~2 out of every 3 days for realistic variety
    if (day % 3 === 0) continue;
    const dateStr = formatUTCDate(
      new Date(Date.UTC(prevMonthStart.getUTCFullYear(), prevMonthStart.getUTCMonth(), day))
    );
    entries.push(
      { date: dateStr, time_slot: 'morning_fasting', glucose_value: makeValue(96, dayIdx, 1), hour: 7, min: 35 },
      { date: dateStr, time_slot: 'after_breakfast', glucose_value: makeValue(134, dayIdx, 2), hour: 10, min: 15 },
      { date: dateStr, time_slot: 'after_lunch', glucose_value: makeValue(128, dayIdx, 3), hour: 14, min: 20 }
    );
    if (day % 2 === 0) {
      entries.push({
        date: dateStr,
        time_slot: 'after_dinner',
        glucose_value: makeValue(122, dayIdx, 4),
        hour: 20,
        min: 45,
      });
    }
    dayIdx++;
  }

  // Seed current month from day 1 up to yesterday
  for (let day = 1; day < d; day++) {
    const dateStr = formatUTCDate(new Date(Date.UTC(y, m - 1, day)));
    entries.push(
      { date: dateStr, time_slot: 'morning_fasting', glucose_value: makeValue(94, day, 1), hour: 7, min: 30 },
      { date: dateStr, time_slot: 'after_breakfast', glucose_value: makeValue(131, day, 2), hour: 10, min: 10 },
      { date: dateStr, time_slot: 'after_lunch', glucose_value: makeValue(124, day, 3), hour: 14, min: 15 }
    );
    if (day % 2 === 1 || day === d - 1) {
      entries.push({
        date: dateStr,
        time_slot: 'after_dinner',
        glucose_value: makeValue(119, day, 4),
        hour: 20,
        min: 30,
      });
    }
  }

  // Today: seed 3 of 4 slots (leaving After Dinner open so "3/4 readings completed" shows!)
  const todayFormatted = formatUTCDate(todayUTC);
  entries.push(
    { date: todayFormatted, time_slot: 'morning_fasting', glucose_value: 95, hour: 7, min: 40 },
    { date: todayFormatted, time_slot: 'after_breakfast', glucose_value: 136, hour: 10, min: 15 },
    { date: todayFormatted, time_slot: 'after_lunch', glucose_value: 124, hour: 14, min: 25 }
  );

  return entries;
}

let foodsSeedPromise = null;

export async function ensureFoodsSeeded() {
  if (!foodsSeedPromise) {
    foodsSeedPromise = (async () => {
      for (const food of INDIAN_FOODS_SEED) {
        await query(
          `INSERT INTO foods (
            slug, name, category, image_url, calories, carbohydrates,
            protein, fat, fiber, serving_size, cuisine_type,
            dietary_classification, tags, allergens, description,
            recipe_steps, nutrition_source
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11,
            $12, $13, $14, $15,
            $16, $17
          )
          ON CONFLICT (slug) DO UPDATE SET
            name = EXCLUDED.name,
            category = EXCLUDED.category,
            image_url = EXCLUDED.image_url,
            calories = EXCLUDED.calories,
            carbohydrates = EXCLUDED.carbohydrates,
            protein = EXCLUDED.protein,
            fat = EXCLUDED.fat,
            fiber = EXCLUDED.fiber,
            serving_size = EXCLUDED.serving_size,
            cuisine_type = EXCLUDED.cuisine_type,
            dietary_classification = EXCLUDED.dietary_classification,
            tags = EXCLUDED.tags,
            allergens = EXCLUDED.allergens,
            description = EXCLUDED.description,
            recipe_steps = EXCLUDED.recipe_steps,
            nutrition_source = EXCLUDED.nutrition_source`,
          [
            food.slug,
            food.name,
            food.category,
            food.image_url,
            food.calories,
            food.carbohydrates,
            food.protein,
            food.fat,
            food.fiber,
            food.serving_size,
            food.cuisine_type,
            food.dietary_classification,
            food.tags,
            food.allergens,
            food.description,
            food.recipe_steps,
            food.nutrition_source,
          ]
        );
      }
    })().catch((err) => {
      foodsSeedPromise = null;
      throw err;
    });
  }
  return foodsSeedPromise;
}

export async function seedDatabase() {
  await ensureSchema();
  await ensureFoodsSeeded();

  const passwordHash = await bcrypt.hash(DEMO_USER.password, 10);

  let userRes = await query('SELECT id, full_name, email FROM users WHERE email = $1', [
    DEMO_USER.email,
  ]);

  let userId;
  if (userRes.rows.length === 0) {
    const insertUser = await query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [DEMO_USER.full_name, DEMO_USER.email, passwordHash]
    );
    userId = insertUser.rows[0].id;
  } else {
    userId = userRes.rows[0].id;
  }

  const todayStr = getLocalTodayDateString();
  const readings = buildSeedReadings(todayStr);

  let insertedCount = 0;
  for (const item of readings) {
    const recordedAt = `${item.date}T${String(item.hour).padStart(2, '0')}:${String(item.min).padStart(2, '0')}:00`;
    const res = await query(
      `INSERT INTO readings (user_id, date, time_slot, glucose_value, recorded_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, date, time_slot) DO NOTHING
       RETURNING id`,
      [userId, item.date, item.time_slot, item.glucose_value, recordedAt]
    );
    if (res.rows.length > 0) insertedCount++;
  }

  // Seed Maya's nutrition preferences if missing
  await query(
    `INSERT INTO user_nutrition_preferences (
      user_id, diet_type, allergies, disliked_foods, preferred_cuisine, meal_timings, nutrition_goals, dietary_restrictions
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    ON CONFLICT (user_id) DO NOTHING`,
    [
      userId,
      'vegetarian',
      [],
      [],
      'South Indian',
      JSON.stringify({
        breakfast: '08:00',
        lunch: '13:00',
        snack: '17:00',
        dinner: '20:00',
      }),
      ['Higher daily fiber', 'Consistent protein intake', 'Balanced meal portions'],
      '',
    ]
  );

  // Seed starter favorites for Maya
  const favFoodSlugs = ['pesarattu', 'millet-rice-sambar', 'roasted-chana'];
  const favFoodsRes = await query(
    'SELECT id FROM foods WHERE slug = ANY($1)',
    [favFoodSlugs]
  );
  for (const row of favFoodsRes.rows) {
    await query(
      `INSERT INTO user_favorites (user_id, food_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, food_id) DO NOTHING`,
      [userId, row.id]
    );
  }

  // Seed initial weekly meal plan if none exists
  const existingPlan = await query(
    'SELECT id FROM meal_plans WHERE user_id = $1 LIMIT 1',
    [userId]
  );
  if (existingPlan.rows.length === 0) {
    const [allFoodsRes, userReadingsRes, prefsRes] = await Promise.all([
      query('SELECT * FROM foods ORDER BY id ASC'),
      query(
        `SELECT TO_CHAR(date, 'YYYY-MM-DD') AS date, time_slot, glucose_value, recorded_at
         FROM readings WHERE user_id = $1 ORDER BY date DESC, recorded_at DESC LIMIT 14`,
        [userId]
      ),
      query('SELECT * FROM user_nutrition_preferences WHERE user_id = $1', [userId]),
    ]);
    const generatedPlan = generateWeeklyMealPlan({
      foods: allFoodsRes.rows,
      preferences: prefsRes.rows[0] || {},
      readings: userReadingsRes.rows,
    });
    await query(
      'INSERT INTO meal_plans (user_id, week_label, plan_data) VALUES ($1, $2, $3)',
      [userId, 'Weekly Balanced Indian Plan', JSON.stringify(generatedPlan)]
    );
  }

  console.log(
    `[Sweety Seed] Done (DB mode: ${getDbMode()}). Demo account: ${DEMO_USER.email} / ${DEMO_USER.password} (${insertedCount} new readings added, ${INDIAN_FOODS_SEED.length} Indian foods synced).`
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedDatabase()
    .then(() => closeDb())
    .catch(async (err) => {
      console.error('[Sweety Seed] Failed:', err);
      await closeDb();
      process.exit(1);
    });
}
