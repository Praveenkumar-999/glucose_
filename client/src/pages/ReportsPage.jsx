import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarRange,
  History,
  TrendingUp,
  TrendingDown,
  Activity,
  Hash,
  Plus,
  Clock,
  Sun,
  Coffee,
  Utensils,
  Moon,
} from 'lucide-react';
import api, { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useNavTransition } from '../context/NavTransitionContext';
import ReadingModal from '../components/ReadingModal';
import GlucoseTrendChart from '../components/GlucoseTrendChart';
import { EmptyStateIllustration } from '../components/SweetyBrand';
import {
  SLOT_MAP,
  getLocalTodayString,
  formatReadableDate,
  formatTimeRecorded,
} from '../utils/date';
import './ReportsPage.css';

const REPORT_TABS = [
  { key: 'daily', label: 'Daily Report', icon: CalendarCheck },
  { key: 'mtd', label: 'Month-to-Date Report', icon: CalendarRange },
  { key: 'previous', label: 'Previous Month Report', icon: History },
];

const SLOT_ICONS = {
  morning_fasting: Sun,
  after_breakfast: Coffee,
  after_lunch: Utensils,
  after_dinner: Moon,
};

export default function ReportsPage() {
  const { showToast } = useToast();
  const { registerAddHandler } = useNavTransition();
  const [searchParams, setSearchParams] = useSearchParams();
  const todayStr = getLocalTodayString();

  const tabFromUrl = searchParams.get('tab');
  const activeTab =
    tabFromUrl === 'mtd' || tabFromUrl === 'previous' ? tabFromUrl : 'daily';

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaultSlot, setModalDefaultSlot] = useState(null);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      let endpoint = '/reports/daily';
      if (activeTab === 'mtd') endpoint = '/reports/month-to-date';
      if (activeTab === 'previous') endpoint = '/reports/previous-month';

      const { data } = await api.get(endpoint, {
        params: { date: selectedDate },
      });
      setReportData(data);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load report.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedDate, showToast]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleTabChange = (tabKey) => {
    setSearchParams({ tab: tabKey });
  };

  const summary = reportData?.summary || {
    highest: null,
    lowest: null,
    average: null,
    totalReadings: 0,
  };

  const period = reportData?.period;
  const hasData = summary.totalReadings > 0;

  useEffect(() => {
    return registerAddHandler(() => {
      setModalDefaultSlot(null);
      setModalOpen(true);
    });
  }, [registerAddHandler]);

  return (
    <>
      <div className="page-stack">
        <div className="page-header-row">
          <div>
            <h2 className="page-heading">Health Reports</h2>
            <p className="page-subheading">
              Compare your daily readings, month-to-date momentum, and previous calendar month.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setModalDefaultSlot(null);
              setModalOpen(true);
            }}
          >
            <Plus size={16} />
            Add Reading
          </button>
        </div>

        {/* Report Tabs */}
        <div>
          <div className="reports-tabs-bar" role="tablist" aria-label="Report types">
            {REPORT_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`report-tab-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => handleTabChange(tab.key)}
                >
                  <Icon size={16} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Date Picker & Period Banner */}
        <section className="sweety-card report-controls-card">
          <div className="report-period-meta">
            {activeTab === 'daily' && (
              <>
                <span className="pill pill-blue">Daily View</span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                  {formatReadableDate(selectedDate)}
                </span>
              </>
            )}
            {activeTab === 'mtd' && (
              <>
                <span className="pill pill-mint">Month-to-Date</span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                  {period
                    ? `${formatReadableDate(period.startDate)} – ${formatReadableDate(
                        period.endDate
                      )}`
                    : 'Loading period...'}
                </span>
              </>
            )}
            {activeTab === 'previous' && (
              <>
                <span className="pill pill-lavender">Previous Calendar Month</span>
                <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                  {period
                    ? `${period.label} (${formatReadableDate(
                        period.startDate
                      )} – ${formatReadableDate(period.endDate)})`
                    : 'Loading period...'}
                </span>
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <label
              htmlFor="report-date-picker"
              style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-body)' }}
            >
              {activeTab === 'previous' ? 'Reference date:' : 'Select date:'}
            </label>
            <input
              id="report-date-picker"
              type="date"
              max={todayStr}
              className="field-input"
              style={{ width: 'auto', padding: '8px 13px', fontSize: 13.5 }}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
            />
          </div>
        </section>

        {/* Summary Cards */}
        {loading ? (
          <div className="summary-grid">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="skeleton" style={{ height: 138, borderRadius: 22 }} />
            ))}
          </div>
        ) : !hasData ? (
          <section className="sweety-card">
            <EmptyStateIllustration
              title={`No readings recorded for this ${
                activeTab === 'daily' ? 'date' : 'period'
              }`}
              description="Add a reading to populate your highest, lowest, average, and trend visualizations for this period."
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setModalDefaultSlot(null);
                    setModalOpen(true);
                  }}
                >
                  <Plus size={15} />
                  Add Reading
                </button>
              }
            />
          </section>
        ) : (
          <>
            <section className="summary-grid">
              <motion.div
                className="summary-card summary-card-blue magic-glass"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.04 }}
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
                  <span className="summary-value num-tabular">{summary.highest}</span>
                  <span className="summary-unit">mg/dL</span>
                </div>
                <span className="summary-foot">
                  {summary.highestSlot ? `Peak at ${summary.highestSlot}` : 'Peak value'}
                </span>
              </motion.div>

              <motion.div
                className="summary-card summary-card-mint magic-glass"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.1 }}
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
                  <span className="summary-value num-tabular">{summary.lowest}</span>
                  <span className="summary-unit">mg/dL</span>
                </div>
                <span className="summary-foot">
                  {summary.lowestSlot ? `Lowest at ${summary.lowestSlot}` : 'Minimum value'}
                </span>
              </motion.div>

              <motion.div
                className="summary-card summary-card-lavender magic-glass"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.16 }}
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
                    {Number(summary.average).toFixed(1)}
                  </span>
                  <span className="summary-unit">mg/dL</span>
                </div>
                <span className="summary-foot">One-decimal period average</span>
              </motion.div>

              <motion.div
                className="summary-card summary-card-indigo magic-glass"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: 0.22 }}
              >
                <div className="summary-top">
                  <span className="summary-label">
                    {activeTab === 'daily' ? 'Number of Readings' : 'Total Readings'}
                  </span>
                  <span
                    className="summary-icon-badge"
                    style={{ background: '#E5F2FF', color: '#5278F5' }}
                  >
                    <Hash size={19} />
                  </span>
                </div>
                <div className="summary-value-row">
                  <span className="summary-value num-tabular">
                    {summary.totalReadings}
                  </span>
                  <span className="summary-unit">
                    {activeTab === 'daily' ? 'of 4 slots' : 'logged'}
                  </span>
                </div>
                <span className="summary-foot">
                  {activeTab === 'daily'
                    ? `${summary.totalReadings} slot${
                        summary.totalReadings === 1 ? '' : 's'
                      } recorded`
                    : `${reportData?.trend?.length || 0} active day${
                        reportData?.trend?.length === 1 ? '' : 's'
                      }`}
                </span>
              </motion.div>
            </section>

            {/* Daily Slot Breakdown */}
            {activeTab === 'daily' && (
              <section>
                <div className="section-head">
                  <div>
                    <h3 className="section-title">Breakdown by Time Slot</h3>
                    <p className="section-sub">
                      Individual readings for {formatReadableDate(selectedDate)}
                    </p>
                  </div>
                </div>

                <div className="report-slot-grid">
                  {(reportData?.slots || []).map((slotItem) => {
                    const meta = SLOT_MAP[slotItem.time_slot] || {};
                    const Icon = SLOT_ICONS[slotItem.time_slot] || Sun;
                    const r = slotItem.reading;

                    return (
                      <div
                        key={slotItem.time_slot}
                        className={`report-slot-row ${r ? '' : 'is-empty'}`}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          <div
                            className="summary-icon-badge"
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: 15,
                              background: meta.pillBg || '#E5F2FF',
                              color: meta.pillColor || '#3558D4',
                            }}
                          >
                            <Icon size={20} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                              {slotItem.label}
                            </div>
                            <div
                              style={{
                                fontSize: 12.5,
                                color: 'var(--text-secondary)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                marginTop: 2,
                              }}
                            >
                              {r ? (
                                <>
                                  <Clock size={12} />
                                  Recorded at {formatTimeRecorded(r.recorded_at)}
                                </>
                              ) : (
                                'No reading logged'
                              )}
                            </div>
                          </div>
                        </div>

                        {r ? (
                          <div style={{ textAlign: 'right' }}>
                            <span
                              className="num-tabular"
                              style={{
                                fontFamily: 'var(--font-display)',
                                fontSize: 25,
                                fontWeight: 800,
                                color: 'var(--text-main)',
                              }}
                            >
                              {r.glucose_value}
                            </span>{' '}
                            <span className="summary-unit">mg/dL</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              setModalDefaultSlot(slotItem.time_slot);
                              setModalOpen(true);
                            }}
                          >
                            <Plus size={14} />
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Trend Chart for Month-to-Date & Previous Month */}
            {(activeTab === 'mtd' || activeTab === 'previous') && (
              <section className="sweety-card chart-card">
                <div className="chart-header">
                  <div>
                    <h3 className="section-title">
                      {activeTab === 'mtd'
                        ? 'Month-to-Date Glucose Trend'
                        : `${period?.label || 'Previous Month'} Trend`}
                    </h3>
                    <p className="section-sub">
                      Daily average glucose progression (mg/dL)
                    </p>
                  </div>
                  <span className="pill pill-blue">
                    {reportData?.trend?.length || 0} days plotted
                  </span>
                </div>

                <GlucoseTrendChart
                  data={reportData?.trend || []}
                  dataKey="average"
                  height={320}
                  gradientId={`reportChart-${activeTab}`}
                />
              </section>
            )}
          </>
        )}
      </div>

      <ReadingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          fetchReport();
          window.dispatchEvent(new CustomEvent('sweety:reading-saved'));
        }}
        defaultDate={activeTab === 'previous' ? todayStr : selectedDate}
        defaultSlot={modalDefaultSlot}
      />
    </>
  );
}
