import React, { useState, useRef, useEffect, useCallback } from 'react';
import { fetchCustomers, fetchCustomer, createTransaction } from '../api';
import {
  parseVoiceCommand, speak, voiceMsg,
  LANGUAGES, SpeechRecognitionAPI,
} from '../utils';
import { useToast } from '../ToastContext';

const STATUS = {
  IDLE:           'idle',
  LISTENING:      'listening',
  PROCESSING:     'processing',
  CONFIRMING:     'confirming',
  LISTEN_CONFIRM: 'listen_confirm',
  SAVING:         'saving',
};

const YES_WORDS = [
  'yes','yeah','yep','yup','sure','ok','okay','confirm','save','correct','right',
  'हाँ','हां','हा','जी','ठीक','ठीक है','सही','करो','सेव करो',
  'అవును','ఔను','సరే','సరి','చేయి','సేవ్ చేయి','అవునండి','ఔనండి',
  'ஆம்','ஆமா','சரி','சேமி','செய்',
  'ಹೌದು','ಸರಿ','ಹಾಂ','ಮಾಡಿ','ಉಳಿಸಿ',
];
const NO_WORDS = [
  'no','nah','nope','cancel','stop','wrong','delete','undo',
  'नहीं','ना','नही','रद्द','गलत','मत करो','कैंसल',
  'వద్దు','కాదు','లేదు','రద్దు','తప్పు','చేయకు','కాన్సిల్',
  'இல்லை','வேண்டாம்','தவறு','ரத்து',
  'ಇಲ್ಲ','ಬೇಡ','ತಪ್ಪು','ರದ್ದು',
];

function matchesAny(text, words) {
  const lower = text.toLowerCase().trim();
  return words.some(w => lower.includes(w.toLowerCase()));
}

