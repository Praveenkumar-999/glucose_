import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  CheckCircle2,
  Plus,
  Pencil,
  Trash2,
  Clock,
  Sun,
  Coffee,
  Utensils,
  Moon,
  Sparkles,
  Calendar,
  ArrowRight,
  CalendarDays,
  Heart,
  Droplets,
  AlertTriangle,
  Mic,
} from 'lucide-react';
import api, { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useNavTransition } from '../context/NavTransitionContext';
import ReadingModal from '../components/ReadingModal';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import GlucoseTrendChart from '../components/GlucoseTrendChart';
import FoodCard from '../components/FoodCard';
import RecipeModal from '../components/RecipeModal';
import {
  HeroDropIllustration,
  EmptyStateIllustration,
  HealthyRibbonBackdrop,
} from '../components/SweetyBrand';
import {
  TIME_SLOTS,
  SLOT_MAP,
  getLocalTodayString,
  getLocalCurrentMonthString,
  formatLongDate,
  formatReadableDate,
  formatTimeRecorded,
} from '../utils/date';
import './DashboardPage.css';

const SLOT_ICONS = {
  morning_fasting: Sun,
  after_breakfast: Coffee,
  after_lunch: Utensils,
  after_dinner: Moon,
};

export default function DashboardPage() {
  const { showToast } = useToast();
  const { registerAddHandler, setTodayCompleted } = useNavTransition();
  const todayStr = getLocalTodayString();
  const currentMonth = getLocalCurrentMonthString();

  const [todayData, setTodayData] = useState(null);
  const [loadingToday, setLoadingToday] = useState(true);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [slotFilter, setSlotFilter] = useState('all');
  const [monthReadings, setMonthReadings] = useState([]);
  const [loadingChart, setLoadingChart] = useState(true);

  const [nutritionSummary, setNutritionSummary] = useState(null);
  const [loadingNutrition, setLoadingNutrition] = useState(true);
  const [selectedRecipe, setSelectedRecipe] = useState(null);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editingReading, setEditingReading] = useState(null);
  const [prefillSlot, setPrefillSlot] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchToday = useCallback(async () => {
    setLoadingToday(true);
    try {
      const { data } = await api.get('/readings/today', {
        params: { date: todayStr },
      });
      setTodayData(data);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load today’s readings.'), 'error');
    } finally {
      setLoadingToday(false);
    }
  }, [todayStr, showToast]);

  const fetchMonthTrend = useCallback(async () => {
    setLoadingChart(true);
    try {
      const params = {
        month: selectedMonth,
        sort: 'asc',
        all: 'true',
      };
      if (slotFilter !== 'all') {
        params.timeSlot = slotFilter;
      }
      const { data } = await api.get('/readings', { params });
      setMonthReadings(data.readings || []);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load monthly trend.'), 'error');
    } finally {
      setLoadingChart(false);
    }
  }, [selectedMonth, slotFilter, showToast]);

  const fetchNutritionCompanion = useCallback(async () => {
    setLoadingNutrition(true);
    try {
      const { data } = await api.get('/nutrition/dashboard-summary');
      setNutritionSummary(data);
    } catch {
      // Non-blocking fallback if nutrition endpoint fails transiently
    } finally {
      setLoadingNutrition(false);
    }
  }, []);

  useEffect(() => {
    fetchToday();
  }, [fetchToday]);

  useEffect(() => {
    fetchMonthTrend();
  }, [fetchMonthTrend]);

  useEffect(() => {
    fetchNutritionCompanion();
  }, [fetchNutritionCompanion]);

  const handleOpenAdd = (slotKey = null) => {
    setEditingReading(null);
    setPrefillSlot(slotKey);
    setModalOpen(true);
  };

  const handleOpenEdit = (reading) => {
    setEditingReading(reading);
    setPrefillSlot(null);
    setModalOpen(true);
  };

  const handleSaved = () => {
    fetchToday();
    fetchMonthTrend();
    fetchNutritionCompanion();
    window.dispatchEvent(new CustomEvent('sweety:reading-saved'));
  };

  useEffect(() => {
    if (typeof todayData?.summary?.completedSlots === 'number') {
      setTodayCompleted(todayData.summary.completedSlots);
    }
  }, [todayData, setTodayCompleted]);

  useEffect(() => {
    return registerAddHandler(() => {
      setEditingReading(null);
      setPrefillSlot(null);
      setModalOpen(true);
    });
  }, [registerAddHandler]);

  const handleConfirmDelete = async (reading) => {
    setDeleting(true);
    try {
      await api.delete(`/readings/${reading.id}`);
      showToast('Reading deleted.', 'success');
      setDeleteTarget(null);
      fetchToday();
      fetchMonthTrend();
      fetchNutritionCompanion();
      window.dispatchEvent(new CustomEvent('sweety:reading-saved'));
    } catch (err) {
      showToast(extractApiError(err, 'Could not delete reading.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleFavorite = async (food) => {
    try {
      const { data } = await api.post('/nutrition/favorites', { foodId: food.id });
      showToast(data.message, 'success');
      fetchNutritionCompanion();
      if (selectedRecipe && selectedRecipe.id === food.id) {
        setSelectedRecipe((prev) => ({ ...prev, isFavorite: data.isFavorite }));
      }
    } catch (err) {
      showToast(extractApiError(err, 'Could not update favorites.'), 'error');
    }
  };

  const chartData = React.useMemo(() => {
    if (monthReadings.length === 0) return [];
    const byDate = new Map();
    for (const r of monthReadings) {
      if (!byDate.has(r.date)) byDate.set(r.date, []);
      byDate.get(r.date).push(r);
    }
    return Array.from(byDate.entries()).map(([date, list]) => {
      const vals = list.map((x) => x.glucose_value);
      const avg = Number(
        (vals.reduce((sum, v) => sum + v, 0) / vals.length).toFixed(1)
      );
      return {
        date,
        average: avg,
        highest: Math.max(...vals),
        lowest: Math.min(...vals),
        count: list.length,
        slotLabel:
          list.length === 1
            ? list[0].time_slot_label
            : `${list.length} readings avg`,
      };
    });
  }, [monthReadings]);

  const summary = todayData?.summary || {
    highest: null,
    lowest: null,
    average: null,
    completedSlots: 0,
    totalSlots: 4,
    highestSlot: null,
    lowestSlot: null,
  };

  const slots =
    todayData?.slots ||
    TIME_SLOTS.map((s) => ({ time_slot: s.key, label: s.label, reading: null }));
  const insight = todayData?.insight || {
    headline: 'Ready to track today.',
    message: 'Log your readings anytime to see daily summaries and trends.',
  };

  const progressPct = Math.round((summary.completedSlots / 4) * 100);
  const latestReading = nutritionSummary?.latestReading;
  const safetyNotice = nutritionSummary?.safetyNotice;
  const weeklyOverview = nutritionSummary?.weeklyOverview;

  const handlePointerGlow = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  return (
    <>
      <div className="dashboard-stack">
        {/* HealthyTogether-Inspired Dark Hero Card */}
        <motion.section
          className="hero-card ht-dark-surface magic-glass"
          onMouseMove={handlePointerGlow}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36 }}
        >
          <HealthyRibbonBackdrop idPrefix="dashHero" />

          <div className="hero-copy">
            <div className="hero-meta-row">
              <span className="hero-date-chip glass-dark">
                <Calendar size={14} color="#5278F5" />
                {formatLongDate(todayStr)}
              </span>
              <span
                className="pill"
                style={{
                  background: 'rgba(221, 248, 236, 0.92)',
                  color: '#127B57',
                  border: '1px solid rgba(255, 255, 255, 0.9)',
                }}
              >
                A little care. A healthier you.
              </span>
            </div>

            <h2 className="hero-title">
              Your health journey,{' '}
              <span className="ht-gradient-text">one reading at a time.</span>
            </h2>
            <p className="hero-subtitle">Small steps make a big difference.</p>

            <div className="hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleOpenAdd(null)}
              >
                <Plus size={17} />
                Add Reading
              </button>
              <button
                type="button"
                className="btn glass-dark"
                style={{ color: '#202B45' }}
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent('sweety:open-assistant', {
                      detail: { reading: latestReading },
                    })
                  )
                }
              >
                <Mic size={15} color="#127B57" />
                Ask Sweety (Any Language)
              </button>
              <Link
                to="/ai-nutrition"
                className="btn glass-dark"
                style={{ color: '#202B45' }}
              >
                <Sparkles size={15} color="#5278F5" />
                AI Nutrition
              </Link>
            </div>
          </div>

          <HeroDropIllustration />
        </motion.section>

        {/* Today's Glucose Summary */}
        <section aria-labelledby="summary-heading">
          <div className="section-head">
            <div>
              <h2 id="summary-heading" className="section-title">
                Today&apos;s Glucose Summary
              </h2>
              <p className="section-sub">
                Overview of your recorded readings for today
              </p>
            </div>
          </div>

          {loadingToday ? (
            <div className="summary-grid">
              {[1, 2, 3, 4].map((k) => (
                <div key={k} className="skeleton" style={{ height: 144, borderRadius: 22 }} />
              ))}
            </div>
          ) : (
            <div className="summary-grid">
              <motion.div
                className="summary-card summary-card-blue magic-glass"
                onMouseMove={handlePointerGlow}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.04 }}
              >
                <div className="summary-top">
                  <span className="summary-label">Highest Reading</span>
                  <span
                    className="summary-icon-badge"
                    style={{ background: '#E5F2FF', color: '#3558D4' }}
                  >
                    <TrendingUp size={19} />
                  </span>
                </div>
                <div className="summary-value-row">
                  <span className="summary-value num-tabular">
                    {summary.highest !== null ? summary.highest : '—'}
                  </span>
                  {summary.highest !== null && (
                    <span className="summary-unit">mg/dL</span>
                  )}
                </div>
                <span className="summary-foot">
                  {summary.highestSlot
                    ? `Peak at ${summary.highestSlot}`
                    : 'No readings recorded yet'}
                </span>
              </motion.div>

              <motion.div
                className="summary-card summary-card-mint magic-glass"
                onMouseMove={handlePointerGlow}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.09 }}
              >
                <div className="summary-top">
                  <span className="summary-label">Lowest Reading</span>
                  <span
                    className="summary-icon-badge"
                    style={{ background: '#DDF8EC', color: '#127B57' }}
                  >
                    <TrendingDown size={19} />
                  </span>
                </div>
                <div className="summary-value-row">
                  <span className="summary-value num-tabular">
                    {summary.lowest !== null ? summary.lowest : '—'}
                  </span>
                  {summary.lowest !== null && (
                    <span className="summary-unit">mg/dL</span>
                  )}
                </div>
                <span className="summary-foot">
                  {summary.lowestSlot
                    ? `Lowest at ${summary.lowestSlot}`
                    : 'No readings recorded yet'}
                </span>
              </motion.div>

              <motion.div
                className="summary-card summary-card-lavender magic-glass"
                onMouseMove={handlePointerGlow}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.14 }}
              >
                <div className="summary-top">
                  <span className="summary-label">Average Reading</span>
                  <span
                    className="summary-icon-badge"
                    style={{ background: '#E9E8FF', color: '#5A4ED8' }}
                  >
                    <Activity size={19} />
                  </span>
                </div>
                <div className="summary-value-row">
                  <span className="summary-value num-tabular">
                    {summary.average !== null
                      ? Number(summary.average).toFixed(1)
                      : '—'}
                  </span>
                  {summary.average !== null && (
                    <span className="summary-unit">mg/dL</span>
                  )}
                </div>
                <span className="summary-foot">
                  {summary.completedSlots > 0
                    ? `Across ${summary.completedSlots} logged slot${
                        summary.completedSlots === 1 ? '' : 's'
                      }`
                    : 'Calculated once you log'}
                </span>
              </motion.div>

              <motion.div
                className="summary-card summary-card-indigo magic-glass"
                onMouseMove={handlePointerGlow}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.19 }}
              >
                <div className="summary-top">
                  <span className="summary-label">Total Readings</span>
                  <span
                    className="summary-icon-badge"
                    style={{ background: '#E5F2FF', color: '#5278F5' }}
                  >
                    <CheckCircle2 size={19} />
                  </span>
                </div>
                <div>
                  <div className="summary-value-row">
                    <span className="summary-value num-tabular">
                      {summary.completedSlots}/4
                    </span>
                    <span className="summary-unit">completed</span>
                  </div>
                  <div className="progress-track" aria-label="Daily readings progress">
                    <div
                      className="progress-fill"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
                <span className="summary-foot">
                  {summary.completedSlots === 4
                    ? 'All daily slots completed'
                    : `${4 - summary.completedSlots} slot${
                        4 - summary.completedSlots === 1 ? '' : 's'
                      } remaining today`}
                </span>
              </motion.div>
            </div>
          )}
        </section>

        {/* Today's Reading Timeline */}
        <section aria-labelledby="timeline-heading">
          <div className="section-head">
            <div>
              <h2 id="timeline-heading" className="section-title">
                Today&apos;s Reading Timeline
              </h2>
              <p className="section-sub">
                Four daily moments connected from morning through evening
              </p>
            </div>
          </div>

          {loadingToday ? (
            <div className="timeline-grid">
              {[1, 2, 3, 4].map((k) => (
                <div key={k} className="skeleton" style={{ height: 190, borderRadius: 22 }} />
              ))}
            </div>
          ) : (
            <div className="timeline-wrapper">
              <div className="timeline-connector" aria-hidden="true" />
              <div className="timeline-grid">
                {slots.map((slotItem) => {
                  const meta = SLOT_MAP[slotItem.time_slot] || {};
                  const Icon = SLOT_ICONS[slotItem.time_slot] || Sun;
                  const reading = slotItem.reading;

                  return (
                    <div key={slotItem.time_slot} className="timeline-slot-col">
                      <div
                        className={`timeline-node ${reading ? 'is-filled' : ''}`}
                        style={{
                          background: reading ? meta.pillBg : '#FFFFFF',
                          color: reading ? meta.pillColor : '#8290A8',
                        }}
                      >
                        <Icon size={20} />
                      </div>

                      {reading ? (
                        <motion.article
                          className="timeline-card timeline-card-filled magic-glass"
                          onMouseMove={handlePointerGlow}
                          initial={{ opacity: 0, y: 12 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.2 }}
                          transition={{ duration: 0.28 }}
                        >
                          <div>
                            <div className="slot-card-top">
                              <span className="slot-card-name">{slotItem.label}</span>
                              <span
                                className="pill"
                                style={{
                                  background: meta.pillBg,
                                  color: meta.pillColor,
                                  padding: '4px 10px',
                                  fontSize: 11.5,
                                }}
                              >
                                Recorded
                              </span>
                            </div>

                            <div className="slot-card-reading" style={{ marginTop: 14 }}>
                              <span className="slot-card-num num-tabular">
                                {reading.glucose_value}
                              </span>
                              <span className="summary-unit">mg/dL</span>
                            </div>
                          </div>

                          <div className="slot-card-bottom">
                            <span className="slot-time-meta">
                              <Clock size={13} />
                              {formatTimeRecorded(reading.recorded_at)}
                            </span>
                            <div className="slot-actions">
                              <button
                                type="button"
                                className="btn-icon"
                                onClick={() => handleOpenEdit(reading)}
                                aria-label={`Edit ${slotItem.label} reading`}
                                title="Edit reading"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon btn-icon-danger"
                                onClick={() => setDeleteTarget(reading)}
                                aria-label={`Delete ${slotItem.label} reading`}
                                title="Delete reading"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        </motion.article>
                      ) : (
                        <button
                          type="button"
                          className="timeline-card timeline-card-empty"
                          onClick={() => handleOpenAdd(slotItem.time_slot)}
                        >
                          <span className="timeline-plus-circle">
                            <Plus size={20} />
                          </span>
                          <div>
                            <div className="slot-card-name">{slotItem.label}</div>
                            <div
                              style={{
                                fontSize: 12.5,
                                color: 'var(--primary)',
                                fontWeight: 600,
                                marginTop: 4,
                              }}
                            >
                              + Add reading
                            </div>
                          </div>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Sweety 2.0: HealthyTogether Pale Lilac Band + Electric Cobalt AI Spotlight */}
        <motion.section
          className="nutrition-companion-section ht-lilac-band"
          aria-labelledby="nutrition-companion-heading"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
        >
          <div className="section-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 id="nutrition-companion-heading" className="section-title">
                Your Daily Nutrition Companion
              </h2>
              <p className="section-sub">
                Personalized Indian food ideas guided by your recent readings &amp; preferences
              </p>
            </div>
            <Link to="/ai-nutrition" className="btn btn-secondary btn-sm">
              Open AI Nutrition
              <ArrowRight size={14} />
            </Link>
          </div>

          {safetyNotice && (
            <div
              className="sweety-card"
              role="alert"
              style={{
                padding: '16px 20px',
                background: safetyNotice.level === 'urgent' ? '#fff4f5' : '#fffbeb',
                borderColor:
                  safetyNotice.level === 'urgent'
                    ? 'rgba(224,79,95,0.35)'
                    : 'rgba(217,119,6,0.3)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <AlertTriangle
                size={20}
                color={safetyNotice.level === 'urgent' ? '#e04f5f' : '#d97706'}
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <div>
                <div style={{ fontWeight: 800, fontSize: 14.5, color: 'var(--text-main)' }}>
                  {safetyNotice.title}
                </div>
                <p style={{ fontSize: 13.5, color: 'var(--text-body)', marginTop: 3 }}>
                  {safetyNotice.message}
                </p>
              </div>
            </div>
          )}

          {/* Primary Blue AI Insight Banner (#5278F5) */}
          <div className="ai-banner-card ht-blue-band magic-glass" onMouseMove={handlePointerGlow}>
            <div className="ai-banner-left">
              <span
                className="pill"
                style={{
                  alignSelf: 'flex-start',
                  background: '#DDF8EC',
                  color: '#202B45',
                }}
              >
                <Sparkles size={13} color="#5278F5" />
                AI Nutrition Insight
              </span>
              <h3 className="ai-banner-title">Your next meal, thoughtfully planned.</h3>
              <p className="ai-banner-desc">
                {nutritionSummary?.glucoseContext?.contextMessage ||
                  'Sweety analyzes your multi-day readings, dietary preferences, and meal timings to suggest balanced Indian meals.'}
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
                <Link
                  to="/ai-nutrition"
                  className="btn btn-sm"
                  style={{ background: '#FFFFFF', color: '#202B45', fontWeight: 700 }}
                >
                  <Sparkles size={15} color="#5278F5" />
                  Explore AI Nutrition
                </Link>
                <Link
                  to="/meal-planner"
                  className="btn btn-sm"
                  style={{
                    background: 'rgba(255,255,255,0.16)',
                    color: '#FFFFFF',
                    border: '1px solid rgba(255,255,255,0.28)',
                  }}
                >
                  <CalendarDays size={15} />
                  Weekly Meal Planner
                </Link>
              </div>
            </div>

            <div className="ai-banner-right">
              <div className="ai-latest-pill">
                <span
                  className="summary-icon-badge"
                  style={{ background: '#E5F2FF', color: '#5278F5' }}
                >
                  <Droplets size={18} />
                </span>
                <div>
                  <div style={{ fontSize: 11.5, color: '#8290A8', fontWeight: 600 }}>
                    Latest Glucose Reading
                  </div>
                  <div className="num-tabular" style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 800, color: '#202B45' }}>
                    {latestReading ? `${latestReading.glucose_value} mg/dL` : 'No logs yet'}
                  </div>
                  {latestReading && (
                    <div style={{ fontSize: 11.5, color: '#8290A8' }}>
                      {formatReadableDate(latestReading.date)} · {formatTimeRecorded(latestReading.recorded_at)}
                    </div>
                  )}
                </div>
              </div>
              {nutritionSummary?.nextMealCategory && (
                <span
                  className="pill"
                  style={{
                    textTransform: 'capitalize',
                    background: '#FFFFFF',
                    color: '#202B45',
                  }}
                >
                  Next meal focus: {nutritionSummary.nextMealCategory}
                </span>
              )}
            </div>
          </div>

          {/* Recommended Food Cards */}
          {loadingNutrition ? (
            <div className="companion-food-grid">
              {[1, 2, 3].map((k) => (
                <div key={k} className="skeleton" style={{ height: 360, borderRadius: 24 }} />
              ))}
            </div>
          ) : (
            nutritionSummary?.recommendedFoods?.length > 0 && (
              <div className="companion-food-grid">
                {nutritionSummary.recommendedFoods.map((food) => (
                  <FoodCard
                    key={food.id}
                    food={food}
                    onToggleFavorite={handleToggleFavorite}
                    onViewRecipe={setSelectedRecipe}
                  />
                ))}
              </div>
            )
          )}

          {/* Weekly Nutrition Summary & Saved Meals */}
          <div className="companion-summary-grid">
            <div className="sweety-card companion-mini-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <span className="pill pill-blue" style={{ marginBottom: 8 }}>
                    <CalendarDays size={13} />
                    Weekly Meal Plan Progress
                  </span>
                  <h3 style={{ fontSize: 17, fontWeight: 800 }}>
                    {weeklyOverview
                      ? `${weeklyOverview.completedMeals} of ${weeklyOverview.totalMeals} meals completed`
                      : '7-Day Plan Ready'}
                  </h3>
                </div>
                <Link to="/meal-planner" className="btn btn-secondary btn-sm">
                  Open Planner
                </Link>
              </div>

              {weeklyOverview && (
                <>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{ width: `${weeklyOverview.completionPct}%` }}
                    />
                  </div>
                  <div className="food-macros-grid" style={{ paddingTop: 0 }}>
                    <div className="food-macro-pill">
                      <span className="food-macro-val">{weeklyOverview.avgDailyCalories}</span>
                      <span className="food-macro-lbl">Avg kcal/day</span>
                    </div>
                    <div className="food-macro-pill">
                      <span className="food-macro-val">{weeklyOverview.avgDailyCarbs}g</span>
                      <span className="food-macro-lbl">Avg Carbs</span>
                    </div>
                    <div className="food-macro-pill">
                      <span className="food-macro-val">{weeklyOverview.avgDailyProtein}g</span>
                      <span className="food-macro-lbl">Avg Protein</span>
                    </div>
                    <div className="food-macro-pill">
                      <span className="food-macro-val">{weeklyOverview.avgDailyFiber}g</span>
                      <span className="food-macro-lbl">Avg Fiber</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="sweety-card companion-mini-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <span className="pill pill-lavender" style={{ marginBottom: 8 }}>
                    <Heart size={13} />
                    Saved Favorite Meals ({nutritionSummary?.savedCount || 0})
                  </span>
                  <h3 style={{ fontSize: 17, fontWeight: 800 }}>
                    Quick access to foods you love
                  </h3>
                </div>
                <Link to="/food-library" className="btn btn-secondary btn-sm">
                  Food Library
                </Link>
              </div>

              {nutritionSummary?.savedMeals?.length > 0 ? (
                <div className="saved-meals-strip">
                  {nutritionSummary.savedMeals.map((fav) => (
                    <button
                      key={fav.id}
                      type="button"
                      className="saved-meal-chip"
                      onClick={() => setSelectedRecipe(fav)}
                    >
                      <img
                        src={fav.image_url}
                        alt={fav.name}
                        className="saved-meal-thumb"
                      />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: 'var(--text-main)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {fav.name}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                          {fav.calories} kcal · {fav.fiber}g fiber
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  Tap the heart icon on any food card in AI Nutrition or Food Library to save your favorites here.
                </p>
              )}
            </div>
          </div>
        </motion.section>

        {/* Glucose Trend Chart & Health Insights */}
        <section className="analytics-grid">
          <div className="sweety-card chart-card">
            <div className="chart-header">
              <div>
                <h2 className="section-title">Glucose Trend Chart</h2>
                <p className="section-sub">
                  Daily glucose readings (mg/dL) for the selected month
                </p>
              </div>
              <div className="chart-controls">
                <input
                  type="month"
                  aria-label="Filter trend chart by month"
                  className="field-input"
                  style={{ width: 'auto', padding: '7px 12px', fontSize: 13 }}
                  max={currentMonth}
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                />
              </div>
            </div>

            <div className="chart-filter-pills" role="group" aria-label="Filter chart by time slot">
              <button
                type="button"
                className={`filter-chip ${slotFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setSlotFilter('all')}
              >
                All Slots (Avg)
              </button>
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot.key}
                  type="button"
                  className={`filter-chip ${slotFilter === slot.key ? 'is-active' : ''}`}
                  onClick={() => setSlotFilter(slot.key)}
                >
                  {slot.shortLabel}
                </button>
              ))}
            </div>

            {loadingChart ? (
              <div className="skeleton" style={{ height: 280, borderRadius: 18 }} />
            ) : chartData.length === 0 ? (
              <EmptyStateIllustration
                title="No readings for this month yet"
                description="Once you log readings in this period, your smooth glucose trend curve will appear here."
                action={
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleOpenAdd(null)}
                  >
                    <Plus size={15} />
                    Add Reading
                  </button>
                }
              />
            ) : (
              <GlucoseTrendChart
                data={chartData}
                dataKey="average"
                valueLabel={
                  slotFilter === 'all'
                    ? undefined
                    : SLOT_MAP[slotFilter]?.label
                }
              />
            )}
          </div>

          {/* Health Insights Card */}
          <aside className="sweety-card insights-card">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <span className="pill pill-lavender">
                  <Sparkles size={13} />
                  Health Insights
                </span>
              </div>

              <div className="insight-highlight aurora-mesh">
                <h3 className="insight-headline">{insight.headline}</h3>
                <p className="insight-message">{insight.message}</p>
              </div>
            </div>

            <div className="insight-stats-list">
              <div className="insight-stat-row">
                <span style={{ color: 'var(--text-body)', fontWeight: 500 }}>
                  Readings in selected month
                </span>
                <strong className="num-tabular" style={{ color: 'var(--text-main)' }}>
                  {monthReadings.length}
                </strong>
              </div>
              <div className="insight-stat-row">
                <span style={{ color: 'var(--text-body)', fontWeight: 500 }}>
                  Active days logged
                </span>
                <strong className="num-tabular" style={{ color: 'var(--text-main)' }}>
                  {chartData.length}
                </strong>
              </div>
              <div className="insight-stat-row">
                <span style={{ color: 'var(--text-body)', fontWeight: 500 }}>
                  Tracking unit
                </span>
                <strong style={{ color: 'var(--primary)' }}>mg/dL</strong>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <Link
                to="/readings"
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
              >
                My Glucose
              </Link>
              <Link
                to="/reports?tab=mtd"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
              >
                Reports
              </Link>
            </div>
          </aside>
        </section>
      </div>

      <ReadingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
        initialReading={editingReading}
        defaultDate={todayStr}
        defaultSlot={prefillSlot}
      />

      <ConfirmDeleteModal
        reading={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        deleting={deleting}
      />

      <RecipeModal
        food={selectedRecipe}
        onClose={() => setSelectedRecipe(null)}
        onToggleFavorite={handleToggleFavorite}
      />
    </>
  );
}
