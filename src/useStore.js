import { useCallback, useEffect, useRef, useState } from 'react';
import { isValidData, emptyData } from './lib/store.js';
import { demoData } from './lib/seed.js';

const KEY = 'dukaan-dost-v1';

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw === null) return { data: demoData(), problem: null };
    const parsed = JSON.parse(raw);
    if (isValidData(parsed)) return { data: parsed, problem: null };
  } catch { /* handled below */ }
  try { if (raw) localStorage.setItem('dukaan-dost-corrupt', raw); } catch { /* storage blocked */ }
  return { data: emptyData(), problem: 'corrupt' };
}

export function useStore() {
  const [initial] = useState(load);
  const [data, setData] = useState(initial.data);
  const latest = useRef(initial.data);

  const commit = useCallback((next) => {
    localStorage.setItem(KEY, JSON.stringify(next)); // throws if it cannot persist
    latest.current = next;
    setData(next);
  }, []);

  useEffect(() => {
    if (!initial.problem) { try { commit(latest.current); } catch { /* reported on first change */ } }
    // Keep two open tabs in sync so one never overwrites the other.
    const sync = (e) => {
      if (e.key !== KEY || !e.newValue) return;
      const parsed = JSON.parse(e.newValue);
      if (isValidData(parsed)) { latest.current = parsed; setData(parsed); }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [commit, initial]);

  // Apply a pure change. Returns an error object instead of saving bad data.
  const apply = useCallback((change) => {
    try {
      commit(change(latest.current));
      return { ok: true };
    } catch (e) {
      return { ok: false, code: e.code || 'saveFailed', params: e.params };
    }
  }, [commit]);

  return { data, apply, problem: initial.problem };
}
