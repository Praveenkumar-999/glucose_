process.env.NODE_ENV = 'test';

import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/index.js';
import { ensureSchema, query, closeDb } from '../src/db/index.js';
import { getLocalTodayDateString } from '../src/utils/validation.js';

let app;

function addDays(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function getPrevMonthDate(todayStr, dayNum) {
  const [y, m] = todayStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 2, dayNum));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

test.before(async () => {
  process.env.NODE_ENV = 'test';
  await ensureSchema();
  app = createApp();
});

test.after(async () => {
  await closeDb();
});

test('Sweety API end-to-end authentication, validation, CRUD, isolation, and reports', async (t) => {
  const today = getLocalTodayDateString();
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);

  let tokenA = '';
  let userAId = 0;
  let tokenB = '';
  let readingAId = 0;

  await t.test('GET /api/health responds ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  await t.test('Auth signup hashes password with bcrypt and issues JWT', async () => {
    const rawPassword = 'StrongPassword99!';
    const res = await request(app).post('/api/auth/signup').send({
      full_name: 'Alice Tester',
      email: 'alice@example.com',
      password: rawPassword,
    });

    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'alice@example.com');
    assert.equal(res.body.user.password_hash, undefined);
    tokenA = res.body.token;
    userAId = res.body.user.id;

    // Verify password is never stored in plain text
    const dbUser = await query('SELECT password_hash FROM users WHERE id = $1', [userAId]);
    assert.notEqual(dbUser.rows[0].password_hash, rawPassword);
    assert.match(dbUser.rows[0].password_hash, /^\$2[aby]\$/);
  });

  await t.test('Duplicate email signup returns 409 and invalid login returns 401', async () => {
    const dupRes = await request(app).post('/api/auth/signup').send({
      full_name: 'Alice Clone',
      email: 'alice@example.com',
      password: 'StrongPassword99!',
    });
    assert.equal(dupRes.status, 409);

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword!',
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'StrongPassword99!',
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.body.token);
  });

  await t.test('Protected endpoints reject unauthenticated requests', async () => {
    const res = await request(app).get('/api/readings');
    assert.equal(res.status, 401);
  });

  await t.test('Validation rejects out-of-range glucose, decimals, invalid slots, and future dates', async () => {
    const invalidCases = [
      { date: today, time_slot: 'morning_fasting', glucose_value: 39 },
      { date: today, time_slot: 'morning_fasting', glucose_value: 601 },
      { date: today, time_slot: 'morning_fasting', glucose_value: 112.5 },
      { date: today, time_slot: 'morning_fasting', glucose_value: '120abc' },
      { date: today, time_slot: 'midnight_snack', glucose_value: 110 },
      { date: tomorrow, time_slot: 'morning_fasting', glucose_value: 110 },
    ];

    for (const payload of invalidCases) {
      const res = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${tokenA}`)
        .send(payload);
      assert.equal(res.status, 400, `Expected 400 for payload ${JSON.stringify(payload)}`);
    }
  });

  await t.test('Allows boundary values (40 and 600), max 4 slots per day, and rejects duplicates', async () => {
    const r1 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: today, time_slot: 'morning_fasting', glucose_value: 92 });
    assert.equal(r1.status, 201);
    readingAId = r1.body.reading.id;

    // Duplicate slot rejected with 409
    const dup = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: today, time_slot: 'morning_fasting', glucose_value: 105 });
    assert.equal(dup.status, 409);

    const r2 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: today, time_slot: 'after_breakfast', glucose_value: 145 });
    assert.equal(r2.status, 201);

    const r3 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: today, time_slot: 'after_lunch', glucose_value: 40 });
    assert.equal(r3.status, 201);

    const r4 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: today, time_slot: 'after_dinner', glucose_value: 600 });
    assert.equal(r4.status, 201);

    // Update r3 & r4 to realistic numbers for later summary math checks
    const upd3 = await request(app)
      .put(`/api/readings/${r3.body.reading.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ glucose_value: 125 });
    assert.equal(upd3.status, 200);

    const upd4 = await request(app)
      .put(`/api/readings/${r4.body.reading.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ glucose_value: 118 });
    assert.equal(upd4.status, 200);

    // Trying to update one reading into an occupied slot returns 409
    const collide = await request(app)
      .put(`/api/readings/${r4.body.reading.id}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ time_slot: 'morning_fasting' });
    assert.equal(collide.status, 409);
  });

  await t.test('Today summary computes exact highest, lowest, 1-decimal average, and 4 slots', async () => {
    const res = await request(app)
      .get(`/api/readings/today?date=${today}`)
      .set('Authorization', `Bearer ${tokenA}`);

    assert.equal(res.status, 200);
    // Readings: 92, 145, 125, 118 -> sum=480, avg=120.0, max=145, min=92
    assert.equal(res.body.summary.highest, 145);
    assert.equal(res.body.summary.lowest, 92);
    assert.equal(res.body.summary.average, 120);
    assert.equal(res.body.summary.completedSlots, 4);
    assert.equal(res.body.slots.length, 4);
  });

  await t.test('User isolation prevents User B from viewing, editing, or deleting User A readings', async () => {
    const signupB = await request(app).post('/api/auth/signup').send({
      full_name: 'Bob Isolated',
      email: 'bob@example.com',
      password: 'BobPassword99!',
    });
    assert.equal(signupB.status, 201);
    tokenB = signupB.body.token;

    // User B sees 0 readings
    const listB = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(listB.status, 200);
    assert.equal(listB.body.readings.length, 0);

    // User B cannot update or delete User A's reading
    const putB = await request(app)
      .put(`/api/readings/${readingAId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ glucose_value: 111 });
    assert.equal(putB.status, 404);

    const delB = await request(app)
      .delete(`/api/readings/${readingAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(delB.status, 404);

    // User B can log the exact same date & time slot independently
    const createB = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ date: today, time_slot: 'morning_fasting', glucose_value: 101 });
    assert.equal(createB.status, 201);
  });

  await t.test('Daily, Month-to-Date, and Previous Month reports compute accurately', async () => {
    // Add a reading in previous month for Alice
    const prevDate = getPrevMonthDate(today, 15);
    const prevRes = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: prevDate, time_slot: 'morning_fasting', glucose_value: 99 });
    assert.equal(prevRes.status, 201);

    const prevRes2 = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: prevDate, time_slot: 'after_lunch', glucose_value: 132 });
    assert.equal(prevRes2.status, 201);

    // Daily report for today
    const dailyRes = await request(app)
      .get(`/api/reports/daily?date=${today}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(dailyRes.status, 200);
    assert.equal(dailyRes.body.summary.totalReadings, 4);
    assert.equal(dailyRes.body.summary.highest, 145);

    // Daily report for empty date (yesterday)
    const emptyDaily = await request(app)
      .get(`/api/reports/daily?date=${yesterday}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(emptyDaily.status, 200);
    assert.equal(emptyDaily.body.summary.totalReadings, 0);
    assert.equal(emptyDaily.body.summary.average, null);

    // Month-to-date report
    const mtdRes = await request(app)
      .get(`/api/reports/month-to-date?date=${today}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(mtdRes.status, 200);
    assert.equal(mtdRes.body.summary.totalReadings, 4);
    assert.equal(mtdRes.body.trend.length, 1);

    // Previous month report
    const prevReport = await request(app)
      .get(`/api/reports/previous-month?date=${today}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(prevReport.status, 200);
    assert.equal(prevReport.body.summary.totalReadings, 2);
    assert.equal(prevReport.body.summary.average, 115.5);
  });

  await t.test('User A can delete own reading', async () => {
    const delRes = await request(app)
      .delete(`/api/readings/${readingAId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(delRes.status, 200);
  });

  await t.test('Sweety 2.0 Food Library seeds 22 Indian dishes and supports filters', async () => {
    const allRes = await request(app)
      .get('/api/nutrition/food-library')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(allRes.status, 200);
    assert.equal(allRes.body.foods.length, 22);

    const breakfastRes = await request(app)
      .get('/api/nutrition/food-library?category=breakfast')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(breakfastRes.status, 200);
    assert.equal(breakfastRes.body.foods.length, 6);

    const vegOnlyRes = await request(app)
      .get('/api/nutrition/food-library?diet=vegetarian&tag=protein_rich')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(vegOnlyRes.status, 200);
    assert.ok(vegOnlyRes.body.foods.length >= 4);
    assert.ok(
      vegOnlyRes.body.foods.every((f) => f.dietary_classification !== 'non_vegetarian')
    );
  });

  await t.test('Sweety 2.0 Preferences & AI Recommendations enforce allergies, diet, safety notices, and isolation', async () => {
    // Save User A preferences: vegan + dairy & nuts allergies
    const prefRes = await request(app)
      .put('/api/nutrition/preferences')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        diet_type: 'vegan',
        allergies: ['dairy', 'nuts'],
        disliked_foods: ['upma'],
        preferred_cuisine: 'South Indian',
        nutrition_goals: ['Higher daily fiber'],
      });
    assert.equal(prefRes.status, 200);
    assert.equal(prefRes.body.preferences.diet_type, 'vegan');

    // Recommendations for User A must strictly exclude dairy, nuts, non-veg, and disliked upma
    const recRes = await request(app)
      .post('/api/nutrition/recommendations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ category: 'snacks' });
    assert.equal(recRes.status, 200);
    assert.ok(recRes.body.recommendedFoods.length >= 3);
    assert.ok(
      recRes.body.recommendedFoods.every(
        (f) =>
          f.dietary_classification === 'vegan' &&
          !f.allergens.includes('dairy') &&
          !f.allergens.includes('nuts')
      )
    );

    // Unusually low reading triggers urgent/clinician safety notice for User A only
    const lowReading = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: yesterday, time_slot: 'morning_fasting', glucose_value: 52 });
    assert.equal(lowReading.status, 201);

    const lowRecRes = await request(app)
      .post('/api/nutrition/recommendations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
    assert.equal(lowRecRes.status, 200);
    assert.ok(lowRecRes.body.safetyNotice);
    assert.equal(lowRecRes.body.safetyNotice.level, 'urgent');

    // User B does NOT see User A's safety notice or allergies
    const recB = await request(app)
      .post('/api/nutrition/recommendations')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({});
    assert.equal(recB.status, 200);
    assert.equal(recB.body.safetyNotice, null);
  });

  await t.test('Sweety 2.0 Smart Meal Analyzer estimates "2 idlis and one bowl of sambar"', async () => {
    const res = await request(app)
      .post('/api/nutrition/analyze-meal')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        queryText: '2 idlis and one bowl of sambar',
        category: 'breakfast',
        portionSize: 'regular',
      });
    assert.equal(res.status, 200);
    assert.equal(res.body.analysis.items.length, 2);
    assert.ok(res.body.analysis.totals.calories > 150);
    assert.ok(res.body.analysis.totals.carbohydrates > 25);
    assert.ok(res.body.analysis.totals.protein > 5);
    assert.ok(res.body.analysis.totals.fiber > 2);
  });

  await t.test('Sweety 2.0 Weekly Meal Planner and Favorites persist per user', async () => {
    const planRes = await request(app)
      .get('/api/nutrition/meal-plan')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(planRes.status, 200);
    assert.equal(planRes.body.plan.plan_data.days.length, 7);
    assert.equal(planRes.body.overview.totalMeals, 28);

    // Toggle Monday breakfast completed
    const toggleRes = await request(app)
      .put('/api/nutrition/meal-plan')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ action: 'toggle_complete', dayIndex: 0, mealSlot: 'breakfast' });
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.body.overview.completedMeals, 1);

    // Toggle favorite
    const firstFoodId = planRes.body.plan.plan_data.days[0].meals.breakfast.food_id;
    const favRes = await request(app)
      .post('/api/nutrition/favorites')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ foodId: firstFoodId });
    assert.equal(favRes.status, 200);
    assert.equal(favRes.body.isFavorite, true);

    // User B still has 0 favorites
    const favB = await request(app)
      .get('/api/nutrition/favorites')
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(favB.status, 200);
    assert.equal(favB.body.favorites.length, 0);
  });

  await t.test('Multilingual Voice/Text Assistant answers in Hindi, Telugu, Spanish, and English with user isolation', async () => {
    const hiRes = await request(app)
      .post('/api/nutrition/ask')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        question: 'मेरी शुगर रीडिंग 136 है, मुझे क्या खाना चाहिए?',
        readingContext: { glucose_value: 136, time_slot_label: 'After Breakfast' },
      });
    assert.equal(hiRes.status, 200);
    assert.equal(hiRes.body.language, 'hi');
    assert.equal(hiRes.body.bcp47, 'hi-IN');
    assert.match(hiRes.body.answer, /136/);
    assert.ok(hiRes.body.recommendedFoods.length >= 1);

    const teRes = await request(app)
      .post('/api/nutrition/ask')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ question: 'నేను రాత్రి భోజనానికి ఏమి తినాలి?' });
    assert.equal(teRes.status, 200);
    assert.equal(teRes.body.language, 'te');
    assert.equal(teRes.body.bcp47, 'te-IN');

    const esRes = await request(app)
      .post('/api/nutrition/ask')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ question: '¿Qué comida equilibrada puedo cenar hoy?' });
    assert.equal(esRes.status, 200);
    assert.equal(esRes.body.language, 'es');

    // User A sees 6 messages (3 user + 3 assistant), User B sees 0
    const histA = await request(app)
      .get('/api/nutrition/ask/history')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(histA.status, 200);
    assert.equal(histA.body.messages.length, 6);

    const histB = await request(app)
      .get('/api/nutrition/ask/history')
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(histB.status, 200);
    assert.equal(histB.body.messages.length, 0);
  });
});
