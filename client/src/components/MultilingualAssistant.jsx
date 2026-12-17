import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  Languages,
  Trash2,
  Loader2,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import api, { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import RecipeModal from './RecipeModal';
import './MultilingualAssistant.css';

export const VOICE_LANGUAGES = [
  { code: 'auto', label: 'Auto-Detect (Any Language)', bcp47: 'en-US' },
  { code: 'en', label: 'English', bcp47: 'en-US' },
  { code: 'hi', label: 'हिन्दी (Hindi)', bcp47: 'hi-IN' },
  { code: 'te', label: 'తెలుగు (Telugu)', bcp47: 'te-IN' },
  { code: 'ta', label: 'தமிழ் (Tamil)', bcp47: 'ta-IN' },
  { code: 'kn', label: 'ಕನ್ನಡ (Kannada)', bcp47: 'kn-IN' },
  { code: 'ml', label: 'മലയാളം (Malayalam)', bcp47: 'ml-IN' },
  { code: 'bn', label: 'বাংলা (Bengali)', bcp47: 'bn-IN' },
  { code: 'mr', label: 'मराठी (Marathi)', bcp47: 'mr-IN' },
  { code: 'es', label: 'Español (Spanish)', bcp47: 'es-ES' },
  { code: 'fr', label: 'Français (French)', bcp47: 'fr-FR' },
  { code: 'de', label: 'Deutsch (German)', bcp47: 'de-DE' },
  { code: 'ar', label: 'العربية (Arabic)', bcp47: 'ar-SA' },
];

const QUICK_PROMPTS = [
  'Explain my latest glucose reading & next meal ideas',
  'मेरी शुगर रीडिंग के अनुसार मुझे क्या खाना चाहिए?',
  'నా తాజా గ్లూకోజ్ రీడింగ్ ప్రకారం నేను ఏమి తినాలి?',
  'என் சர்க்கரை அளவிற்கு என்ன உணவு சாப்பிடலாம்?',
  '¿Qué puedo comer según mi glucosa reciente?',
];

export default function MultilingualAssistant({
  readingContext = null,
  compact = false,
  autoLoadHistory = true,
}) {
  const { showToast } = useToast();

  const [language, setLanguage] = useState('auto');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [asking, setAsking] = useState(false);

  // Speech recognition & synthesis state
  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingId, setSpeakingId] = useState(null);
  const [selectedRecipe, setSelectedRecipe] = useState(null);

  const recognitionRef = useRef(null);
  const feedEndRef = useRef(null);

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const speechSupported = Boolean(SpeechRecognition);

  const loadHistory = useCallback(async () => {
    if (!autoLoadHistory) return;
    setLoadingHistory(true);
    try {
      const { data } = await api.get('/nutrition/ask/history');
      const normalized = (data.messages || []).map((m) => ({
        id: m.id,
        role: m.role,
        text: m.message_text,
        language: m.language,
        bcp47: m.metadata?.bcp47 || 'en-US',
        languageName: m.metadata?.languageName,
        disclaimer: m.metadata?.disclaimer,
        safetyNotice: m.metadata?.safetyNotice,
        recommendedFoods: m.metadata?.recommendedFoods || [],
        readingSnapshot: m.metadata?.readingSnapshot,
      }));
      setMessages(normalized);
    } catch {
      // Ignore optional history error
    } finally {
      setLoadingHistory(false);
    }
  }, [autoLoadHistory]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, asking]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  const speakText = (text, bcp47 = 'en-US', msgId = 'latest') => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = bcp47;
    utterance.rate = 0.98;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = bcp47.split('-')[0].toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matchedVoice) utterance.voice = matchedVoice;

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  const submitQuestion = async (rawText, shouldAutoSpeak = autoSpeak) => {
    const clean = String(rawText || '').trim();
    if (clean.length < 2) {
      showToast('Please speak or type a question.', 'error');
      return;
    }

    const tempUserId = `u-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempUserId, role: 'user', text: clean },
    ]);
    setQuestion('');
    setInterimText('');
    setAsking(true);

    try {
      const { data } = await api.post('/nutrition/ask', {
        question: clean,
        language,
        readingContext,
      });

      const botMsg = {
        id: data.messageId || `b-${Date.now()}`,
        role: 'assistant',
        text: data.answer,
        language: data.language,
        bcp47: data.bcp47,
        languageName: data.languageName,
        disclaimer: data.disclaimer,
        safetyNotice: data.safetyNotice,
        recommendedFoods: data.recommendedFoods || [],
        readingSnapshot: data.readingSnapshot,
      };

      setMessages((prev) => [...prev, botMsg]);

      if (shouldAutoSpeak) {
        speakText(botMsg.text, botMsg.bcp47, botMsg.id);
      }
    } catch (err) {
      showToast(extractApiError(err, 'Could not reach Sweety assistant.'), 'error');
    } finally {
      setAsking(false);
    }
  };

  const toggleListen = () => {
    if (!speechSupported) {
      showToast(
        'Voice microphone is not supported in this browser; please type your question in any language below.',
        'info'
      );
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    stopSpeaking();
    const recognition = new SpeechRecognition();
    const selectedLang =
      VOICE_LANGUAGES.find((l) => l.code === language) || VOICE_LANGUAGES[0];
    recognition.lang = selectedLang.bcp47;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalTranscript = '';

    recognition.onstart = () => {
      setListening(true);
      setInterimText('');
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += `${t} `;
        } else {
          interim += t;
        }
      }
      setInterimText(interim);
      if (finalTranscript.trim()) {
        setQuestion(finalTranscript.trim());
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        showToast(`Microphone note: ${event.error}. You can also type below.`, 'info');
      }
    };

    recognition.onend = () => {
      setListening(false);
      setInterimText('');
      if (finalTranscript.trim()) {
        submitQuestion(finalTranscript.trim(), true);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleClearHistory = async () => {
    stopSpeaking();
    try {
      await api.delete('/nutrition/ask/history');
      setMessages([]);
      showToast('Conversation cleared.', 'info');
    } catch (err) {
      showToast(extractApiError(err), 'error');
    }
  };

  return (
    <div className="assistant-shell">
      {/* Controls Bar */}
      <div className="assistant-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Languages size={16} color="#5278F5" />
          <select
            aria-label="Voice and reply language"
            className="assistant-lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {VOICE_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`filter-chip ${autoSpeak ? 'is-active' : ''}`}
            style={{ padding: '6px 11px', fontSize: 12 }}
            onClick={() => {
              if (autoSpeak) stopSpeaking();
              setAutoSpeak((v) => !v);
            }}
            title="Toggle speaking answers aloud"
          >
            {autoSpeak ? <Volume2 size={13} /> : <VolumeX size={13} />}
            <span style={{ marginLeft: 5 }}>{autoSpeak ? 'Voice On' : 'Muted'}</span>
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              className="btn-icon"
              onClick={handleClearHistory}
              title="Clear conversation"
              aria-label="Clear conversation"
              style={{ width: 32, height: 32 }}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Optional Fresh Reading Banner */}
      {readingContext?.glucose_value && (
        <div className="assistant-reading-banner">
          <span>
            <strong>Sample logged:</strong>{' '}
            <span className="num-tabular">{readingContext.glucose_value} mg/dL</span> (
            {readingContext.time_slot_label || readingContext.time_slot})
          </span>
          <span className="pill pill-mint" style={{ padding: '3px 9px', fontSize: 11 }}>
            Ask in any language
          </span>
        </div>
      )}

      {/* Quick Prompt Chips */}
      {(!compact || messages.length === 0) && (
        <div className="preset-chips-row">
          {QUICK_PROMPTS.slice(0, compact ? 3 : 5).map((p) => (
            <button
              key={p}
              type="button"
              className="filter-chip"
              style={{ fontSize: 12 }}
              onClick={() => submitQuestion(p, false)}
              disabled={asking}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Conversation Feed */}
      <div className="assistant-feed" style={{ maxHeight: compact ? 250 : 370 }}>
        {loadingHistory ? (
          <div className="skeleton" style={{ height: 90, borderRadius: 16 }} />
        ) : messages.length === 0 ? (
          <div
            style={{
              padding: '18px 16px',
              borderRadius: 18,
              background: 'rgba(255,255,255,0.65)',
              border: '1px dashed rgba(82, 120, 245, 0.3)',
              textAlign: 'center',
              fontSize: 13.5,
              color: 'var(--text-body)',
            }}
          >
            <Sparkles size={18} color="#5278F5" style={{ marginBottom: 6 }} />
            <div>
              Tap the microphone to <strong>speak</strong> or type in{' '}
              <strong>English, हिन्दी, తెలుగు, தமிழ், Español, Français</strong>, or any language about your glucose reading or next meal.
            </div>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.22 }}
                className={`assistant-bubble ${
                  msg.role === 'user'
                    ? 'assistant-bubble-user'
                    : 'assistant-bubble-bot'
                }`}
              >
                {msg.safetyNotice && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 12,
                      background:
                        msg.safetyNotice.level === 'urgent' ? '#FEECEF' : '#FEF3C7',
                      color: '#202B45',
                      fontSize: 12.5,
                      fontWeight: 600,
                      display: 'flex',
                      gap: 7,
                      alignItems: 'flex-start',
                    }}
                  >
                    <AlertTriangle size={15} color="#D9485F" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{msg.safetyNotice.message}</span>
                  </div>
                )}

                <div>{msg.text}</div>

                {msg.recommendedFoods?.length > 0 && (
                  <div className="assistant-mini-foods">
                    {msg.recommendedFoods.map((food) => (
                      <button
                        key={food.id}
                        type="button"
                        className="assistant-mini-food"
                        onClick={() => setSelectedRecipe(food)}
                      >
                        <img src={food.image_url} alt={food.name} />
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 700,
                              fontSize: 12,
                              color: '#202B45',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {food.name}
                          </div>
                          <div style={{ fontSize: 11, color: '#8290A8' }}>
                            {food.calories} kcal · {food.fiber}g fiber
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {msg.role === 'assistant' && (
                  <div className="assistant-bot-meta">
                    <span style={{ fontSize: 11, color: '#8290A8' }}>
                      {msg.languageName || 'Sweety'} · {msg.disclaimer}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '4px 10px', fontSize: 11.5 }}
                      onClick={() =>
                        speakingId === msg.id
                          ? stopSpeaking()
                          : speakText(msg.text, msg.bcp47 || 'en-US', msg.id)
                      }
                    >
                      {speakingId === msg.id ? (
                        <>
                          <VolumeX size={13} /> Stop
                        </>
                      ) : (
                        <>
                          <Volume2 size={13} /> Listen
                        </>
                      )}
                    </button>
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        )}

        {asking && (
          <div className="assistant-bubble assistant-bubble-bot" style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Loader2 size={15} className="animate-spin" color="#5278F5" />
            <span style={{ fontSize: 13, color: '#8290A8' }}>
              Sweety is preparing your answer...
            </span>
          </div>
        )}
        <div ref={feedEndRef} />
      </div>

      {/* Live Voice Waveform while Listening */}
      {listening && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 14px',
            borderRadius: 14,
            background: '#E5F2FF',
            fontSize: 12.5,
            color: '#202B45',
            fontWeight: 600,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="voice-wave">
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <span>{interimText || 'Listening... speak in your chosen language'}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ padding: '4px 10px', fontSize: 11.5 }}
            onClick={toggleListen}
          >
            Done
          </button>
        </div>
      )}

      {/* Voice + Text Composer */}
      <form
        className="assistant-composer"
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(question, false);
        }}
      >
        <button
          type="button"
          className={`mic-btn ${listening ? 'is-listening' : ''}`}
          onClick={toggleListen}
          aria-label={listening ? 'Stop voice listening' : 'Speak question'}
          title={listening ? 'Stop listening' : 'Speak your question in any language'}
        >
          {listening ? <MicOff size={18} /> : <Mic size={18} />}
        </button>

        <input
          type="text"
          className="assistant-input"
          placeholder="Ask in any language (e.g. What should I eat after 136 mg/dL?)"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={asking}
        />

        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={asking || !question.trim()}
          style={{ padding: '9px 14px' }}
          aria-label="Send question"
        >
          <Send size={15} />
        </button>
      </form>

      <RecipeModal food={selectedRecipe} onClose={() => setSelectedRecipe(null)} />
    </div>
  );
}
