import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context.js';
import { parseCommand } from '../lib/parser.js';
import { answerQuery, preview, toAction } from '../lib/assistant.js';
import { EXAMPLES, translate } from '../lib/i18n.js';

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

export default function VoiceAssistant({ onClose }) {
  const { t, lang, data, apply, go } = useApp();
  const [text, setText] = useState('');
  const [heard, setHeard] = useState('');
  const [listening, setListening] = useState(false);
  const [reply, setReply] = useState(null); // { kind: 'ok' | 'error' | 'info', key, params }
  const [pending, setPending] = useState(null);
  const [speechLang, setSpeechLang] = useState(lang === 'hi' ? 'hi-IN' : 'en-IN');
  const [readAloud, setReadAloud] = useState(false);
  const recognition = useRef(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => () => { recognition.current?.abort(); window.speechSynthesis?.cancel(); }, []);

  const respond = (kind, key, params) => {
    setReply({ kind, key, params });
    if (readAloud && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const speech = new SpeechSynthesisUtterance(translate(lang, key, params));
      speech.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      window.speechSynthesis.speak(speech);
    }
  };

  const handle = (command) => {
    setPending(null);
    setReply(null);
    setHeard(command);
    const parsed = parseCommand(command, dataRef.current);
    if (parsed.intent === 'error') return respond('error', parsed.reason, parsed);
    const answer = answerQuery(parsed, dataRef.current);
    if (answer) { go(answer.page); return respond('info', answer.key, answer.params); }
    try {
      setPending(preview(parsed, dataRef.current));
    } catch (e) {
      respond('error', e.code || 'unknown', e.params);
    }
    return null;
  };

  const confirm = () => {
    if (!pending) return;
    const action = toAction(pending.command);
    const { page } = pending;
    setPending(null);
    const result = apply(action);
    if (!result.ok) return respond('error', result.code, result.params);
    go(page);
    setText('');
    return respond('ok', 'saved');
  };

  const toggleMic = () => {
    if (listening) return recognition.current?.stop();
    const rec = new Recognition();
    rec.lang = speechLang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (event) => {
      const results = Array.from(event.results);
      const transcript = results.map((r) => r[0].transcript).join(' ');
      setText(transcript);
      if (results.at(-1).isFinal) handle(transcript);
    };
    rec.onerror = (e) => {
      if (e.error !== 'aborted') respond('error', e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'micDenied' : 'micError');
    };
    rec.onend = () => setListening(false);
    recognition.current = rec;
    setPending(null);
    setReply(null);
    try { rec.start(); setListening(true); } catch { respond('error', 'micError'); }
    return null;
  };

  const submit = (e) => { e.preventDefault(); handle(text); };

  return (
    <aside className="assistant" aria-label={t('assistant')}>
      <header><h2>🎙️ {t('assistant')}</h2><button className="icon" onClick={onClose} aria-label={t('close')}>✕</button></header>
      <div className="assistant-body">
        {Recognition ? (
          <div className="mic-area">
            <button className={`mic ${listening ? 'live' : ''}`} onClick={toggleMic} aria-label={listening ? t('micStop') : t('micStart')}>🎤</button>
            <p>{listening ? t('micStop') : t('micStart')}</p>
            <label className="inline">{t('voiceLang')}{' '}
              <select value={speechLang} onChange={(e) => setSpeechLang(e.target.value)} disabled={listening}>
                <option value="hi-IN">हिन्दी / Hinglish</option>
                <option value="en-IN">English (India)</option>
              </select>
            </label>
          </div>
        ) : <p className="notice">{t('noSpeech')}</p>}

        <form className="command" onSubmit={submit}>
          <input aria-label={t('typeHere')} placeholder={t('typeHere')} value={text} onChange={(e) => { setText(e.target.value); setPending(null); }} />
          <button className="btn primary" type="submit">{t('send')}</button>
        </form>
        <label className="inline"><input type="checkbox" checked={readAloud} onChange={(e) => setReadAloud(e.target.checked)} /> {t('spoken')}</label>

        <div aria-live="polite">
          {heard && <p className="heard">{t('heard')}: “{heard}”</p>}
          {pending && (
            <div className="confirm-card">
              <h3>{t('pleaseConfirm')}</h3>
              {pending.lines.map((l) => <p key={l.key}>{t(l.key, l.params)}</p>)}
              {pending.warn && <p className="notice">{t(pending.warn)}</p>}
              <div className="form-actions">
                <button className="btn ghost" onClick={() => { setPending(null); respond('info', 'cancelled'); }}>{t('cancel')}</button>
                <button className="btn accent" onClick={confirm}>{t('confirm')}</button>
              </div>
            </div>
          )}
          {reply && <p className={`reply ${reply.kind}`}>{t(reply.key, reply.params)}</p>}
        </div>

        <h3>{t('tryThese')}</h3>
        <div className="examples">
          {EXAMPLES[lang].map((example) => (
            <button key={example} onClick={() => { setText(example); handle(example); }}>{example}</button>
          ))}
        </div>
      </div>
    </aside>
  );
}
