import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Download,
  Clock,
} from 'lucide-react';
import api, { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { useNavTransition } from '../context/NavTransitionContext';
import ReadingModal from '../components/ReadingModal';
import ConfirmDeleteModal from '../components/ConfirmDeleteModal';
import { EmptyStateIllustration } from '../components/SweetyBrand';
import {
  TIME_SLOTS,
  SLOT_MAP,
  getLocalTodayString,
  formatReadableDate,
  formatTimeRecorded,
} from '../utils/date';
import './ReadingsPage.css';

export default function ReadingsPage() {
  const { showToast } = useToast();
  const { registerAddHandler } = useNavTransition();
  const todayStr = getLocalTodayString();

  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [slotFilter, setSlotFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingReading, setEditingReading] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchReadings = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (search.trim()) params.search = search.trim();
      if (dateFilter) params.date = dateFilter;
      if (slotFilter) params.timeSlot = slotFilter;

      const { data } = await api.get('/readings', { params });
      setReadings(data.readings || []);
      setPagination(
        data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 }
      );
    } catch (err) {
      showToast(extractApiError(err, 'Failed to fetch readings.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, dateFilter, slotFilter, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchReadings();
    }, 160);
    return () => clearTimeout(timer);
  }, [fetchReadings]);

  const handleResetFilters = () => {
    setSearch('');
    setDateFilter('');
    setSlotFilter('');
    setPage(1);
  };

  const handleConfirmDelete = async (reading) => {
    setDeleting(true);
    try {
      await api.delete(`/readings/${reading.id}`);
      showToast('Reading deleted.', 'success');
      setDeleteTarget(null);
      fetchReadings();
    } catch (err) {
      showToast(extractApiError(err, 'Could not delete reading.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const { data } = await api.get('/readings', { params: { all: 'true' } });
      const rows = data.readings || [];
      if (rows.length === 0) {
        showToast('No readings available to export yet.', 'info');
        return;
      }
      const header = 'Date,Time Slot,Glucose (mg/dL),Recorded At\n';
      const body = rows
        .map(
          (r) =>
            `${r.date},"${r.time_slot_label}",${r.glucose_value},"${r.recorded_at}"`
        )
        .join('\n');
      const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sweety-glucose-readings-${todayStr}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Readings exported to CSV.', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Could not export readings.'), 'error');
    }
  };

  const hasFilters = Boolean(search.trim() || dateFilter || slotFilter);
  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(
    pagination.total,
    pagination.page * pagination.limit
  );

  useEffect(() => {
    return registerAddHandler(() => {
      setEditingReading(null);
      setModalOpen(true);
    });
  }, [registerAddHandler]);

  return (
    <>
      <div className="page-stack">
        <div className="page-header-row">
          <div>
            <h2 className="page-heading">My Readings</h2>
            <p className="page-subheading">
              Search, filter, update, and organize your complete glucose log.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportCsv}
            >
              <Download size={15} />
              Export CSV
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setEditingReading(null);
                setModalOpen(true);
              }}
            >
              <Plus size={16} />
              Add Reading
            </button>
          </div>
        </div>

        {/* Filter Controls */}
        <section className="sweety-card filter-toolbar" aria-label="Reading filters">
          <div className="field-group">
            <label className="field-label" htmlFor="readings-search">
              Search readings
            </label>
            <div className="search-input-wrap">
              <Search size={16} className="search-input-icon" />
              <input
                id="readings-search"
                type="text"
                className="field-input"
                placeholder="Search by value (e.g. 124), slot, or date..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="readings-date-filter">
              Filter by date
            </label>
            <input
              id="readings-date-filter"
              type="date"
              max={todayStr}
              className="field-input"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="readings-slot-filter">
              Filter by time slot
            </label>
            <select
              id="readings-slot-filter"
              className="field-select"
              value={slotFilter}
              onChange={(e) => {
                setSlotFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Time Slots</option>
              {TIME_SLOTS.map((slot) => (
                <option key={slot.key} value={slot.key}>
                  {slot.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleResetFilters}
              disabled={!hasFilters}
              style={{ width: '100%' }}
            >
              <RotateCcw size={15} />
              Reset
            </button>
          </div>
        </section>

        {/* Readings Table Card */}
        <motion.section
          className="sweety-card table-card magic-glass"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.06 }}
        >
          {loading ? (
            <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="skeleton" style={{ height: 52, borderRadius: 14 }} />
              ))}
            </div>
          ) : readings.length === 0 ? (
            <EmptyStateIllustration
              title={
                hasFilters
                  ? 'No readings match your filters'
                  : 'No glucose readings recorded yet'
              }
              description={
                hasFilters
                  ? 'Try clearing or adjusting your search, date, or time slot filter.'
                  : 'Start logging your daily blood glucose checks to build your personal history.'
              }
              action={
                hasFilters ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleResetFilters}
                  >
                    Clear Filters
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setEditingReading(null);
                      setModalOpen(true);
                    }}
                  >
                    <Plus size={15} />
                    Add Reading
                  </button>
                )
              }
            />
          ) : (
            <>
              <div className="readings-table-wrap">
                <table className="readings-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time Slot</th>
                      <th>Glucose Value</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readings.map((r) => {
                      const slotMeta = SLOT_MAP[r.time_slot] || {};
                      return (
                        <tr key={r.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>
                              {formatReadableDate(r.date)}
                            </div>
                            <div
                              style={{
                                fontSize: 12,
                                color: 'var(--text-secondary)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                marginTop: 2,
                              }}
                            >
                              <Clock size={11} />
                              {formatTimeRecorded(r.recorded_at)}
                            </div>
                          </td>
                          <td>
                            <span
                              className="pill"
                              style={{
                                background: slotMeta.pillBg || '#E5F2FF',
                                color: slotMeta.pillColor || '#3558D4',
                              }}
                            >
                              {r.time_slot_label}
                            </span>
                          </td>
                          <td>
                            <div className="table-glucose-cell">
                              <span className="table-glucose-num num-tabular">
                                {r.glucose_value}
                              </span>
                              <span className="summary-unit">mg/dL</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div
                              style={{
                                display: 'inline-flex',
                                gap: 8,
                                justifyContent: 'flex-end',
                              }}
                            >
                              <button
                                type="button"
                                className="btn-icon"
                                onClick={() => {
                                  setEditingReading(r);
                                  setModalOpen(true);
                                }}
                                aria-label={`Edit reading from ${r.date}`}
                                title="Edit reading"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon btn-icon-danger"
                                onClick={() => setDeleteTarget(r)}
                                aria-label={`Delete reading from ${r.date}`}
                                title="Delete reading"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile card list */}
              <div className="mobile-reading-cards">
                {readings.map((r) => {
                  const slotMeta = SLOT_MAP[r.time_slot] || {};
                  return (
                    <div key={r.id} className="mobile-reading-item">
                      <div>
                        <span
                          className="pill"
                          style={{
                            background: slotMeta.pillBg || '#E5F2FF',
                            color: slotMeta.pillColor || '#3558D4',
                            marginBottom: 6,
                          }}
                        >
                          {r.time_slot_label}
                        </span>
                        <div className="table-glucose-cell">
                          <span className="table-glucose-num num-tabular">
                            {r.glucose_value}
                          </span>
                          <span className="summary-unit">mg/dL</span>
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                            marginTop: 2,
                          }}
                        >
                          {formatReadableDate(r.date)} · {formatTimeRecorded(r.recorded_at)}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => {
                            setEditingReading(r);
                            setModalOpen(true);
                          }}
                          aria-label="Edit reading"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon btn-icon-danger"
                          onClick={() => setDeleteTarget(r)}
                          aria-label="Delete reading"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination */}
              <div className="pagination-bar">
                <span className="pagination-info num-tabular">
                  Showing {startItem}–{endItem} of {pagination.total} reading
                  {pagination.total === 1 ? '' : 's'}
                </span>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={15} />
                    Previous
                  </button>
                  <span
                    className="pill pill-neutral num-tabular"
                    style={{ padding: '7px 13px' }}
                  >
                    Page {pagination.page} / {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() =>
                      setPage((p) => Math.min(pagination.totalPages, p + 1))
                    }
                  >
                    Next
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </>
          )}
        </motion.section>
      </div>

      <ReadingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          fetchReadings();
          window.dispatchEvent(new CustomEvent('sweety:reading-saved'));
        }}
        initialReading={editingReading}
        defaultDate={dateFilter || todayStr}
      />

      <ConfirmDeleteModal
        reading={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        deleting={deleting}
      />
    </>
  );
}
