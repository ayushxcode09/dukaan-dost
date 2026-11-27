import { useState } from 'react';
import { useApp } from '../context.js';
import { dayKey, rupees, saveTransaction, toPaise } from '../lib/store.js';
import { Modal, Field, FormActions, mergeDate } from './ui.jsx';

export default function SaleForm({ initial = {}, onClose }) {
  const { t, data, run } = useApp();
  const [lines, setLines] = useState((initial.items || []).map((i) => ({ productId: i.productId, qty: String(i.qty) })));
  const [amount, setAmount] = useState(initial.id && !initial.items.length ? String(initial.amount / 100) : '');
  const [mode, setMode] = useState(initial.mode || 'cash');
  const [customerId, setCustomer] = useState(initial.customerId || '');
  const [day, setDay] = useState(dayKey(initial.date || new Date()));
  const [note, setNote] = useState(initial.note || '');

  const oldItem = (id) => initial.items?.find((i) => i.productId === id);
  const infoOf = (id) => {
    const product = data.products.find((p) => p.id === id);
    const old = oldItem(id);
    return old ? { name: old.name, price: old.price, stock: (product?.stock || 0) + old.qty } : product;
  };
  const options = [...data.products];
  initial.items?.forEach((i) => { if (!options.some((p) => p.id === i.productId)) options.push({ id: i.productId, name: i.name }); });
  const total = lines.length
    ? lines.reduce((s, l) => s + Math.round((infoOf(l.productId)?.price || 0) * (Number(l.qty) || 0)), 0)
    : toPaise(amount || 0);
  const update = (index, patch) => setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));

  const submit = (e) => {
    e.preventDefault();
    const ok = run((d) => saveTransaction(d, {
      id: initial.id, type: 'sale', mode, customerId, note, amount: toPaise(amount),
      items: lines.map((l) => ({ productId: l.productId, qty: Number(l.qty) })),
      date: day ? mergeDate(day, initial.date) : '',
    }));
    if (ok) onClose();
  };

  return (
    <Modal title={initial.id ? t('editSale') : t('newSale')} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {lines.map((line, i) => {
          const info = infoOf(line.productId);
          return (
            <div className="sale-line" key={i}>
              <select aria-label={t('product')} value={line.productId} onChange={(e) => update(i, { productId: e.target.value })}>
                <option value="">{t('choose')}</option>
                {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input aria-label={t('qty')} type="number" min="0" step="any" value={line.qty} onChange={(e) => update(i, { qty: e.target.value })} />
              <button type="button" className="icon" aria-label={t('delete')} onClick={() => setLines(lines.filter((_, j) => j !== i))}>✕</button>
              {info && <small>{rupees(info.price)} × {line.qty || 0} · {t('stock')}: {info.stock}</small>}
            </div>
          );
        })}
        <button type="button" className="btn ghost small" onClick={() => setLines([...lines, { productId: '', qty: '1' }])}>{t('addItem')}</button>
        {!lines.length && (
          <>
            <p className="hint">{t('manualHint')}</p>
            <Field label={t('amount')}><input type="number" min="0.01" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          </>
        )}
        <div className="total-row"><span>{t('total')}</span><strong data-testid="sale-total">{rupees(total)}</strong></div>
        <Field label={t('paymentMode')}>
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="cash">{t('cash')}</option>
            <option value="udhaar">{t('onUdhaar')}</option>
          </select>
        </Field>
        <Field label={t('customer')}>
          <select value={customerId} onChange={(e) => setCustomer(e.target.value)}>
            <option value="">{t('choose')}</option>
            {data.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label={t('date')}><input type="date" max={dayKey()} value={day} onChange={(e) => setDay(e.target.value)} /></Field>
        <Field label={t('note')}><input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} /></Field>
        <FormActions onCancel={onClose} label={t('saveSale')} />
      </form>
    </Modal>
  );
}
