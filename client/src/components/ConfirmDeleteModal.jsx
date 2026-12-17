import React from 'react';
import { Trash2, Loader2, X } from 'lucide-react';
import { formatReadableDate } from '../utils/date';

export default function ConfirmDeleteModal({
  reading,
  onCancel,
  onConfirm,
  deleting = false,
}) {
  if (!reading) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div className="modal-panel" style={{ maxWidth: 420 }}>
        <div style={{ padding: '24px 24px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 15,
                background: 'var(--danger-soft)',
                color: 'var(--danger)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Trash2 size={21} />
            </div>
            <button
              type="button"
              className="btn-icon"
              onClick={onCancel}
              disabled={deleting}
              aria-label="Close delete dialog"
            >
              <X size={17} />
            </button>
          </div>

          <h3
            id="confirm-delete-title"
            style={{ fontSize: 19, fontWeight: 800, marginTop: 16 }}
          >
            Delete this reading?
          </h3>
          <p style={{ fontSize: 14, color: 'var(--text-body)', marginTop: 8, lineHeight: 1.55 }}>
            You are about to remove the{' '}
            <strong>{reading.time_slot_label}</strong> reading of{' '}
            <strong className="num-tabular">{reading.glucose_value} mg/dL</strong> from{' '}
            <strong>{formatReadableDate(reading.date)}</strong>. This action cannot be
            undone.
          </p>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 10,
              marginTop: 22,
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancel}
              disabled={deleting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => onConfirm(reading)}
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete Reading'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
