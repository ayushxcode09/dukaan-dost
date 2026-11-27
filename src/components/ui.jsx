import { useEffect, useState } from 'react';
import { useApp } from '../context.js';
import { rupees, dayKey, balanceOf, saveTransaction } from '../lib/store.js';

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const { t } = useApp();
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button className="icon" onClick={onClose} aria-label={t('close')}>✕</button></header>
        {children}
      </div>
    </div>
  );
}

export const Field = ({ label, children }) => <label className="field"><span>{label}</span>{children}</label>;
export const Empty = ({ text }) => { const { t } = useApp(); return <p className="empty">{text || t('none')}</p>; };

export const FormActions = ({ onCancel, label }) => {
  const { t } = useApp();
  return (
    <div className="form-actions">
      <button type="button" className="btn ghost" onClick={onCancel}>{t('cancel')}</button>
      <button type="submit" className="btn accent">{label || t('save')}</button>
    </div>
  );
};

// Keep the original time unless the user picks another day.
export function mergeDate(day, original) {
  const base = original ? new Date(original) : new Date();
  if (day === dayKey(base)) return base.toISOString();
  const [y, m, d] = day.split('-').map(Number);
  base.setFullYear(y, m - 1, d);
  return base.toISOString();
}

export function MoneyForm({ initial, onClose }) {
  const { t, data, run } = useApp();
  const [customerId, setCustomer] = useState(initial.customerId || '');
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount / 100) : '');
  const [note, setNote] = useState(initial.note || '');
  const [day, setDay] = useState(dayKey(initial.date || new Date()));
  const due = customerId ? balanceOf(data, customerId) : 0;
  const submit = (e) => {
    e.preventDefault();
    const ok = run((d) => saveTransaction(d, {
      id: initial.id, type: initial.type, customerId, note,
      amount: Math.round(Number(amount) * 100), date: day ? mergeDate(day, initial.date) : '',
    }));
    if (ok) onClose();
  };
  const title = `${initial.id ? `${t('edit')}: ` : ''}${t(initial.type)}`;
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field label={t('customer')}>
          <select value={customerId} onChange={(e) => setCustomer(e.target.value)}>
            <option value="">{t('choose')}</option>
            {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        {customerId && <p className="hint">{t('balance')}: <b>{rupees(due)}</b></p>}
        <Field label={t('amount')}><input type="number" min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
        {initial.type === 'payment' && !initial.id && due > 0 && (
          <button type="button" className="btn ghost small" onClick={() => setAmount(String(due / 100))}>{t('fullPayment')} ({rupees(due)})</button>
        )}
        <Field label={t('date')}><input type="date" max={dayKey()} value={day} onChange={(e) => setDay(e.target.value)} /></Field>
        <Field label={t('note')}><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} /></Field>
        <FormActions onCancel={onClose} />
      </form>
    </Modal>
  );
}
