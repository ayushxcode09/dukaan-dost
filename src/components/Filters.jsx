import { useState } from 'react';
import { useApp } from '../context.js';
import { dayKey } from '../lib/store.js';
import { describe } from './TransactionTable.jsx';

export function useFilters(rows) {
  const { data, t } = useApp();
  const empty = { query: '', from: '', to: '', kind: '' };
  const [filters, setFilters] = useState(empty);
  const q = filters.query.trim().toLowerCase();
  const filtered = rows.filter((tx) => {
    const day = dayKey(tx.date);
    if (filters.from && day < filters.from) return false;
    if (filters.to && day > filters.to) return false;
    if (filters.kind && filters.kind !== tx.type && filters.kind !== tx.mode) return false;
    return !q || `${describe(tx, data, t)} ${tx.amount / 100}`.toLowerCase().includes(q);
  });
  return { filters, setFilters, filtered, reset: () => setFilters(empty) };
}

export default function Filters({ state, kinds, allLabel }) {
  const { t } = useApp();
  const { filters, setFilters, reset } = state;
  const bind = (key) => ({ value: filters[key], onChange: (e) => setFilters({ ...filters, [key]: e.target.value }) });
  return (
    <div className="toolbar">
      <input type="search" placeholder={t('search')} aria-label={t('search')} {...bind('query')} />
      <label className="inline">{t('from')} <input type="date" {...bind('from')} /></label>
      <label className="inline">{t('to')} <input type="date" {...bind('to')} /></label>
      <select aria-label={allLabel} {...bind('kind')}>
        <option value="">{allLabel}</option>
        {kinds.map(([value, key]) => <option key={value} value={value}>{t(key)}</option>)}
      </select>
      <button className="btn ghost" onClick={reset}>{t('clear')}</button>
    </div>
  );
}
