import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  CalendarDays,
  RefreshCw,
  CheckCircle2,
  Circle,
  ArrowLeftRight,
  BookOpen,
  Save,
  Sparkles,
  Loader2,
  X,
  Search,
} from 'lucide-react';
import api, { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useNavTransition } from '../context/NavTransitionContext';
import RecipeModal from '../components/RecipeModal';
import ReadingModal from '../components/ReadingModal';
import './MealPlannerPage.css';

const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Breakfast', badgeBg: '#E5F2FF', badgeInk: '#3558D4' },
  { key: 'lunch', label: 'Lunch', badgeBg: '#DDF8EC', badgeInk: '#127B57' },
  { key: 'snack', label: 'Evening Snack', badgeBg: '#E9E8FF', badgeInk: '#5A4ED8' },
  { key: 'dinner', label: 'Dinner', badgeBg: '#E5F2FF', badgeInk: '#202B45' },
];

export default function MealPlannerPage() {
  const { showToast } = useToast();
  const { registerAddHandler } = useNavTransition();

  useEffect(() => registerAddHandler(() => setReadingModalOpen(true)), [registerAddHandler]);

  const [plan, setPlan] = useState(null);
  const [overview, setOverview] = useState(null);
  const [foodsCatalog, setFoodsCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);

  // Replace Food Modal
  const [replaceTarget, setReplaceTarget] = useState(null); // { dayIndex, mealSlot }
  const [replaceSearch, setReplaceSearch] = useState('');

  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [readingModalOpen, setReadingModalOpen] = useState(false);

  const loadPlannerData = useCallback(async () => {
    setLoading(true);
    try {
      const [planRes, foodsRes] = await Promise.all([
        api.get('/nutrition/meal-plan'),
        api.get('/nutrition/food-library'),
      ]);
      setPlan(planRes.data.plan);
      setOverview(planRes.data.overview);
      setFoodsCatalog(foodsRes.data.foods || []);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load weekly meal planner.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPlannerData();
  }, [loadPlannerData]);

  const handleGenerateNewWeek = async () => {
    setGenerating(true);
    try {
      const { data } = await api.post('/nutrition/meal-plan/generate', {});
      setPlan(data.plan);
      setOverview(data.overview);
      showToast('Fresh 7-day meal plan generated from your preferences & glucose history!', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Could not generate new meal plan.'), 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleSlotAction = async ({ action, dayIndex, mealSlot, foodId }) => {
    try {
      const { data } = await api.put('/nutrition/meal-plan', {
        action,
        dayIndex,
        mealSlot,
        foodId,
      });
      setPlan(data.plan);
      setOverview(data.overview);
      if (action === 'regenerate') showToast('Meal regenerated!', 'success');
      if (action === 'replace') {
        showToast('Meal replaced!', 'success');
        setReplaceTarget(null);
      }
    } catch (err) {
      showToast(extractApiError(err, 'Could not update meal slot.'), 'error');
    }
  };

  const handleSaveFullPlan = async () => {
    if (!plan) return;
    setSavingPlan(true);
    try {
      const { data } = await api.put('/nutrition/meal-plan', {
        plan_data: plan.plan_data,
        week_label: plan.week_label,
      });
      setPlan(data.plan);
      setOverview(data.overview);
      showToast('Weekly meal plan saved to your profile!', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Could not save meal plan.'), 'error');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleOpenNutritionDetails = (slotMeal) => {
    const fullFood = foodsCatalog.find((f) => f.id === slotMeal.food_id);
    if (fullFood) {
      setSelectedRecipe(fullFood);
    } else {
      setSelectedRecipe({
        id: slotMeal.food_id,
        name: slotMeal.food_name,
        category: slotMeal.category,
        image_url: slotMeal.image_url,
        calories: slotMeal.calories,
        carbohydrates: slotMeal.carbohydrates,
        protein: slotMeal.protein,
        fat: slotMeal.fat,
        fiber: slotMeal.fiber,
        serving_size: slotMeal.serving_size,
        cuisine_type: 'Indian Balanced',
        description: `Planned ${slotMeal.category} portion.`,
        recipe_steps: [],
      });
    }
  };

  const days = plan?.plan_data?.days || [];
  const activeDay = days[selectedDayIdx];

  const replaceCandidates = React.useMemo(() => {
    if (!replaceTarget) return [];
    const targetCat = replaceTarget.mealSlot === 'snack' ? 'snacks' : replaceTarget.mealSlot;
    const q = replaceSearch.trim().toLowerCase();
    return foodsCatalog
      .filter((f) => (q ? true : f.category === targetCat))
      .filter((f) =>
        q
          ? f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)
          : true
      );
  }, [replaceTarget, replaceSearch, foodsCatalog]);

  return (
    <>
      <div className="page-stack">
        <div className="page-header-row">
          <div>
            <h2 className="page-heading">AI Weekly Meal Planner</h2>
            <p className="page-subheading">
              {plan?.plan_data?.generatedNote ||
                'Personalized Monday–Sunday Indian meal plan tailored to your preferences and glucose patterns.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleSaveFullPlan}
              disabled={savingPlan || loading}
            >
              {savingPlan ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Save Meal Plan
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleGenerateNewWeek}
              disabled={generating || loading}
            >
              <Sparkles size={15} />
              {generating ? 'Generating...' : 'Generate New Weekly Plan'}
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="skeleton" style={{ height: 74, borderRadius: 18 }} />
            <div className="planner-meals-grid">
              {[1, 2, 3, 4].map((k) => (
                <div key={k} className="skeleton" style={{ height: 320, borderRadius: 22 }} />
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* 7-Day Selector Tabs */}
            <div className="planner-days-bar" role="tablist" aria-label="Days of the week">
              {days.map((d, idx) => {
                const doneCount = Object.values(d.meals || {}).filter(
                  (m) => m?.completed
                ).length;
                const isActive = idx === selectedDayIdx;
                return (
                  <button
                    key={d.day}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`planner-day-tab ${isActive ? 'is-active' : ''}`}
                    onClick={() => setSelectedDayIdx(idx)}
                  >
                    <span className="planner-day-short">{d.day.slice(0, 3)}</span>
                    <span className="planner-day-meta num-tabular">{doneCount}/4 done</span>
                  </button>
                );
              })}
            </div>

            {/* 4 Meal Cards for Selected Day */}
            {activeDay && (
              <section>
                <div className="section-head">
                  <div>
                    <h3 className="section-title">{activeDay.day}&apos;s Meals</h3>
                    <p className="section-sub">
                      Mark meals completed, swap dishes, or regenerate a slot anytime
                    </p>
                  </div>
                </div>

                <div className="planner-meals-grid">
                  {MEAL_SLOTS.map((slotMeta, idx) => {
                    const meal = activeDay.meals?.[slotMeta.key];
                    if (!meal) return null;

                    return (
                      <motion.article
                        key={`${activeDay.day}-${slotMeta.key}`}
                        className={`planner-meal-card magic-glass ${
                          meal.completed ? 'is-completed' : ''
                        }`}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.28, delay: idx * 0.05 }}
                        whileHover={{ y: -4 }}
                      >
                        <div>
                          <div className="planner-meal-media">
                            <img src={meal.image_url} alt={meal.food_name} loading="lazy" />
                            <div className="food-card-badges">
                              <span
                                className="food-glass-tag"
                                style={{ color: slotMeta.badgeInk }}
                              >
                                {slotMeta.label}
                              </span>
                              <button
                                type="button"
                                className="food-fav-btn"
                                onClick={() =>
                                  handleSlotAction({
                                    action: 'toggle_complete',
                                    dayIndex: selectedDayIdx,
                                    mealSlot: slotMeta.key,
                                  })
                                }
                                title={
                                  meal.completed
                                    ? 'Marked completed'
                                    : 'Mark meal as completed'
                                }
                                aria-label={`Mark ${slotMeta.label} as completed`}
                                style={{
                                  color: meal.completed ? '#127B57' : '#8290A8',
                                  background: meal.completed ? '#DDF8EC' : 'rgba(255,255,255,0.9)',
                                }}
                              >
                                {meal.completed ? (
                                  <CheckCircle2 size={18} />
                                ) : (
                                  <Circle size={18} />
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="planner-meal-body">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                              <h4 style={{ fontSize: 15.5, fontWeight: 800, lineHeight: 1.3 }}>
                                {meal.food_name}
                              </h4>
                            </div>

                            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                              {meal.serving_size}
                            </div>

                            <div className="food-macros-grid" style={{ paddingTop: 6 }}>
                              <div className="food-macro-pill">
                                <span className="food-macro-val">{meal.calories}</span>
                                <span className="food-macro-lbl">kcal</span>
                              </div>
                              <div className="food-macro-pill">
                                <span className="food-macro-val">{meal.carbohydrates}g</span>
                                <span className="food-macro-lbl">Carbs</span>
                              </div>
                              <div className="food-macro-pill">
                                <span className="food-macro-val">{meal.protein}g</span>
                                <span className="food-macro-lbl">Prot</span>
                              </div>
                              <div className="food-macro-pill">
                                <span className="food-macro-val">{meal.fiber}g</span>
                                <span className="food-macro-lbl">Fiber</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="planner-meal-actions">
                          <button
                            type="button"
                            className="btn-icon"
                            title="Regenerate meal"
                            aria-label={`Regenerate ${slotMeta.label}`}
                            onClick={() =>
                              handleSlotAction({
                                action: 'regenerate',
                                dayIndex: selectedDayIdx,
                                mealSlot: slotMeta.key,
                              })
                            }
                          >
                            <RefreshCw size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '7px 11px', fontSize: 12 }}
                            onClick={() => {
                              setReplaceSearch('');
                              setReplaceTarget({
                                dayIndex: selectedDayIdx,
                                mealSlot: slotMeta.key,
                                label: slotMeta.label,
                              });
                            }}
                          >
                            <ArrowLeftRight size={13} />
                            Replace
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '7px 11px', fontSize: 12 }}
                            onClick={() => handleOpenNutritionDetails(meal)}
                          >
                            <BookOpen size={13} />
                            Details
                          </button>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Weekly Nutrition Overview */}
            {overview && (
              <section className="analytics-grid">
                <div className="sweety-card chart-card">
                  <div className="chart-header">
                    <div>
                      <h3 className="section-title">Weekly Nutrition Overview</h3>
                      <p className="section-sub">
                        Estimated daily planned calories (kcal) from Monday to Sunday
                      </p>
                    </div>
                    <span className="pill pill-mint num-tabular">
                      {overview.completedMeals}/{overview.totalMeals} completed ({overview.completionPct}%)
                    </span>
                  </div>

                  <div style={{ width: '100%', height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={overview.dailySummary}
                        margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="4 4"
                          vertical={false}
                          stroke="rgba(32, 43, 69, 0.08)"
                        />
                        <XAxis
                          dataKey="day"
                          tick={{ fill: '#8290A8', fontSize: 12, fontWeight: 600 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fill: '#8290A8', fontSize: 12 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip />
                        <Bar
                          dataKey="calories"
                          name="Calories (kcal)"
                          fill="#5278F5"
                          radius={[10, 10, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <aside className="sweety-card insights-card">
                  <div>
                    <span className="pill pill-blue" style={{ marginBottom: 12 }}>
                      <CalendarDays size={13} />
                      Daily Average Targets
                    </span>
                    <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>
                      Balanced 7-Day Rhythm
                    </h3>
                    <p style={{ fontSize: 13.5, color: 'var(--text-body)', lineHeight: 1.55 }}>
                      Values represent standard-serving averages across your 4 planned daily slots. Adjust portions to match your personal appetite and care plan.
                    </p>
                  </div>

                  <div className="insight-stats-list">
                    <div className="insight-stat-row">
                      <span>Average Daily Calories</span>
                      <strong className="num-tabular">{overview.avgDailyCalories} kcal</strong>
                    </div>
                    <div className="insight-stat-row">
                      <span>Average Daily Carbs</span>
                      <strong className="num-tabular">{overview.avgDailyCarbs} g</strong>
                    </div>
                    <div className="insight-stat-row">
                      <span>Average Daily Protein</span>
                      <strong className="num-tabular">{overview.avgDailyProtein} g</strong>
                    </div>
                    <div className="insight-stat-row">
                      <span>Average Daily Fiber</span>
                      <strong className="num-tabular" style={{ color: '#127B57' }}>
                        {overview.avgDailyFiber} g
                      </strong>
                    </div>
                  </div>
                </aside>
              </section>
            )}
          </>
        )}
      </div>

      {/* Replace Food Modal */}
      {replaceTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReplaceTarget(null);
          }}
        >
          <div className="modal-panel" style={{ maxWidth: 540 }}>
            <div className="reading-modal-banner aurora-mesh">
              <div>
                <h3 className="reading-modal-title">
                  Replace {replaceTarget.label}
                </h3>
                <p className="reading-modal-sub">
                  Pick a food from the Indian library to swap into this slot.
                </p>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setReplaceTarget(null)}
                aria-label="Close replace dialog"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="search-input-wrap">
                <Search size={16} className="search-input-icon" />
                <input
                  type="text"
                  className="field-input"
                  placeholder="Search all 22 Indian dishes..."
                  value={replaceSearch}
                  onChange={(e) => setReplaceSearch(e.target.value)}
                />
              </div>

              <div className="replace-list">
                {replaceCandidates.map((food) => (
                  <button
                    key={food.id}
                    type="button"
                    className="replace-option"
                    onClick={() =>
                      handleSlotAction({
                        action: 'replace',
                        dayIndex: replaceTarget.dayIndex,
                        mealSlot: replaceTarget.mealSlot,
                        foodId: food.id,
                      })
                    }
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <img
                        src={food.image_url}
                        alt={food.name}
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 12,
                          objectFit: 'cover',
                        }}
                      />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-main)' }}>
                          {food.name}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {food.calories} kcal · {food.protein}g protein · {food.fiber}g fiber
                        </div>
                      </div>
                    </div>
                    <span className="pill pill-blue">Select</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <RecipeModal
        food={selectedRecipe}
        onClose={() => setSelectedRecipe(null)}
      />

      <ReadingModal
        isOpen={readingModalOpen}
        onClose={() => setReadingModalOpen(false)}
        onSaved={() => window.dispatchEvent(new CustomEvent('sweety:reading-saved'))}
      />
    </>
  );
}
