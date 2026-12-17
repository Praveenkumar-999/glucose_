import React, { useState, useEffect } from 'react';
import { X, Loader2, Droplets, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';
import api, { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { TIME_SLOTS, getLocalTodayString } from '../utils/date';
import MultilingualAssistant from './MultilingualAssistant';
import './ReadingModal.css';

export default function ReadingModal({
  isOpen,
  onClose,
  onSaved,
  initialReading = null,
  defaultDate = null,
  defaultSlot = null,
}) {
  const { showToast } = useToast();
  const isEditing = Boolean(initialReading?.id);
  const todayStr = getLocalTodayString();

  const [date, setDate] = useState(todayStr);
  const [timeSlot, setTimeSlot] = useState('morning_fasting');
  const [glucoseValue, setGlucoseValue] = useState('');
  const [occupiedSlots, setOccupiedSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedReading, setSavedReading] = useState(null);

  // Initialize fields whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    setServerError('');
    setSavedReading(null);

    if (initialReading) {
      setDate(initialReading.date);
      setTimeSlot(initialReading.time_slot);
      setGlucoseValue(String(initialReading.glucose_value));
    } else {
      setDate(defaultDate || todayStr);
      setTimeSlot(defaultSlot || 'morning_fasting');
      setGlucoseValue('');
    }
  }, [isOpen, initialReading, defaultDate, defaultSlot, todayStr]);

  // Fetch existing slots for the selected date so duplicate slots are prevented clearly
  useEffect(() => {
    if (!isOpen || !date || date > todayStr) return;

    let cancelled = false;
    setLoadingSlots(true);
    api
      .get('/readings', { params: { date, all: 'true' } })
      .then(({ data }) => {
        if (cancelled) return;
        const slots = (data.readings || [])
          .filter((r) => !isEditing || r.id !== initialReading.id)
          .map((r) => r.time_slot);
        setOccupiedSlots(slots);

        // If adding and no explicit slot was passed, auto-pick the first free slot
        if (!isEditing && !defaultSlot) {
          const firstFree = TIME_SLOTS.find((s) => !slots.includes(s.key));
          if (firstFree) {
            setTimeSlot(firstFree.key);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setOccupiedSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, date, todayStr, isEditing, initialReading, defaultSlot]);

  if (!isOpen) return null;

  const validate = () => {
    const errors = {};
    if (!date) {
      errors.date = 'Please select a date.';
    } else if (date > todayStr) {
      errors.date = 'Future dates cannot be logged. Please choose today or an earlier date.';
    }

    if (!timeSlot) {
      errors.timeSlot = 'Please select a time slot.';
    } else if (occupiedSlots.includes(timeSlot)) {
      const label = TIME_SLOTS.find((s) => s.key === timeSlot)?.label || 'this slot';
      errors.timeSlot = `${label} already has a reading on ${date}. Please choose another slot or edit the existing entry.`;
    }

    const trimmed = String(glucoseValue).trim();
    if (!trimmed) {
      errors.glucoseValue = 'Please enter your glucose reading.';
    } else if (!/^\d+$/.test(trimmed)) {
      errors.glucoseValue = 'Please enter a whole number (no decimals) between 40 and 600 mg/dL.';
    } else {
      const num = Number(trimmed);
      if (num < 40 || num > 600) {
        errors.glucoseValue = 'Glucose value must be between 40 and 600 mg/dL.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        date,
        time_slot: timeSlot,
        glucose_value: Number(String(glucoseValue).trim()),
      };

      let saved;
      if (isEditing) {
        const { data } = await api.put(`/readings/${initialReading.id}`, payload);
        saved = data.reading;
        showToast('Glucose reading updated!', 'success');
        if (onSaved) onSaved(saved);
        onClose();
      } else {
        const { data } = await api.post('/readings', payload);
        saved = data.reading;
        showToast('Glucose reading saved!', 'success');
        if (onSaved) onSaved(saved);
        // Transition to post-reading multilingual Voice & Chat companion
        setSavedReading(saved);
      }
    } catch (err) {
      const msg = extractApiError(err);
      setServerError(msg);
      const apiErrors = err?.response?.data?.errors;
      if (apiErrors) {
        setFieldErrors((prev) => ({
          ...prev,
          date: apiErrors.date || prev.date,
          timeSlot: apiErrors.time_slot || prev.timeSlot,
          glucoseValue: apiErrors.glucose_value || prev.glucoseValue,
        }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const allSlotsFull = !isEditing && occupiedSlots.length >= 4;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reading-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal-panel" style={{ maxWidth: savedReading ? 580 : 500 }}>
        <div className="reading-modal-banner aurora-mesh">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span className="pill pill-blue" style={{ background: 'rgba(255,255,255,0.85)' }}>
                {savedReading ? <CheckCircle2 size={13} color="#127B57" /> : <Droplets size={13} />}
                {savedReading ? 'Sample Recorded' : 'mg/dL Log'}
              </span>
            </div>
            <h2 id="reading-modal-title" className="reading-modal-title">
              {savedReading
                ? `${savedReading.glucose_value} mg/dL Saved — Ask Sweety`
                : isEditing
                ? 'Edit glucose reading'
                : 'Add your glucose reading'}
            </h2>
            <p className="reading-modal-sub">
              {savedReading
                ? 'Ask by voice or text in any language about this reading or what to eat next.'
                : isEditing
                ? 'Update the date, meal slot, or reading value below.'
                : 'Log a whole number between 40 and 600 mg/dL.'}
            </p>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {savedReading ? (
          <div style={{ padding: '20px 24px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <MultilingualAssistant
              readingContext={savedReading}
              compact
              autoLoadHistory={false}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={13} color="#5278F5" />
                Supports voice listening &amp; replies in 12+ languages
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
        <form className="reading-modal-body" onSubmit={handleSubmit} noValidate>
          {serverError && (
            <div className="auth-error-banner" role="alert" style={{ display: 'flex', gap: 9, alignItems: 'center' }}>
              <AlertCircle size={17} style={{ flexShrink: 0 }} />
              <span>{serverError}</span>
            </div>
          )}

          {allSlotsFull && (
            <div className="auth-error-banner" role="status">
              All 4 time slots are already recorded for {date}. Pick another date or edit an
              existing reading.
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="reading-date">
              Date
            </label>
            <input
              id="reading-date"
              type="date"
              max={todayStr}
              className={`field-input ${fieldErrors.date ? 'field-input-error' : ''}`}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setServerError('');
                setFieldErrors((p) => ({ ...p, date: undefined }));
              }}
            />
            {fieldErrors.date && <span className="field-error-text">{fieldErrors.date}</span>}
          </div>

          <div className="field-group">
            <div className="slot-hint-row">
              <label className="field-label" htmlFor="reading-slot">
                Time slot
              </label>
              <span>
                {loadingSlots
                  ? 'Checking slots...'
                  : `${4 - occupiedSlots.length} of 4 slots available`}
              </span>
            </div>
            <select
              id="reading-slot"
              className={`field-select ${fieldErrors.timeSlot ? 'field-input-error' : ''}`}
              value={timeSlot}
              onChange={(e) => {
                setTimeSlot(e.target.value);
                setServerError('');
                setFieldErrors((p) => ({ ...p, timeSlot: undefined }));
              }}
            >
              {TIME_SLOTS.map((slot) => {
                const isTaken = occupiedSlots.includes(slot.key);
                return (
                  <option key={slot.key} value={slot.key} disabled={isTaken}>
                    {slot.label} {isTaken ? '(Already recorded)' : ''}
                  </option>
                );
              })}
            </select>
            {fieldErrors.timeSlot && (
              <span className="field-error-text">{fieldErrors.timeSlot}</span>
            )}
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="reading-glucose">
              Glucose value
            </label>
            <div
              className={`glucose-hero-input-wrap ${
                fieldErrors.glucoseValue ? 'is-error' : ''
              }`}
            >
              <input
                id="reading-glucose"
                type="text"
                inputMode="numeric"
                maxLength={10}
                placeholder="118"
                className="glucose-hero-input"
                value={glucoseValue}
                onChange={(e) => {
                  setGlucoseValue(e.target.value);
                  setServerError('');
                  setFieldErrors((p) => ({ ...p, glucoseValue: undefined }));
                }}
              />
              <span className="glucose-unit-badge">mg/dL</span>
            </div>
            <span className="reading-range-hint">
              Whole numbers from 40 to 600 mg/dL · Max 4 readings per date
            </span>
            {fieldErrors.glucoseValue && (
              <span className="field-error-text">{fieldErrors.glucoseValue}</span>
            )}
          </div>

          <div className="reading-modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || allSlotsFull}
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Reading'
              )}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