export default function VoiceAssistant() {
  const toast = useToast();

  const [status,     setStatus]     = useState(STATUS.IDLE);
  const [transcript, setTranscript] = useState('');
  const [confirmTranscript, setConfirmTranscript] = useState('');
  const [manualText, setManualText] = useState('');
  const [parsed,     setParsed]     = useState(null);
  const [customers,  setCustomers]  = useState([]);
  const [lang,       setLang]       = useState('en-IN');
  const [history,    setHistory]    = useState([]);
  const [resolvedCustomer, setResolvedCustomer] = useState(null);

  // ── Refs to avoid stale closures in async voice callbacks ────────────────
  const parsedRef      = useRef(null);
  const customerRef    = useRef(null);
  const transcriptRef  = useRef('');
  const manualRef      = useRef('');
  const langRef        = useRef('en-IN');
  const confirmRecRef  = useRef(null);
  const recognitionRef = useRef(null);
  const hasSpeechAPI   = !!SpeechRecognitionAPI;

  // Keep refs in sync with state
  useEffect(() => { parsedRef.current   = parsed;           }, [parsed]);
  useEffect(() => { customerRef.current = resolvedCustomer; }, [resolvedCustomer]);
  useEffect(() => { transcriptRef.current = transcript;     }, [transcript]);
  useEffect(() => { manualRef.current   = manualText;       }, [manualText]);
  useEffect(() => { langRef.current     = lang;             }, [lang]);

  // Load customers
  useEffect(() => {
    fetchCustomers().then(setCustomers).catch(() => {});
  }, []);

  // ── Name → customer matching ─────────────────────────────────────────────
  const findCustomer = useCallback((name) => {
    if (!name) return null;
    const lower = name.toLowerCase();
    return customers.find(c => {
      const cLower = c.name.toLowerCase();
      return cLower.includes(lower) || lower.includes(cLower.split(' ')[0]);
    }) || null;
  }, [customers]);

  // ── SAVE (reads from refs — always has fresh state) ──────────────────────
  const doSave = useCallback(async () => {
    const p    = parsedRef.current;
    const cust = customerRef.current;
    const lng  = langRef.current;
    const tx   = transcriptRef.current || manualRef.current;

    if (!p) return;
    setStatus(STATUS.SAVING);

    try {
      await createTransaction({
        type:        p.type,
        amount:      p.amount,
        description: p.description,
        customer_id: cust?.id || null,
      });

      const customerName = cust?.name || p.customerName || 'Walk-in customer';
      let voiceResponse;

      if (cust?.id) {
        try {
          const updated = await fetchCustomer(cust.id);
          voiceResponse = voiceMsg('savedWithBalance', lng, {
            name: customerName, amount: p.amount, type: p.type, balance: updated.balance,
          });
        } catch {
          voiceResponse = voiceMsg('saved', lng, {
            name: customerName, amount: p.amount, type: p.type,
          });
        }
      } else {
        voiceResponse = voiceMsg('saved', lng, {
          name: customerName, amount: p.amount, type: p.type,
        });
      }

      toast(voiceResponse, 'success');
      speak(voiceResponse, lng);

      setHistory(h => [{
        text: tx, parsed: p, customer: cust,
        time: new Date().toLocaleTimeString('en-IN'),
      }, ...h.slice(0, 9)]);

      fetchCustomers().then(setCustomers).catch(() => {});
      reset();
    } catch (e) {
      toast(e.message || 'Failed to save.', 'error');
      speak(e.message || 'Failed to save.', lng);
      setStatus(STATUS.CONFIRMING);
    }
  }, [toast]); // ← only toast needed; all state read via refs

  // ── CANCEL ───────────────────────────────────────────────────────────────
  const doCancel = useCallback(() => {
    const lng = langRef.current;
    const msg = voiceMsg('cancelled', lng);
    toast(msg, 'warning');
    speak(msg, lng);
    reset();
  }, [toast]);

  const reset = () => {
    setStatus(STATUS.IDLE);
    setTranscript('');
    setConfirmTranscript('');
    setManualText('');
    setParsed(null);
    setResolvedCustomer(null);
    parsedRef.current   = null;
    customerRef.current = null;
  };

  // ── LISTEN FOR YES / NO ──────────────────────────────────────────────────
  const listenForConfirmation = useCallback(() => {
    if (!hasSpeechAPI) return;

    window.speechSynthesis?.cancel();
    setStatus(STATUS.LISTEN_CONFIRM);
    setConfirmTranscript('');

    const lng = langRef.current;
    const SR  = SpeechRecognitionAPI;
    const recognition = new SR();
    recognition.lang = lng;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;

    let handled = false;

    recognition.onresult = (e) => {
      if (handled) return;
      const result  = e.results[e.results.length - 1];
      const isFinal = result.isFinal;

      for (let i = 0; i < result.length; i++) {
        const text = result[i].transcript;
        setConfirmTranscript(text);

        // Detect YES on interim result immediately
        if (matchesAny(text, YES_WORDS)) {
          handled = true;
          recognition.abort();
          doSave();
          return;
        }
        // Detect NO only on final (avoid false trigger)
        if (isFinal && matchesAny(text, NO_WORDS)) {
          handled = true;
          recognition.abort();
          doCancel();
          return;
        }
      }

      // Final result didn't match — ask again
      if (isFinal && !handled) {
        handled = true;
        recognition.abort();
        const heard = result[0].transcript;
        const askAgain =
          lng === 'te-IN' ? `"${heard}" అని చెప్పారు. అవును లేదా వద్దు చెప్పండి.` :
          lng === 'hi-IN' ? `"${heard}" सुना। हाँ या ना बोलें।` :
          lng === 'ta-IN' ? `"${heard}" கேட்டேன். ஆம் அல்லது இல்லை கூறுங்கள்.` :
          lng === 'kn-IN' ? `"${heard}" ಕೇಳಿದೆ. ಹೌದು ಅಥವಾ ಇಲ್ಲ ಹೇಳಿ.` :
          `I heard "${heard}". Please say yes or no.`;
        toast(askAgain, 'warning');
        speak(askAgain, lng);
        setTimeout(() => listenForConfirmation(), Math.max(2000, askAgain.split(' ').length * 350));
      }
    };

    recognition.onerror = (e) => {
      if (handled) return;
      if (e.error === 'no-speech') {
        const askAgain =
          lng === 'te-IN' ? 'ఏమీ వినపడలేదు. అవును లేదా వద్దు చెప్పండి.' :
          lng === 'hi-IN' ? 'कुछ सुनाई नहीं दिया। हाँ या ना बोलें।' :
          lng === 'ta-IN' ? 'எதுவும் கேட்கவில்லை. ஆம் அல்லது இல்லை கூறுங்கள்.' :
          lng === 'kn-IN' ? 'ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ಹೌದು ಅಥವಾ ಇಲ್ಲ ಹೇಳಿ.' :
          'No speech. Say yes to save or no to cancel.';
        toast(askAgain, 'warning');
        speak(askAgain, lng);
        setTimeout(() => listenForConfirmation(), Math.max(2000, askAgain.split(' ').length * 350));
      } else if (e.error !== 'aborted') {
        setStatus(STATUS.CONFIRMING);
      }
    };

    recognition.onend = () => {
      if (!handled) setTimeout(() => { if (!handled) listenForConfirmation(); }, 400);
    };

    confirmRecRef.current = recognition;
    try { recognition.start(); } catch (err) { setStatus(STATUS.CONFIRMING); }
  }, [hasSpeechAPI, doSave, doCancel, toast]);

  // ── PROCESS SPOKEN TEXT ──────────────────────────────────────────────────
  const processText = useCallback((text) => {
    if (!text.trim()) {
      const lng = langRef.current;
      const msg = voiceMsg('unclear', lng);
      toast(msg, 'warning');
      speak(msg, lng);
      setStatus(STATUS.IDLE);
      return;
    }

    setStatus(STATUS.PROCESSING);
    const result   = parseVoiceCommand(text);
    const lng      = langRef.current;

    if (!result.amount) {
      const msg = voiceMsg('noAmount', lng);
      toast(msg, 'warning');
      speak(msg, lng);
      setTimeout(() => setStatus(STATUS.IDLE), 2000);
      return;
    }

    const customer = findCustomer(result.customerName);

    // Update state AND refs immediately
    setParsed(result);
    setResolvedCustomer(customer);
    parsedRef.current   = result;
    customerRef.current = customer;
    setStatus(STATUS.CONFIRMING);

    const customerName = customer?.name || result.customerName || null;
    const confirmMsg   = voiceMsg('confirm', lng, {
      name: customerName, amount: result.amount, type: result.type,
    });

    // Speak confirmation, then start listening for yes/no
    speak(confirmMsg, lng);
    const delay = Math.max(2200, confirmMsg.trim().split(/\s+/).length * 420);
    setTimeout(() => listenForConfirmation(), delay);

  }, [findCustomer, toast, listenForConfirmation]);

  // ── START MAIN LISTENING ─────────────────────────────────────────────────
  const startListening = useCallback(() => {
    if (!hasSpeechAPI) { setStatus(STATUS.IDLE); return; }

    const lng = langRef.current;
    speak(voiceMsg('listening', lng), lng);

    setTimeout(() => {
      const SR = SpeechRecognitionAPI;
      const recognition = new SR();
      recognition.lang = lng;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setStatus(STATUS.LISTENING);

      recognition.onresult = (e) => {
        const result = e.results[e.results.length - 1];
        const text   = result[0].transcript;
        setTranscript(text);
        transcriptRef.current = text;
        if (result.isFinal) { recognition.abort(); processText(text); }
      };

      recognition.onerror = (e) => {
        setStatus(STATUS.IDLE);
        if (e.error === 'no-speech') {
          const msg = voiceMsg('noSpeech', lng);
          toast(msg, 'warning'); speak(msg, lng);
        } else if (e.error === 'not-allowed') {
          toast('Microphone access denied. Please allow microphone.', 'error');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    }, 800);
  }, [hasSpeechAPI, processText, toast]);

  const stopListening = () => {
    recognitionRef.current?.abort();
    confirmRecRef.current?.abort();
    window.speechSynthesis?.cancel();
    setStatus(STATUS.IDLE);
  };

  // ── Render helpers ────────────────────────────────────────────────────────
  const isActive = status === STATUS.LISTENING || status === STATUS.LISTEN_CONFIRM;
  const micIcon  = isActive ? '⏹' : (status === STATUS.PROCESSING || status === STATUS.SAVING) ? '⌛' : '🎙️';
  const micClass = isActive ? 'mic-btn listening' : (status === STATUS.PROCESSING || status === STATUS.SAVING) ? 'mic-btn processing' : 'mic-btn idle';

  const statusLabels = {
    'en-IN': {
      [STATUS.IDLE]:           hasSpeechAPI ? 'Tap the microphone to speak' : 'Use text entry below',
      [STATUS.LISTENING]:      '🔴 Listening… speak your command',
      [STATUS.PROCESSING]:     '⏳ Processing…',
      [STATUS.CONFIRMING]:     '🔊 Speaking confirmation…',
      [STATUS.LISTEN_CONFIRM]: '🎧 Say  YES  to save  —  NO  to cancel',
      [STATUS.SAVING]:         '💾 Saving transaction…',
    },
    'te-IN': {
      [STATUS.IDLE]:           'మైక్ నొక్కి మాట్లాడండి',
      [STATUS.LISTENING]:      '🔴 వింటున్నాను… ఇప్పుడు చెప్పండి',
      [STATUS.PROCESSING]:     '⏳ ప్రాసెస్ అవుతోంది…',
      [STATUS.CONFIRMING]:     '🔊 నిర్ధారణ చెబుతున్నాను…',
      [STATUS.LISTEN_CONFIRM]: '🎧 అవును చెప్పండి — సేవ్ అవుతుంది    వద్దు చెప్పండి — రద్దు అవుతుంది',
      [STATUS.SAVING]:         '💾 సేవ్ అవుతోంది…',
    },
    'hi-IN': {
      [STATUS.IDLE]:           'माइक दबाएँ और बोलें',
      [STATUS.LISTENING]:      '🔴 सुन रहा हूँ…',
      [STATUS.PROCESSING]:     '⏳ प्रोसेस हो रहा है…',
      [STATUS.CONFIRMING]:     '🔊 पुष्टि बोल रहा हूँ…',
      [STATUS.LISTEN_CONFIRM]: '🎧 हाँ — सेव करने के लिए    ना — रद्द करने के लिए',
      [STATUS.SAVING]:         '💾 सेव हो रहा है…',
    },
    'ta-IN': {
      [STATUS.IDLE]:           'மைக் அழுத்தி பேசுங்கள்',
      [STATUS.LISTENING]:      '🔴 கேட்கிறேன்…',
      [STATUS.PROCESSING]:     '⏳ செயலாக்கம்…',
      [STATUS.CONFIRMING]:     '🔊 உறுதிப்படுத்துகிறேன்…',
      [STATUS.LISTEN_CONFIRM]: '🎧 ஆம் — சேமிக்க    இல்லை — ரத்து செய்ய',
      [STATUS.SAVING]:         '💾 சேமிக்கிறது…',
    },
    'kn-IN': {
      [STATUS.IDLE]:           'ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ',
      [STATUS.LISTENING]:      '🔴 ಕೇಳುತ್ತಿದ್ದೇನೆ…',
      [STATUS.PROCESSING]:     '⏳ ಪ್ರಕ್ರಿಯೆ…',
      [STATUS.CONFIRMING]:     '🔊 ಖಚಿತಪಡಿಸುತ್ತಿದ್ದೇನೆ…',
      [STATUS.LISTEN_CONFIRM]: '🎧 ಹೌದು — ಉಳಿಸಲು    ಇಲ್ಲ — ರದ್ದು ಮಾಡಲು',
      [STATUS.SAVING]:         '💾 ಉಳಿಸಲಾಗುತ್ತಿದೆ…',
    },
  };

  const statusText = (statusLabels[lang] || statusLabels['en-IN'])[status] || '';

  return (
    <div>
      <h1 style={{ marginBottom: 4 }}>🎙️ Voice Assistant</h1>
      <p className="text-sm text-gray" style={{ marginBottom: 24 }}>
        Fully voice-driven — speak your command, then say <strong>Yes</strong> or <strong>No</strong> to confirm.
      </p>

      <div className="voice-page">

        {/* Language selector */}
        <div className="card w-full card-sm">
          <div className="language-select-row">
            🌐 Language:
            <select className="form-select" style={{ flex: 1, maxWidth: 220 }}
              value={lang} onChange={e => setLang(e.target.value)}
              disabled={isActive || status === STATUS.CONFIRMING || status === STATUS.SAVING}>
              {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
            <span className="badge badge-green">🔊 Voice responses ON</span>
          </div>
        </div>

        {/* Mic button */}
        <div className="mic-container">
          <button
            className={micClass}
            onClick={isActive ? stopListening : status === STATUS.IDLE ? startListening : undefined}
            disabled={status === STATUS.PROCESSING || status === STATUS.SAVING || status === STATUS.CONFIRMING}
          >
            {micIcon}
          </button>
          <div className="voice-status" style={{
            fontWeight: status === STATUS.LISTEN_CONFIRM ? 700 : 500,
            color: status === STATUS.LISTEN_CONFIRM ? 'var(--emerald-700)' : undefined,
            fontSize: status === STATUS.LISTEN_CONFIRM ? '0.98rem' : '0.9rem',
            textAlign: 'center',
          }}>
            {statusText}
          </div>
        </div>

        {/* Live transcript */}
        {(transcript || status === STATUS.LISTENING) && (
          <div className={`transcript-box ${transcript ? 'has-text' : ''} w-full`}>
            <div className="text-xs text-gray mb-2 font-semibold">
              {status === STATUS.LISTENING ? '🎧 HEARING:' : '📝 YOU SAID:'}
            </div>
            <div style={{ fontSize: '1.05rem' }}>
              {transcript || <span style={{ color: '#94a8a0' }}>Listening…</span>}
            </div>
          </div>
        )}

        {/* Confirmation box */}
        {(status === STATUS.CONFIRMING || status === STATUS.LISTEN_CONFIRM || status === STATUS.SAVING) && parsed && (
          <div className="confirmation-box w-full" style={{
            borderColor: status === STATUS.LISTEN_CONFIRM ? 'var(--emerald-500)' : undefined,
            background:  status === STATUS.LISTEN_CONFIRM ? 'var(--emerald-50)' : undefined,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <span style={{ fontSize: '1.4rem' }}>{status === STATUS.LISTEN_CONFIRM ? '🎧' : '🔊'}</span>
              <div className="text-xs font-semibold" style={{
                textTransform: 'uppercase', letterSpacing: 1,
                color: status === STATUS.LISTEN_CONFIRM ? 'var(--emerald-800)' : '#92400e',
              }}>
                {status === STATUS.LISTEN_CONFIRM ? 'Waiting for your response…' : 'Confirmation'}
              </div>
            </div>

            <div className="confirmation-text">
              {resolvedCustomer
                ? `${resolvedCustomer.name}, ₹${parsed.amount} ${
                    parsed.type === 'sale_credit' ? 'credit entry' :
                    parsed.type === 'payment' ? 'payment received' : 'cash sale'
                  }. Should I save it?`
                : `₹${parsed.amount} ${
                    parsed.type === 'sale_credit' ? 'credit entry' :
                    parsed.type === 'payment' ? 'payment' : 'cash sale'
                  }. Should I save it?`}
            </div>

            {/* Show what user said for confirmation */}
            {status === STATUS.LISTEN_CONFIRM && (
              <div style={{
                padding: '10px 14px', background: 'var(--bg-card)', borderRadius: 10,
                marginBottom: 14, border: '1px solid var(--emerald-200)',
                minHeight: 44, display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <span style={{ fontSize: '1.2rem' }}>🎧</span>
                <span style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--gray-800)' }}>
                  {confirmTranscript || <span style={{ color: 'var(--gray-400)', fontWeight: 400 }}>Waiting…</span>}
                </span>
              </div>
            )}

            {/* Badges */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              <span className="badge badge-blue">{parsed.type.replace('_', ' ')}</span>
              <span className="badge badge-green">₹{parsed.amount}</span>
              {resolvedCustomer && <span className="badge badge-teal">{resolvedCustomer.name}</span>}
              {!resolvedCustomer && parsed.customerName && <span className="badge badge-amber">{parsed.customerName}</span>}
            </div>

            {/* Editable fields */}
            <div className="grid-2" style={{ marginBottom: 16 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Amount (₹)</label>
                <input className="form-input" type="number" value={parsed.amount}
                  onChange={e => { const v = { ...parsed, amount: parseFloat(e.target.value) || 0 }; setParsed(v); parsedRef.current = v; }} />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Type</label>
                <select className="form-select" value={parsed.type}
                  onChange={e => { const v = { ...parsed, type: e.target.value }; setParsed(v); parsedRef.current = v; }}>
                  <option value="sale_cash">Cash Sale</option>
                  <option value="sale_credit">Credit Sale</option>
                  <option value="payment">Payment Received</option>
                </select>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 16 }}>
              <label className="form-label">Customer</label>
              <select className="form-select" value={resolvedCustomer?.id || ''}
                onChange={e => { const c = customers.find(x => x.id === e.target.value) || null; setResolvedCustomer(c); customerRef.current = c; }}>
                <option value="">Walk-in / No customer</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name} (₹{c.balance} pending)</option>)}
              </select>
            </div>

            {/* Fallback buttons */}
            <div className="confirmation-actions">
              <button className="btn btn-primary btn-lg" onClick={doSave} disabled={status === STATUS.SAVING}>
                ✅ Yes, Save
              </button>
              <button className="btn btn-secondary btn-lg" onClick={() => { confirmRecRef.current?.abort(); doCancel(); }}>
                ✖ Cancel
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => {
                confirmRecRef.current?.abort();
                const msg = voiceMsg('confirm', lang, {
                  name: resolvedCustomer?.name || parsed.customerName, amount: parsed.amount, type: parsed.type,
                });
                speak(msg, lang);
                setTimeout(() => listenForConfirmation(), Math.max(2200, msg.split(' ').length * 420));
              }}>
                🔊 Repeat
              </button>
            </div>
          </div>
        )}

        {/* Manual text entry */}
        <div className="card w-full">
          <div className="section-title">⌨️ Manual Text Entry</div>
          <p className="text-sm text-gray mb-3">Type your command if voice is unavailable.</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <input className="form-input flex-1"
              placeholder='e.g. "Ravi bought groceries worth 250 rupees on credit"'
              value={manualText}
              onChange={e => { setManualText(e.target.value); setTranscript(e.target.value); manualRef.current = e.target.value; transcriptRef.current = e.target.value; }}
              onKeyDown={e => { if (e.key === 'Enter') processText(manualText); }} />
            <button className="btn btn-primary" onClick={() => processText(manualText)} disabled={!manualText.trim()}>
              Process
            </button>
          </div>
          <div style={{ marginTop: 16 }}>
            <div className="text-xs text-gray mb-2 font-semibold">EXAMPLE COMMANDS</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {['Ravi bought groceries worth 250 rupees on credit','Priya paid 500 rupees','Cash sale 300 rupees','Suresh ₹150 credit','Meena paid ₹200'].map((ex, i) => (
                <button key={i} className="badge badge-green"
                  style={{ cursor: 'pointer', fontSize: '0.78rem', padding: '5px 10px' }}
                  onClick={() => { setManualText(ex); setTranscript(ex); manualRef.current = ex; transcriptRef.current = ex; }}>
                  {ex}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Session history */}
        {history.length > 0 && (
          <div className="card w-full">
            <div className="section-title">📜 Session History</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {history.map((h, i) => (
                <div key={i} style={{ padding: '10px 14px', background: 'var(--gray-50)', borderRadius: 8, borderLeft: '3px solid var(--emerald-400)' }}>
                  <div style={{ fontSize: '0.82rem', color: 'var(--gray-500)', marginBottom: 4 }}>{h.time}</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 500 }}>{h.text}</div>
                  <div style={{ marginTop: 4, display: 'flex', gap: 6 }}>
                    <span className="badge badge-green">₹{h.parsed.amount}</span>
                    <span className="badge badge-teal">{h.parsed.type.replace('_', ' ')}</span>
                    {h.customer && <span className="badge badge-blue">{h.customer.name}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
