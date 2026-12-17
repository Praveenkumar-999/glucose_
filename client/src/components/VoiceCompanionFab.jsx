import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, X, Sparkles } from 'lucide-react';
import MultilingualAssistant from './MultilingualAssistant';
import './MultilingualAssistant.css';

export default function VoiceCompanionFab() {
  const [open, setOpen] = useState(false);
  const [readingContext, setReadingContext] = useState(null);

  useEffect(() => {
    const handleOpenEvent = (e) => {
      if (e?.detail?.reading) {
        setReadingContext(e.detail.reading);
      }
      setOpen(true);
    };
    window.addEventListener('sweety:open-assistant', handleOpenEvent);
    return () => window.removeEventListener('sweety:open-assistant', handleOpenEvent);
  }, []);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.aside
            className="voice-drawer-panel"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            aria-label="Ask Sweety Voice and Multilingual Companion"
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <span
                  className="summary-icon-badge"
                  style={{
                    width: 34,
                    height: 34,
                    background: '#E5F2FF',
                    color: '#5278F5',
                  }}
                >
                  <Sparkles size={17} />
                </span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15.5, color: '#202B45' }}>
                    Ask Sweety (Any Language)
                  </div>
                  <div style={{ fontSize: 11.5, color: '#8290A8' }}>
                    Speak or type questions about glucose &amp; food
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setOpen(false)}
                aria-label="Close voice assistant"
              >
                <X size={16} />
              </button>
            </div>

            <MultilingualAssistant readingContext={readingContext} compact />
          </motion.aside>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        className="voice-fab-btn"
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => setOpen((o) => !o)}
        aria-label="Open Sweety Voice Companion"
      >
        <span className="voice-fab-dot">
          {open ? <X size={15} /> : <Mic size={15} />}
        </span>
        <span className="voice-fab-label">
          {open ? 'Close Sweety' : 'Ask Sweety'}
        </span>
      </motion.button>
    </>
  );
}
