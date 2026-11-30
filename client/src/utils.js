/**
 * Utility helpers shared across the app.
 */

/** Format a number as Indian Rupees */
export function formatINR(amount) {
  if (amount == null || isNaN(amount)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Format a date string as human-readable */
export function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Format date + time */
export function formatDateTime(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Today as YYYY-MM-DD */
export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/** Transaction type → display label */
export function txnTypeLabel(type) {
  const map = {
    sale_cash:   'Cash Sale',
    sale_credit: 'Credit Sale',
    payment:     'Payment',
    expense:     'Expense',
  };
  return map[type] || type;
}

/** Transaction type → badge class */
export function txnBadgeClass(type) {
  const map = {
    sale_cash:   'badge-green',
    sale_credit: 'badge-amber',
    payment:     'badge-teal',
    expense:     'badge-red',
  };
  return `badge ${map[type] || 'badge-gray'}`;
}

/**
 * Parse a voice/text command string — supports English, Hindi, Telugu, Tamil, Kannada.
 * Returns { customerName, amount, type, description }
 *
 * Examples (all languages):
 *   EN: "Ravi bought groceries worth 250 rupees on credit"
 *   TE: "రమ్య 250 రూపాయలు అరువు తీసుకుంది"
 *   HI: "रवि ने 250 रुपये उधार लिया"
 *   TA: "ரவி 250 ரூபாய் கடன் வாங்கினார்"
 *   KN: "ರವಿ 250 ರೂಪಾಯಿ ಸಾಲ ತೆಗೆದುಕೊಂಡರು"
 */
export function parseVoiceCommand(text) {
  if (!text) return null;

  const lower = text.toLowerCase().trim();
  const full  = text.trim();

  // ── Amount extraction ───────────────────────────────────────────────────
  // Match ₹250, 250 rupees, 250 రూపాయలు, 250 रुपये, 250 ரூபாய், etc.
  // Also handle Telugu/Devanagari numerals (౦-౯, ०-९)
  const telugu2ascii = s => s.replace(/[౦-౯]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x0C66 + 48));
  const hindi2ascii  = s => s.replace(/[०-९]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x0966 + 48));
  const tamil2ascii  = s => s.replace(/[௦-௯]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x0BE6 + 48));
  const kannada2ascii= s => s.replace(/[೦-೯]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x0CE6 + 48));

  const normalized = kannada2ascii(tamil2ascii(hindi2ascii(telugu2ascii(full))));

  const amountMatch =
    normalized.match(/₹\s*(\d+(?:[.,]\d+)?)/i) ||
    normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:rupees?|rs\.?|inr|రూపాయలు|రూపాయిలు|రూపాయి|రూపాయ|रुपये|रुपया|रुपए|ரூபாய்|ரூபா|ರೂಪಾಯಿ|ರೂ)/i) ||
    normalized.match(/(\d+(?:[.,]\d+)?)/);

  const amount = amountMatch ? parseFloat(amountMatch[1].replace(',', '.')) : null;

  // ── Type detection (multilingual keywords) ──────────────────────────────
  // Order matters: check credit FIRST (most specific), then payment, then cash, then expense.
  // Default is sale_cash.

  let type = 'sale_cash';

  // CREDIT keywords — English + transliterated + native scripts
  const CREDIT_PATTERNS = [
    // English
    /credit/i,
    /\budhaar\b/i, /\budhar\b/i, /\bbaaki\b/i, /\bbaki\b/i, /\baruvu\b/i, /\bappu\b/i,
    /\bon\s+account\b/i, /\bkhata\b/i, /\bkarj\b/i, /\bkarz\b/i,
    // Telugu (తెలుగు)
    /అరువు/, /అప్పు/, /బాకీ/, /ఉధారి/, /ఉదారి/, /క్రెడిట్/, /ఖాతా/, /అప్పుగా/, /అరువుగా/,
    /తీసుకున్న/, /తీసుకుంది/, /తీసుకున్నాడు/, /తీసుకున్నారు/,
    /కొన్న/, /కొన్నాడు/, /కొన్నది/, /కొన్నారు/,
    /వాకిలి/, /బకాయి/,
    // Hindi (हिन्दी)
    /उधार/, /बाकी/, /बकाया/, /कर्ज/, /कर्ज़/, /क्रेडिट/, /खाते/, /खाता/, /उधारी/, /हिसाब/,
    /लिया/, /ली/, /ले\s*गया/, /ले\s*गयी/, /खरीदा/,
    // Tamil (தமிழ்)
    /கடன்/, /கடனாக/, /கிரெடிட்/, /வாங்கினார்/, /வாங்கினாள்/, /வாங்கினான்/, /கணக்கு/, /பாக்கி/,
    // Kannada (ಕನ್ನಡ)
    /ಸಾಲ/, /ಉದ್ದರಿ/, /ಕ್ರೆಡಿಟ್/, /ಬಾಕಿ/, /ತೆಗೆದುಕೊಂಡ/, /ಖಾತೆ/,
  ];

  // PAYMENT keywords
  const PAYMENT_PATTERNS = [
    // English
    /\bpaid\b/i, /\bpayment\b/i, /\bsettled\b/i, /\breceived\b/i, /\breturned\b/i, /\bgave\b/i,
    /\bdiya\b/i, /\bchukaya\b/i, /\bjama\b/i, /\bvasool\b/i,
    // Telugu
    /చెల్లించ/, /చెల్లింప/, /ఇచ్చాడు/, /ఇచ్చింది/, /ఇచ్చారు/, /కట్టాడు/, /కట్టింది/, /కట్టారు/,
    /చెల్లు/, /తీర్చ/, /వసూలు/, /జమ/,
    /పేమెంట్/, /చెల్లించాడు/, /చెల్లించింది/, /చెల్లించారు/,
    // Hindi
    /दिया/, /दी/, /दिए/, /चुकाया/, /भुगतान/, /पेमेंट/, /जमा/, /वसूल/, /वापस/, /चुकता/, /पैसे\s*दि/,
    // Tamil
    /கொடுத்தார்/, /கொடுத்தாள்/, /கொடுத்தான்/, /செலுத்தி/, /பணம்\s*கொடு/, /செலுத்தினார்/,
    /பேமெண்ட்/, /கட்டினார்/, /கட்டினான்/,
    // Kannada
    /ಕೊಟ್ಟ/, /ಕೊಟ್ಟರು/, /ಪಾವತಿ/, /ಪೇಮೆಂಟ್/, /ಹಣ\s*ಕೊಟ್ಟ/, /ಕಟ್ಟಿದ/,
  ];

  // CASH SALE keywords
  const CASH_PATTERNS = [
    /cash\s*sale/i, /sold\s*for\s*cash/i, /direct\s*sale/i, /walk.?in/i,
    /నగదు/, /క్యాష్/,
    /नकद/, /कैश/,
    /ரொக்கம்/, /கேஷ்/,
    /ನಗದು/, /ಕ್ಯಾಶ್/,
  ];

  // EXPENSE keywords
  const EXPENSE_PATTERNS = [
    /\bexpense\b/i, /\bkharcha\b/i, /\bspent\b/i, /\bkharch\b/i,
    /ఖర్చు/, /ఖర్చ/,
    /खर्च/, /खर्चा/,
    /செலவு/,
    /ಖರ್ಚು/,
  ];

  // Check in priority order: credit → payment → cash → expense
  if (CREDIT_PATTERNS.some(p => p.test(full) || p.test(lower)))     type = 'sale_credit';
  if (PAYMENT_PATTERNS.some(p => p.test(full) || p.test(lower)))    type = 'payment';
  if (CASH_PATTERNS.some(p => p.test(full) || p.test(lower)))       type = 'sale_cash';
  if (EXPENSE_PATTERNS.some(p => p.test(full) || p.test(lower)))    type = 'expense';

  // ── Customer name extraction ────────────────────────────────────────────
  let customerName = null;

  // English name patterns
  const enPatterns = [
    /^([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s+(?:bought|purchased|took|paid|owes|gave|ne\b)/i,
    /(?:for|by|from|customer)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/i,
  ];

  for (const p of enPatterns) {
    const m = text.match(p);
    if (m) { customerName = m[1].trim(); break; }
  }

  // If no English name found, try to extract name from non-Latin scripts
  // Pattern: name is usually the first word(s) before a number or keyword
  if (!customerName) {
    // Telugu: first word(s) in Telugu script before digits
    const teMatch = full.match(/^([\u0C00-\u0C7F]+(?:\s+[\u0C00-\u0C7F]+)?)\s/);
    // Hindi: first word(s) in Devanagari before digits
    const hiMatch = full.match(/^([\u0900-\u097F]+(?:\s+[\u0900-\u097F]+)?)\s/);
    // Tamil: first word(s) in Tamil script before digits
    const taMatch = full.match(/^([\u0B80-\u0BFF]+(?:\s+[\u0B80-\u0BFF]+)?)\s/);
    // Kannada: first word(s) in Kannada script before digits
    const knMatch = full.match(/^([\u0C80-\u0CFF]+(?:\s+[\u0C80-\u0CFF]+)?)\s/);

    const nativeMatch = teMatch || hiMatch || taMatch || knMatch;
    if (nativeMatch) {
      customerName = nativeMatch[1].trim();
    }
  }

  // Last resort for English: first capitalized word
  if (!customerName) {
    const fallback = text.match(/^([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s+/i);
    if (fallback) customerName = fallback[1].trim();
  }

  // Description = the original text truncated
  const description = text.length > 120 ? text.slice(0, 120) + '…' : text;

  return { customerName, amount, type, description };
}

/** Speak text using browser TTS. Returns a promise that resolves when speech ends.
 *  Includes a timeout fallback because Chrome sometimes never fires onend.
 */
export function speak(text, lang = 'en-IN') {
  if (!window.speechSynthesis) return Promise.resolve();
  window.speechSynthesis.cancel();

  return new Promise(resolve => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang  = lang;
    utter.rate  = 0.88;
    utter.pitch = 1;

    let resolved = false;
    const done = () => { if (!resolved) { resolved = true; resolve(); } };

    utter.onend   = done;
    utter.onerror = done;

    // Fallback: estimate duration from text length (~100ms per word + 800ms buffer)
    const wordCount  = text.trim().split(/\s+/).length;
    const estimatedMs = Math.max(2000, wordCount * 420 + 800);
    const timer = setTimeout(done, estimatedMs);

    // Extra Chrome fix: speechSynthesis sometimes pauses itself
    const keepAlive = setInterval(() => {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      if (!window.speechSynthesis.speaking) { clearInterval(keepAlive); done(); }
    }, 200);

    utter.onend = () => { clearInterval(keepAlive); clearTimeout(timer); done(); };

    window.speechSynthesis.speak(utter);
  });
}

/**
 * Multilingual voice message builder.
 * Returns the right phrase for the selected language.
 */
export function voiceMsg(key, lang, params = {}) {
  const { name, amount, type, balance } = params;
  const typeLabel = {
    sale_credit: { 'en-IN': 'credit entry', 'hi-IN': 'उधार एंट्री', 'te-IN': 'అరువు ఎంట్రీ', 'ta-IN': 'கடன் பதிவு', 'kn-IN': 'ಸಾಲ ಎಂಟ್ರಿ' },
    payment:     { 'en-IN': 'payment received', 'hi-IN': 'भुगतान मिला', 'te-IN': 'చెల్లింపు అందింది', 'ta-IN': 'பணம் பெறப்பட்டது', 'kn-IN': 'ಪಾವತಿ ಬಂದಿದೆ' },
    sale_cash:   { 'en-IN': 'cash sale', 'hi-IN': 'नकद बिक्री', 'te-IN': 'నగదు అమ్మకం', 'ta-IN': 'ரொக்க விற்பனை', 'kn-IN': 'ನಗದು ಮಾರಾಟ' },
  };
  const tl = typeLabel[type]?.[lang] || typeLabel[type]?.['en-IN'] || type;

  const messages = {
    // ── Confirmation ask ──────────────────────────────
    confirm: {
      'en-IN': `${name || 'Walk-in customer'}, ${amount} rupees, ${tl}. Should I save it?`,
      'hi-IN': `${name || 'ग्राहक'}, ${amount} रुपये, ${tl}। क्या सेव करूँ?`,
      'te-IN': `${name || 'కస్టమర్'}, ${amount} రూపాయలు, ${tl}. సేవ్ చేయమంటారా?`,
      'ta-IN': `${name || 'வாடிக்கையாளர்'}, ${amount} ரூபாய், ${tl}. சேமிக்கலாமா?`,
      'kn-IN': `${name || 'ಗ್ರಾಹಕ'}, ${amount} ರೂಪಾಯಿ, ${tl}. ಉಳಿಸಲೇ?`,
    },
    // ── Saved success ─────────────────────────────────
    saved: {
      'en-IN': `Done! ${amount} rupees ${tl} saved for ${name || 'walk-in customer'}.`,
      'hi-IN': `हो गया! ${name || 'ग्राहक'} के लिए ${amount} रुपये ${tl} सेव हो गया।`,
      'te-IN': `అయిపోయింది! ${name || 'కస్టమర్'} కి ${amount} రూపాయలు ${tl} సేవ్ అయింది.`,
      'ta-IN': `முடிந்தது! ${name || 'வாடிக்கையாளர்'} க்கு ${amount} ரூபாய் ${tl} சேமிக்கப்பட்டது.`,
      'kn-IN': `ಆಯಿತು! ${name || 'ಗ್ರಾಹಕ'} ಗೆ ${amount} ರೂಪಾಯಿ ${tl} ಉಳಿಸಲಾಗಿದೆ.`,
    },
    // ── Saved with balance ─────────────────────────────
    savedWithBalance: {
      'en-IN': `Done! ${amount} rupees ${tl} saved for ${name}. Remaining balance is ${balance} rupees.`,
      'hi-IN': `हो गया! ${name} के लिए ${amount} रुपये ${tl} सेव हो गया। बाकी बैलेंस ${balance} रुपये है।`,
      'te-IN': `అయిపోయింది! ${name} కి ${amount} రూపాయలు ${tl} సేవ్ అయింది. మిగిలిన బ్యాలెన్స్ ${balance} రూపాయలు.`,
      'ta-IN': `முடிந்தது! ${name} க்கு ${amount} ரூபாய் ${tl}. மீதி இருப்பு ${balance} ரூபாய்.`,
      'kn-IN': `ಆಯಿತು! ${name} ಗೆ ${amount} ರೂಪಾಯಿ ${tl}. ಉಳಿದ ಬ್ಯಾಲೆನ್ಸ್ ${balance} ರೂಪಾಯಿ.`,
    },
    // ── Cancelled ─────────────────────────────────────
    cancelled: {
      'en-IN': 'Entry cancelled.',
      'hi-IN': 'एंट्री रद्द कर दी गई।',
      'te-IN': 'ఎంట్రీ రద్దు చేయబడింది.',
      'ta-IN': 'பதிவு ரத்து செய்யப்பட்டது.',
      'kn-IN': 'ಎಂಟ್ರಿ ರದ್ದಾಗಿದೆ.',
    },
    // ── Amount missing ────────────────────────────────
    noAmount: {
      'en-IN': 'I could not find the amount. Please say the amount clearly.',
      'hi-IN': 'रकम समझ नहीं आई। कृपया रकम स्पष्ट बताएं।',
      'te-IN': 'మొత్తం అర్థం కాలేదు. దయచేసి మొత్తం స్పష్టంగా చెప్పండి.',
      'ta-IN': 'தொகை புரியவில்லை. தயவுசெய்து தொகையை தெளிவாக கூறுங்கள்.',
      'kn-IN': 'ಮೊತ್ತ ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮೊತ್ತವನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಿ.',
    },
    // ── No speech detected ────────────────────────────
    noSpeech: {
      'en-IN': 'I did not hear anything. Please try again.',
      'hi-IN': 'कुछ सुनाई नहीं दिया। कृपया फिर से बोलें।',
      'te-IN': 'ఏమీ వినపడలేదు. దయచేసి మళ్ళీ ప్రయత్నించండి.',
      'ta-IN': 'எதுவும் கேட்கவில்லை. மீண்டும் முயற்சிக்கவும்.',
      'kn-IN': 'ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    },
    // ── Listening prompt ──────────────────────────────
    listening: {
      'en-IN': 'I am listening. Please speak now.',
      'hi-IN': 'मैं सुन रही हूँ। अब बोलिए।',
      'te-IN': 'నేను వింటున్నాను. ఇప్పుడు చెప్పండి.',
      'ta-IN': 'நான் கேட்கிறேன். இப்போது பேசுங்கள்.',
      'kn-IN': 'ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ. ಈಗ ಹೇಳಿ.',
    },
    // ── Unclear speech ────────────────────────────────
    unclear: {
      'en-IN': 'I could not understand. Please try again clearly.',
      'hi-IN': 'समझ नहीं आया। कृपया दोबारा स्पष्ट बोलें।',
      'te-IN': 'అర్థం కాలేదు. దయచేసి మళ్ళీ స్పష్టంగా చెప్పండి.',
      'ta-IN': 'புரியவில்லை. தயவுசெய்து மீண்டும் தெளிவாக கூறுங்கள்.',
      'kn-IN': 'ಅರ್ಥವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಸ್ಪಷ್ಟವಾಗಿ ಹೇಳಿ.',
    },
  };

  return messages[key]?.[lang] || messages[key]?.['en-IN'] || '';
}

/** Supported recognition languages */
export const LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'hi-IN', label: 'Hindi (हिन्दी)' },
  { code: 'te-IN', label: 'Telugu (తెలుగు)' },
  { code: 'ta-IN', label: 'Tamil (தமிழ்)' },
  { code: 'kn-IN', label: 'Kannada (ಕನ್ನಡ)' },
];

/** Check if Web Speech API is available */
export const SpeechRecognitionAPI =
  window.SpeechRecognition || window.webkitSpeechRecognition || null;
