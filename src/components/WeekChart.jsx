import { useState } from 'react';
import { useApp } from '../context.js';
import { rupees } from '../lib/store.js';

export default function WeekChart({ days }) {
  const { t, lang } = useApp();
  const [active, setActive] = useState(6);
  const max = Math.max(1, ...days.map((d) => d.sales));
  const label = (date) => date.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short' });
  const day = days[active];
  return (
    <>
      <p className="chart-caption">{day.date.toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' })} · {t('sales')}: <b>{rupees(day.sales)}</b></p>
      <div className="chart">
        {days.map((d, i) => (
          <button key={i} className={i === active ? 'active' : ''} onClick={() => setActive(i)} onMouseEnter={() => setActive(i)} aria-label={`${label(d.date)} ${rupees(d.sales)}`}>
            <span className="track"><span className="bar" style={{ height: `${(d.sales / max) * 100}%` }} /></span>
            <small>{label(d.date)}</small>
          </button>
        ))}
      </div>
    </>
  );
}
