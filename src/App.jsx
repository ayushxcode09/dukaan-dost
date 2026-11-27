import { useEffect, useState } from 'react';
import { AppContext } from './context.js';
import { useStore } from './useStore.js';
import { translate } from './lib/i18n.js';
import { emptyData } from './lib/store.js';
import { demoData } from './lib/seed.js';
import { Modal } from './components/ui.jsx';
import VoiceAssistant from './components/VoiceAssistant.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Customers from './pages/Customers.jsx';
import Sales from './pages/Sales.jsx';
import Inventory from './pages/Inventory.jsx';
import History from './pages/History.jsx';

const PAGES = { dashboard: [Dashboard, '🏠'], customers: [Customers, '📒'], sales: [Sales, '🧾'], inventory: [Inventory, '📦'], history: [History, '🕘'] };
const LANG_KEY = 'dukaan-dost-lang';
const readLang = () => { try { return localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en'; } catch { return 'en'; } };
const readPage = () => { const p = window.location.hash.slice(1); return PAGES[p] ? p : 'dashboard'; };

export default function App() {
  const { data, apply, problem } = useStore();
  const [lang, setLang] = useState(readLang);
  const [page, setPage] = useState(readPage);
  const [assistantOpen, setAssistant] = useState(false);
  const [toast, setToast] = useState(null);
  const [question, setQuestion] = useState(null);
  const t = (key, params) => translate(lang, key, params);

  useEffect(() => {
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* preference only */ }
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    const onHash = () => setPage(readPage());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const go = (next) => { window.location.hash = next; setPage(next); };
  const run = (change, success = 'saved') => {
    const result = apply(change);
    setToast(result.ok ? { kind: 'ok', key: success } : { kind: 'error', key: result.code, params: result.params });
    return result.ok;
  };
  const ask = (text, onYes) => setQuestion({ text, onYes });
  const downloadBackup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'dukaan-dost-backup.json' });
    link.click();
    URL.revokeObjectURL(url);
  };
  const value = { data, apply, run, ask, go, t, lang, openAssistant: () => setAssistant(true) };
  const [Page] = PAGES[page];

  return (
    <AppContext.Provider value={value}>
      <div className="layout">
        <nav className="sidebar">
          <div className="brand"><span className="logo">दु</span><div><b>Dukaan Dost</b><small>{t('tagline')}</small></div></div>
          <div className="nav-links">
            {Object.entries(PAGES).map(([id, [, icon]]) => (
              <button key={id} data-nav={id} className={id === page ? 'active' : ''} aria-current={id === page ? 'page' : undefined} onClick={() => go(id)}><span>{icon}</span>{t(id)}</button>
            ))}
          </div>
          <div className="sidebar-tools">
            <button onClick={downloadBackup}>{t('backup')}</button>
            {!data.transactions.length && !data.customers.length && !data.products.length
              ? <button onClick={() => run(() => demoData())}>{t('loadDemo')}</button>
              : <button onClick={() => ask(t('confirmFresh'), () => run(() => emptyData()))}>{t('startFresh')}</button>}
          </div>
        </nav>
        <main>
          <header className="topbar">
            <h1>{t(page)}</h1>
            <div className="lang" role="group" aria-label="Language">
              <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button>
              <button className={lang === 'hi' ? 'on' : ''} onClick={() => setLang('hi')}>हिन्दी</button>
            </div>
          </header>
          {problem && <p className="notice" role="alert">{t(problem)}</p>}
          {data.demo && <p className="demo-banner"><span>{t('demoNote')}</span><button className="link" onClick={() => ask(t('confirmFresh'), () => run(() => emptyData()))}>{t('startFresh')}</button></p>}
          <Page />
        </main>
      </div>
      {!assistantOpen && <button className="fab" onClick={() => setAssistant(true)}>🎤 {t('speak')}</button>}
      {assistantOpen && <VoiceAssistant key={lang} onClose={() => setAssistant(false)} />}
      {question && (
        <Modal title="⚠️" onClose={() => setQuestion(null)}>
          <p>{question.text}</p>
          <div className="form-actions">
            <button className="btn ghost" onClick={() => setQuestion(null)}>{t('cancel')}</button>
            <button className="btn danger" onClick={() => { question.onYes(); setQuestion(null); }}>{t('confirm')}</button>
          </div>
        </Modal>
      )}
      {toast && <div className={`toast ${toast.kind}`} role="status">{t(toast.key, toast.params)}</div>}
    </AppContext.Provider>
  );
}
